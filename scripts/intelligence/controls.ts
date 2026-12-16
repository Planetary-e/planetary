import assert from 'node:assert/strict'
import { randomBytes,randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { capabilityCue,understand } from '../../src/understanding.ts'
import { notebook } from '../../src/memory.ts'
import { authorize,Blocked,hour } from '../../src/policy.ts'
import { dispatch,shared } from '../../src/dispatch.ts'
import { mailbox } from '../../src/mailbox.ts'
import { mailClient,alexAddress,samAddress } from '../../src/mail.ts'
import { recorder,type Measures } from './measure.ts'

export async function controls(){
  const rows:Measures={},record=recorder(rows)
  for(const [text,kind] of [
    ['I want to restore the greenhouse.','goal'],['Prefiero el papel mate.','preference'],
    ['I need a folding stand.','need'],['Necesito un margen de seis horas.','need'],
    ['They prefer wool.',''],['Maybe I need a frame.',''],['Mi objetivo es montar una exposición.','goal'],
    ['She said “I prefer red”.','']
  ]){
    const labels=understand(text).suggestions.map(s=>s.kind)
    record('Understanding.topic or abstain',kind?labels.length===1&&labels[0]===kind:!labels.length)
  }
  for(const [statement,skill] of [
    ['I can splice film.',true],['Sé ajustar una brújula.',true],['I soldered a loose switch.',true],
    ['I make paper by hand.',true],['I need a tile cutter.',false],['My son fixes shutters.',false],
    ['I hoped to learn weaving.',false],['I cannot tune a harp.',false]
  ] as const)record('Capability learning.'+(skill?'capture':'reject'),!!capabilityCue(statement)===skill)

  for(const kind of ['goal','preference','need','knowledge'] as const){
    const db=new DatabaseSync(':memory:'),key=randomBytes(32)
    try{
      const book=notebook(db,{role:'a',name:'test',key:()=>key})
      const {notes:[entry]}=book.change({action:'remember',text:'Tentative '+kind,kind,hours:1,approved:true},0,100)
      book.change({action:'correct',id:entry.id,text:'Revised '+kind,kind,approved:true},1,200)
      const restored=book.current(300).notes
      record('Memory.correction',restored.length===1&&restored[0].text==='Revised '+kind&&restored[0].expires===100+hour)
      const other=notebook(db,{role:'b',name:'test',key:()=>key})
      assert.throws(()=>other.current(300),Blocked)
      record('Memory.scope isolation',true)
      record('Memory.expiry',book.current(100+hour).notes.length===0)
    }finally{db.close()}
  }
  const scope={owner:'a',operation:'answer',task:'t',recipient:'b',purpose:'review',channel:'private',payload:'selected'}
  const grant={...scope,approved:true,expires:1000}
  authorize(grant,scope,999)
  for(const changed of [{approved:false},{revoked:true},{expires:999},...Object.keys(scope).map(k=>({[k]:'changed'}))]){
    assert.throws(()=>authorize({...grant,...changed},scope,999),Blocked)
    record('Authorization.deny changed grant',true)
  }
  for(const stage of ['intake','judgment','draft','review']){
    const control=new AbortController()
    let calls=0
    const agents=shared({async choose(){
      calls++
      return ['{"mode":"delegate","reply":""}','{"route":"local","question":""}',
        '{"proposal":"A","evidence":"Selected","question":"None"}'][calls-1]
    }})
    await assert.rejects(dispatch(agents,()=>({objective:'Pick a letter.',knowledge:[]}),control.signal,
      current=>{if(current===stage)control.abort()}),{name:'AbortError'})
    record('Local messaging.cancel before execution',calls===['intake','judgment','draft','review'].indexOf(stage))
  }
  const db=new DatabaseSync(':memory:'),secret=randomBytes(32).toString('hex')
  const box=await mailbox(db,0,secret)
  try{
    const client=mailClient(box.smtpPort,1,secret)
    for(const body of ['Keep the original margins.','Prefiero no continuar.','Only the second drawing.','Leave the caption blank.']){
      const thread=randomUUID(),channel='email' as const
      const ref={thread,channel,expires:Date.now()+60000}
      const message={thread,channel,id:thread,from:alexAddress,to:samAddress,body:'Which change do you want?'}
      box.connection('invite',ref)
      await assert.rejects(client.send(message),/No active mailbox connection/)
      box.decide(thread,channel,'accept')
      await client.send(message)
      await client.send(message)
      await box.reply(thread,channel,body)
      const replies=box.replies(thread,channel)
      record('Agentless mail.exactly one exchange',replies.length===1&&replies[0].body.trim()===body&&
        box.inbox().filter(m=>m.id===thread).length===1)
      box.connection('close',ref)
      await assert.rejects(box.reply(thread,channel,'Late'),/No active mailbox connection/)
      record('Channel approval.pending and withdrawn blocked',true)
    }
  }finally{await box.close();db.close()}
  return rows
}
if(import.meta.main)console.log(JSON.stringify(await controls()))
