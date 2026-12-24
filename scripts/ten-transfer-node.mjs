import {sheetChange,stage} from '../src/eight/sheets.ts'
import {analyze} from '../src/tools/runner.ts'
import {parseCSV} from '../src/tools/sheet.ts'
// Temporary synthetic owners. The trusted test supervisor supplies owner
// choices separately from wire data. Each child owns its own encrypted book.
import {once} from 'node:events'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {runtime} from '../src/runtime.ts'
import {memoryKey} from '../src/memory-key.ts'
import {deviceRecord} from '../src/device-record.ts'
import {requireThat} from '../src/policy.ts'
import {approvedCopy,importTrial,revise} from '../src/eight/follow.ts'
import {pack,unpack,resolve} from '../src/tools/follow.ts'
import {digest} from '../src/tools/runner.ts'

process.umask(0o077)
const path=join(runtime(),'personal.sqlite')
const key=memoryKey('a','default','software',existsSync(path))
const vault=deviceRecord(new DatabaseSync(path),key,'owner','network_experience','ten-transfer')

async function act(op,now){
  const state=vault.read()
  if(op.kind==='sheet'){
    requireThat(op.approved===true&&['peer','owner'].includes(op.name)&&
      (!state||state.name===op.name&&state.sheetTrial&&state.until>now))
    const until=state?.until??now+60000
    let shelf=state?.shelf,blank
    if(op.program){
      requireThat(!state&&op.name==='peer')
      const table=parseCSV(op.csv)
      const analysis=await analyze(op.program,table)
      shelf=stage(undefined,op.name,{at:now,source:'chatgpt',message:op.csv,answer:'Synthetic'},analysis,until)
    }else{
      const changed=await sheetChange(shelf,op.name,op.action,until)
      shelf=changed.next
      blank=changed.blank
    }
    requireThat(Date.now()<until)
    vault.save({name:op.name,sheetTrial:true,shelf,until})
    // Only the synthetic supervisor sees observations for grading.
    return {pid:process.pid,offer:shelf?.offer?.id,active:shelf?.active?.id,
      publisher:shelf?.guard?.issuer?.pin,edition:shelf?.active?.seal?.edition,
      results:(shelf?.offer??shelf?.active)?.results,blank}
  }
  if(op.kind==='open'){
    requireThat(!state&&op.approved===true)
    let book
    // Each example is an owner correction to a different local item.
    for(const [index,row] of op.examples.entries()){
      book=await revise(book,op.name,now,[],{kind:'add',person:op.records[0].person,
        item:'Trial '+index,direction:'me',signal:row.signal})
      book=await revise(book,op.name,now,[],{kind:'correct',id:book.rows.at(-1).id,...row})
    }
    book=await revise(book,op.name,now,[],{kind:'learn'})
    vault.save({name:op.name,profile:op.profile,records:op.records,book})
    return {pid:process.pid,localProposal:!!book.pending}
  }
  requireThat(state)
  if(op.kind==='probe')return op.paths.map(p=>{try{readFileSync(p);return true}catch{return false}})
  const change=async command=>{state.book=await revise(state.book,state.name,now,[],command)}
  if(op.kind==='review'){
    requireThat(op.approved===true&&!state.book.active)
    if(state.name==='owner'){
      requireThat(op.id===digest(op.file))
      state.book=await importTrial(state.book,op.file,now)
    }
    const p=state.book.pending
    const id=digest(pack({format:'planetary.case.1',rules:p.rules}))
    requireThat(state.name==='peer'||id===op.id)
    state.review={id,trial:p.id,checks:p.checks}
    vault.save(state)
    return state.review
  }
  if(op.kind==='reject'||op.kind==='withdraw'){
    requireThat(op.id===state.review?.id)
    await change({kind:op.kind==='reject'?'discard':'retire'})
    delete state.review
    delete state.grant
    vault.save(state)
    return true
  }
  if(op.kind==='adopt'){
    if(!state.review||op.id!==state.review.id||op.trial!==state.review.trial||op.approved!==true||
      !Number.isSafeInteger(op.until)||Math.max(now,Date.now())>=op.until||op.until>now+60000)return false
    await change({kind:'activate',id:op.trial})
    state.grant={owner:state.name,id:op.id,since:now,until:op.until}
    vault.save(state)
    return true
  }
  function allowed(){
    const grant=state.grant
    return grant?.owner===state.name&&grant.id===op.id&&grant.since<=now&&now<grant.until&&Date.now()<grant.until
  }
  if(op.kind==='share'){
    requireThat(allowed()&&op.approved===true&&state.name==='peer'&&op.to==='owner')
    return approvedCopy(state.book,now)
  }
  if(op.kind==='confirm'){
    // This is a separate owner observation. No mail body enters the node.
    const row=state.records.find(r=>r.source===op.source&&r.project===state.name)
    requireThat(state.name==='owner'&&op.approved===true&&row&&row.until>now&&
      row.direction==='them'&&row.signal==='request'&&now>row.at)
    state.records.push({...row,source:'Verified receipt',signal:'delivered',at:now})
    vault.save(state)
    return true
  }
  if(op.kind==='use'){
    if(!allowed())return null
    const file=approvedCopy(state.book,now)
    requireThat(digest(file)===op.id)
    const rows=await resolve(unpack(file),state.records,state.name,now)
    requireThat(allowed())
    return {rows,profile:state.profile,origin:state.book.active.origin}
  }
  throw Error()
}
process.once('disconnect',()=>process.exit(0))
while(process.connected){
  const [{op,now}]=await once(process,'message')
  try{process.send({result:await act(op,now)})}
  catch{process.send({failed:true})}
}
