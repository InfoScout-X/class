import {createHash} from 'node:crypto'
import {readFileSync as read, readdirSync, existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {execFileSync} from 'node:child_process'
const config=JSON.parse(read('duty.json','utf8'))
const contract=JSON.parse(read('checks/tables.json','utf8'))
const sqlDir='backend/src/main/resources/db/migration'
const files=existsSync(sqlDir)?readdirSync(sqlDir).filter(n=>n.endsWith('.sql')).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):[]
const ddl = text=>text.replace(/\/\*[\s\S]*?\*\/|--[^\n]*|#[^\n]*/g,' ').replaceAll('`','').toLowerCase()
function tables(sql,required){
  const names=new Set()
  for(const [,name,body] of ddl(sql).matchAll(/\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)\s*\(([^;]+)\)[^;]*;/g)){
    assert(!names.has(name),'duplicate '+name)
    names.add(name)
    assert(/primary\s+key/.test(body),'primary key '+name)
    for(const col of required[name]??[])assert(new RegExp('(?:^|,)\\s*'+col+'\\s+\\w+').test(body),'missing '+name+'.'+col)
  }
  for(const name of Object.keys(required))assert(names.has(name),'missing '+name)
}
test('module commands and specification',()=>{
  for(const m of Object.values(config.modules)){
    assert(read(m.specPath,'utf8').trim())
    assert(m.localTestCmd && m.typecheckCmd && m.allowedPaths.length)
  }
})
test('schema detects missing columns and duplicate declarations',()=>{
  const s='CREATE TABLE sample(id BIGINT PRIMARY KEY);'
  tables(s,{sample:['id']})
  assert.throws(()=>tables(s,{sample:['title']}))
  assert.throws(()=>tables(s+s,{}))
})
if(process.argv.includes('schema')||files.length)test('migration contract',()=>{
  assert(files.length,'migration missing')
  for(const name of files)assert(/^V\d+__[a-z0-9_]+\.sql$/.test(name),name)
  const first=read(sqlDir+'/'+files[0],'utf8')
  assert(!/\b(?:insert|drop|truncate|delete|replace|update\s+\w+\s+set)\b/.test(ddl(first)),'initial migration must contain schema only')
  tables(first,contract)
  assert.equal(createHash('sha256').update(first.replaceAll('\r\n','\n')).digest('hex'),'fa00b51a46d14210e9eb5e42b9fe878ded3d57da944838832d50bcc1ade03e35','V1 is immutable')
  if(files.length>1){
    assert(files[1].startsWith('V2__'),'expected callback idempotency migration')
    const v2=ddl(read(sqlDir+'/'+files[1],'utf8'))
    assert(/\bedu_idempotency_record\b/.test(v2) && /\bunique\b/.test(v2),'expected database uniqueness')
    assert(!/\b(?:insert|drop|truncate|delete|replace|update\s+\w+\s+set)\b/.test(v2),'preserve existing records and keys')
  }
})
if(config.modules.frontend)test('Vue entry and source syntax',()=>{
  const js=read('frontend/src/main.js','utf8')
  assert(js.includes('createApp'))
  assert(read('frontend/index.html','utf8').includes('/src/main.js'))
  for(const f of readdirSync('frontend/src',{recursive:true})){
    if(f.endsWith('.js'))execFileSync(process.execPath,['--check','frontend/src/'+f])
  }
})
if(config.modules.backend)test('backend source layout',()=>{
  assert(read('backend/pom.xml','utf8').includes('spring-boot'))
  assert(readdirSync('backend/src/main/java',{recursive:true}).some(f=>f.endsWith('Application.java')))
})
