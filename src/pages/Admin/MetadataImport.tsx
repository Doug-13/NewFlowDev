import { useState } from 'react'
import { Button, Modal, Input, Select, Space, Typography, Table, Alert } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { createMetadataDefinition, getMetadataDefinitions, type MetadataDefinitionDto, type MetadataOptionDto } from '../../api/metadata'
import { createMetadataSet, getMetadataSets, type MetadataSetDto } from '../../api/metadataSets'

const types = ['text','textarea','number','currency','date','datetime','select','multiselect','sigla_select','boolean','user','org_units','org_areas','org_disciplines','org_roles','org_groups','table']
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const code = (s: string) => normalize(s).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')
const aliases: Record<string,string> = {'texto':'text','texto curto':'text','texto longo':'textarea','numero':'number','moeda (r$)':'currency','data':'date','data e hora':'datetime','lista':'select','lista (selecao unica)':'select','lista (multipla)':'multiselect','lista por sigla':'sigla_select','sim / nao':'boolean','usuario':'user','unidades':'org_units','areas/departamentos':'org_areas','disciplinas':'org_disciplines','funcoes':'org_roles','grupos':'org_groups','tabela':'table'}
type Row = Partial<MetadataDefinitionDto> & { name:string; label:string; fieldType:string; metadataSetId:string; columns:string[] }
type Result = { name:string; status:string }
type Plan = { sets: MetadataSetDto[]; rows: Row[] }
const pendingPrefix = '__new_set__:'
function bool(v:unknown, fallback:boolean) { if(v===undefined||v===null||v==='')return fallback; if(typeof v==='boolean')return v; const s=normalize(String(v)); if(['sim','true','1'].includes(s))return true; if(['nao','false','0'].includes(s))return false; throw Error('Booleano invalido: '+v) }
export function parseCsv(input:string): Record<string,string>[] {
  const delimiter=input.split(/\r?\n/,1)[0].includes(';')?';':','
  const records:string[][]=[];let row:string[]=[];let field='';let quoted=false;let closed=false
  const push=()=>{row.push(field.trim());field='';closed=false}
  const finish=()=>{push();if(row.some(Boolean))records.push(row);row=[]}
  for(let i=0;i<input.length;i++) {const ch=input[i];if(quoted){if(ch==='"'){if(input[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=ch;continue} if(ch===delimiter){push();continue} if(ch==='\n'||ch==='\r'){if(ch==='\r'&&input[i+1]==='\n')i++;finish();continue} if(closed){if(ch===' '||ch==='\t')continue;throw Error('Caracteres apos aspas no CSV.')} if(ch==='"'){if(field.trim())throw Error('Aspas invalidas no CSV.');field='';quoted=true}else field+=ch}
  if(quoted)throw Error('Aspas nao fechadas.');finish();const headers=records.shift()??[];if(!headers.length||headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error('Cabecalhos invalidos ou duplicados.')
  return records.map((values,i)=>{if(values.length!==headers.length)throw Error('Numero de colunas invalido no registro '+(i+1));return Object.fromEntries(headers.map((h,j)=>[h,values[j]]))})
}
function parseOptions(raw:unknown, type:string):MetadataOptionDto[]{
 const opts=Array.isArray(raw)?raw:String(raw??'').split(/[|\n]/).filter(s=>s.trim()).map(s=>{const [left,...rest]=s.split('=');return {value:type==='sigla_select'?code(left).toUpperCase():code(left),label:rest.join('=').trim()||left.trim()}})
 if(!opts.length||opts.some(o=>!o||typeof o.value!=='string'||!o.value.trim()||typeof o.label!=='string'||!o.label.trim())||new Set(opts.map(o=>o.value)).size!==opts.length)throw Error('Opcoes de lista invalidas ou duplicadas.')
 return opts.map(o=>({value:o.value,label:o.label,...(type==='sigla_select'?{sigla:o.value}:{})}))
}
export function prepareImport(source:string, format:'csv'|'json', sets:MetadataSetDto[], existing:MetadataDefinitionDto[], target?:string):Plan{
 const raw=source.replace(/^\uFEFF/,'').trim();if(!raw||raw.length>1000000)throw Error('Informe conteudo de ate 1 MB.')
 const parsed=format==='csv'?parseCsv(raw):JSON.parse(raw)
 const catalog=[...sets]; const newSets:MetadataSetDto[]=[]; const rows:any[]=[]
 function ensureSet(nameValue:unknown, meta:any={}) {
  if(typeof nameValue!=='string'||!nameValue.trim())throw Error('Informe o nome do conjunto.')
  const name=nameValue.trim(); const direct=catalog.find(s=>s.id===name);if(direct)return direct; const setCode=String(meta.code??meta.codigo_conjunto??code(name)).trim()||code(name)
  if(!/^[a-z0-9_]+$/.test(setCode))throw Error('Codigo de conjunto invalido: '+setCode)
  const matches=catalog.filter(s=>s.id===name||s.code===name||s.code===setCode||normalize(s.name)===normalize(name))
  if(matches.length>1)throw Error('Conjunto ambiguo: '+name)
  if(matches.length===1){if(normalize(matches[0].name)!==normalize(name)&&matches[0].id!==name&&matches[0].code!==name)throw Error('Codigo de conjunto em conflito: '+setCode);return matches[0]}
  if(newSets.length>=100)throw Error('Limite de 100 novos conjuntos.')
  const orderIndex=Number(meta.orderIndex??(meta.ordem_conjunto||catalog.length+1))
  if(!Number.isSafeInteger(orderIndex)||orderIndex<0||orderIndex>2147483647)throw Error('Ordem de conjunto invalida.')
  const entry:MetadataSetDto={id:pendingPrefix+setCode,name,code:setCode,description:String(meta.description??meta.descricao_conjunto??''),isActive:bool(meta.isActive??meta.ativo_conjunto,true),orderIndex}
  catalog.push(entry);newSets.push(entry);return entry
 }
 function addFlat(r:any){
  if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Registro invalido.')
  if(r.metadataSetId){if(!catalog.some(s=>s.id===r.metadataSetId))throw Error('ID de conjunto inexistente.');rows.push(r);return}
  const ref=String(r.conjunto??'').trim()||target
  if(!ref)throw Error('Informe o conjunto ou selecione um conjunto padrao.')
  const set=ensureSet(ref,{codigo_conjunto:r.codigo_conjunto,descricao_conjunto:r.descricao_conjunto,ordem_conjunto:r.ordem_conjunto,ativo_conjunto:r.ativo_conjunto})
  if(normalize(String(r.registro??''))==='conjunto')return
  rows.push({...r,metadataSetId:set.id})
 }
 if(format==='json'&&!Array.isArray(parsed)&&Array.isArray(parsed?.conjuntos??parsed?.sets)){
  for(const group of (parsed.conjuntos??parsed.sets)){
   if(!group||typeof group!=='object')throw Error('Conjunto invalido.')
   const set=ensureSet(group.name??group.nome??group.conjunto,group)
   const fields=group.metadados??group.metadata??[]
   if(!Array.isArray(fields))throw Error('Metadados do conjunto devem ser uma lista.')
   for(const field of fields){if(!field||typeof field!=='object'||Array.isArray(field))throw Error('Metadado invalido.');rows.push({...field,metadataSetId:set.id})}
  }
 }else{const flat=Array.isArray(parsed)?parsed:parsed?.metadata;if(!Array.isArray(flat))throw Error('Formato invalido.');for(const r of flat)addFlat(r)}
 if((!rows.length&&!newSets.length)||rows.length>500)throw Error('Informe novos conjuntos ou ate 500 metadados.')
 const seen=new Set<string>(); const key=(s:string,n:string)=>s+':'+n.toLowerCase()
 const result:Row[]=rows.map((r,i)=>{try{
  if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Registro invalido.')
  const label=String(r.label??r.nome_exibicao??'').trim();const name=String(r.name??r.nome_interno??code(label)).trim();const t=normalize(String(r.fieldType??r.tipo??''));const fieldType=aliases[t]??t
  const ref=String(r.metadataSetId??r.conjunto??target??'').trim()||target;const matching=catalog.filter(s=>s.id===ref||s.code===ref||normalize(s.name)===normalize(String(ref)))
  if(matching.length!==1)throw Error('Conjunto inexistente ou ambiguo.');const set=matching[0]
  if(!label||!/^[a-z0-9_]+$/.test(name)||!types.includes(fieldType))throw Error('Nome, identificador ou tipo invalido.')
  if(seen.has(key(set.id,name))||existing.some(d=>key(d.metadataSetId,d.name)===key(set.id,name)))throw Error('Metadado duplicado: '+name);seen.add(key(set.id,name))
  const orderIndex=Number(r.orderIndex??r.ordem??i+1);if(!Number.isSafeInteger(orderIndex)||orderIndex<0||orderIndex>2147483647)throw Error('Ordem invalida.')
  const maskType=fieldType==='text'?String(r.maskType??'none'):null;if(maskType&&!['none','cpf','cnpj','cpf_cnpj','phone','cep'].includes(maskType))throw Error('Mascara invalida.')
  const options=['select','multiselect','sigla_select'].includes(fieldType)?parseOptions(r.options??r.descricao_ou_opcoes,fieldType):[]
  const columns=fieldType==='table'?(Array.isArray(r.columns)?r.columns:String(r.columns??r.colunas??'').split('|').filter(Boolean)):[]
  if(columns.some((c:unknown)=>typeof c!=='string'||!c.trim())||new Set(columns).size!==columns.length||fieldType==='table'&&!columns.length)throw Error('Informe nomes internos unicos nas colunas da tabela.')
  return {name,label,fieldType,metadataSetId:set.id,metadataSetName:set.name,orderIndex,maskType,isRequired:bool(r.isRequired??r.obrigatorio,false),isActive:bool(r.isActive??r.ativo,true),multipleSelection:fieldType.startsWith('org_')&&bool(r.multipleSelection,false),options,columns,tableColumns:[]}
 }catch(e){throw Error('Registro '+(i+1)+': '+(e instanceof Error?e.message:String(e)))}})
 for(const r of result.filter(r=>r.fieldType==='table'))for(const col of r.columns){const match=[...existing,...result].find(d=>d.metadataSetId===r.metadataSetId&&d.name===col);if(!match||match.fieldType==='table')throw Error('Coluna invalida ou inexistente: '+col+' em '+r.name)}
 return {sets:newSets,rows:[...result.filter(r=>r.fieldType!=='table'),...result.filter(r=>r.fieldType==='table')]}
}
export function MetadataImport({sets,definitions}:{sets:MetadataSetDto[];definitions:MetadataDefinitionDto[]}){
 const qc=useQueryClient();const [format,setFormat]=useState<'csv'|'json'|null>(null);const [source,setSource]=useState('');const [target,setTarget]=useState<string>();const [preview,setPreview]=useState<Plan|null>(null);const [error,setError]=useState('');const [results,setResults]=useState<Result[]>([]);const [busy,setBusy]=useState(false)
 function change(s:string){setSource(s);setPreview(null);setError('');setResults([])}
 function open(f:'csv'|'json'){change('');setTarget(undefined);setFormat(f)}
 function validate(){try{setPreview(prepareImport(source,format!,sets,definitions,target));setError('');setResults([])}catch(e){setPreview(null);setError(e instanceof Error?e.message:String(e))}}
 async function run(){if(!preview||busy)return;setBusy(true);const log:Result[]=[];try{
  const current=await getMetadataDefinitions();const key=(s:string,n:string)=>s+':'+n.toLowerCase();const known=new Map(current.map(d=>[key(d.metadataSetId,d.name),d]));
  const liveSets=await getMetadataSets();const resolved=new Map(liveSets.map(s=>[s.id,s]));
  for(const pending of preview.sets){try{
   const matches=liveSets.filter(s=>s.code===pending.code||normalize(s.name)===normalize(pending.name));
   if(matches.length>1||matches.some(s=>normalize(s.name)!==normalize(pending.name)))throw Error('Conflito de conjunto.')
   const {id,...input}=pending;const created=matches[0]??await createMetadataSet(input);resolved.set(id,created);if(!matches.length)liveSets.push(created);log.push({name:'Conjunto: '+pending.name,status:matches.length?'Ignorado: existente':'Criado'})
  }catch(e){log.push({name:'Conjunto: '+pending.name,status:'Falha: '+(e instanceof Error?e.message:String(e))})}}
  for(const original of preview.rows){const set=resolved.get(original.metadataSetId);if(!set){log.push({name:original.name,status:'Falha: conjunto indisponivel'});continue}const row={...original,metadataSetId:set.id,metadataSetName:set.name};const {columns,...payload}=row;const k=key(row.metadataSetId,row.name);if(known.has(k)){log.push({name:row.name,status:'Ignorado: existente'});continue}try{
   if(row.fieldType==='table'){payload.tableColumns=columns.map((n,i)=>{const col=known.get(key(row.metadataSetId,n));if(!col||col.fieldType==='table')throw Error('Coluna indisponivel: '+n);return {id:crypto.randomUUID(),metadataDefinitionId:col.id,internalName:col.name,externalName:col.label,fieldType:col.fieldType,orderIndex:i+1}})}
   const created=await createMetadataDefinition(payload);known.set(k,created);log.push({name:row.name,status:'Criado'})
  }catch(e){log.push({name:row.name,status:'Falha: '+(e instanceof Error?e.message:String(e))})}}
 }catch{setError('Falha ao consultar metadados existentes.')}finally{setResults(log);setPreview(null);setBusy(false);void qc.invalidateQueries({queryKey:['metadata-definitions']});void qc.invalidateQueries({queryKey:['metadata-sets']})}}
 function download(){const sample={conjuntos:[{nome:'Auditoria',code:'auditoria',metadados:[{name:'data_auditoria',label:'Data da auditoria',fieldType:'date',isRequired:true},{name:'descricao_nc',label:'Descricao da NC',fieldType:'textarea'},{name:'nao_conformidades',label:'Nao conformidades',fieldType:'table',columns:['descricao_nc']}]},{nome:'Fornecedores',metadados:[]}]};const content=format==='json'?JSON.stringify(sample,null,2):'\uFEFFregistro;conjunto;nome_interno;nome_exibicao;tipo;ordem;obrigatorio;colunas\nconjunto;Auditoria;;;;;;\nmetadado;Auditoria;data_auditoria;Data da auditoria;date;1;Sim;\nmetadado;Auditoria;descricao_nc;Descricao da NC;textarea;2;Nao;\nmetadado;Auditoria;nao_conformidades;Nao conformidades;table;3;Nao;descricao_nc\nconjunto;Fornecedores;;;;;;\n';const url=URL.createObjectURL(new Blob([content],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='metadados.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <><Button onClick={()=>open('csv')}>Importar CSV</Button><Button onClick={()=>open('json')}>Importar JSON</Button><Modal title={'Importar metadados '+(format??'').toUpperCase()} open={!!format} width={900} onCancel={()=>{if(!busy)setFormat(null)}} closable={!busy} keyboard={!busy} maskClosable={!busy} footer={<Space><Button disabled={busy} onClick={()=>setFormat(null)}>Fechar</Button><Button disabled={busy||!source.trim()} onClick={validate}>Validar / visualizar</Button><Button type="primary" loading={busy} disabled={!preview} onClick={()=>void run()}>Importar {preview?preview.rows.length+preview.sets.length:''}</Button></Space>}><Space direction="vertical" style={{width:'100%'}}><Typography.Text>Crie novos conjuntos ou adicione campos a conjuntos existentes. Use nomes internos para vincular colunas de tabelas. Nenhum campo existente sera alterado.</Typography.Text><Select allowClear disabled={busy} style={{width:'100%'}} placeholder="Conjunto padrao (opcional)" value={target} options={sets.map(s=>({value:s.id,label:s.name}))} onChange={v=>{setTarget(v);setPreview(null);setError('');setResults([])}}/><Button disabled={busy} onClick={download}>Baixar modelo</Button><input type="file" accept={format==='json'?'.json':'.csv'} disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>1000000){change('');setError('Arquivo maior que 1 MB.');return}try{change(await file.text())}catch{change('');setError('Falha na leitura do arquivo.')}}}/><Input.TextArea rows={10} value={source} disabled={busy} onChange={e=>change(e.target.value)} placeholder={'Cole ou digite o conteudo '+(format??'').toUpperCase()}/>{error&&<Alert type="error" showIcon message={error}/>}{preview&&<><Alert type="info" message={preview.sets.length+' novos conjuntos: '+preview.sets.map(s=>s.name).join(', ')}/><Table<Row> size="small" rowKey={r=>r.metadataSetId+':'+r.name} dataSource={preview.rows} pagination={{pageSize:8}} columns={[{title:'Conjunto',dataIndex:'metadataSetName'},{title:'Nome',dataIndex:'label'},{title:'Tipo',dataIndex:'fieldType'},{title:'Colunas',render:(_,r)=>r.columns.join(', ')}]}/></>}{results.length>0&&<><Alert type="info" message={results.filter(r=>r.status==='Criado').length+' criados de '+results.length+' registros'}/><Table<Result> size="small" rowKey={(_,i)=>String(i)} dataSource={results} columns={[{title:'Campo',dataIndex:'name'},{title:'Resultado',dataIndex:'status'}]}/></>}</Space></Modal></>
}
