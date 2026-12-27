import {modify,propose} from '../src/eight/software.ts'
import {blankView,inspectView} from '../src/tools/record-transfer.ts'
import {preview,execute} from '../src/tools/software.ts'
import {projectRows} from '../src/tools/record-view.ts'
import {sheetChange,stage} from '../src/eight/sheets.ts'
import {analyze} from '../src/tools/runner.ts'
import {blankOf,parseCSV} from '../src/tools/sheet.ts'
import {checkAnswers} from '../src/tools/guardian.ts'
import {shape} from '../src/tools/contract.ts'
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
  // Synthetic record exchange. All local instructions arrive separately from rule.
  if(op.kind==='filter'){
    requireThat(!state&&op.approved===true&&op.name==='peer'&&op.program.runtime==='records-1')
    const tool=await preview(op.program.code,op.program.name,op.row,undefined,'records-1')
    requireThat(digest(tool.program)===digest(op.program))
    const rule=blankView(tool.program,0)
    requireThat(digest(rule)===op.reviewed)
    vault.save({name:op.name,source:tool.program,privateRow:op.row})
    return {pid:process.pid,rule}
  }
  if(op.kind==='inspectFilter'){
    requireThat(!state&&op.name==='owner'&&op.approved===true&&digest(op.rule)===op.reviewed)
    const tool=await inspectView(op.rule,op.examples[0])
    let sample={}
    for(const input of op.examples)sample=(await execute(tool.program,input,sample)).state
    const observed=projectRows(tool.program,sample)[0].rows
    requireThat(observed.length>0&&observed.length<op.examples.length&&digest(observed)===digest(op.expected))
    const shelf=propose(undefined,op.name,op.reviewed,now,tool,now+30000)
    vault.save({name:op.name,filter:shelf,until:now+30000,origin:op.reviewed})
    return {pid:process.pid,id:shelf.software.offer.id}
  }
  if(op.kind==='useFilter'){
    requireThat(state?.filter&&state.name===op.name&&op.name==='owner'&&op.approved===true&&
      op.reviewed===state.origin&&Math.max(now,Date.now())<state.until)
    const {action}=op
    requireThat(['adopt','dismiss','run','forget'].includes(action.kind))
    const {next}=await modify(state.filter,op.name,action)
    vault.save({...state,filter:next??null})
    const tool=next?.software?.active
    return tool?projectRows(tool.program,tool.result?.state??{})[0].rows:null
  }
  // Synthetic one-shot request. The supervisor checks both owners' grants.
  // The requester keeps only a receipt fingerprint, never a peer program.
  if(op.kind==='request'){
    requireThat(!state&&op.approved===true)
    const request={rows:parseCSV(op.csv).rows}
    vault.save({request:digest(request),until:now+30000})
    return {pid:process.pid,request}
  }
  if(op.kind==='receipt'){
    shape(op.answer,'request,total')
    requireThat(op.approved===true&&state?.request&&state.request===op.answer.request&&
      state.until>now&&Number.isSafeInteger(op.answer.total))
    vault.save({complete:true})
    return op.answer.total
  }
  if(op.kind==='total'){
    const active=state?.shelf?.active
    requireThat(op.approved===true&&state?.sheetTrial&&state.name==='peer'&&
      active?.origin==='agent'&&active.id===op.id&&state.until>now&&!state.served)
    shape(op.request,'rows')
    const {rows}=op.request
    requireThat(Array.isArray(rows)&&rows.length===2&&rows.every(r=>
      Array.isArray(r)&&r.length===5&&r.every(Number.isSafeInteger)))
    // Reserve before execution. Never save the input or replace the local results.
    vault.save({...state,served:true})
    const csv=[active.program.columns,...rows].map(r=>r.join(',')).join('\n')
    const {next}=await sheetChange(state.shelf,'peer',{kind:'run',id:op.id,csv},state.until,now)
    const result=next.active.results[1]
    requireThat(Date.now()<state.until&&result.length===1&&Number.isSafeInteger(result[0]))
    return {request:digest(op.request),total:result[0]}
  }
  if(op.kind==='sheet'){
    requireThat(op.approved===true&&['peer','owner'].includes(op.name)&&
      (!state||state.name===op.name&&state.sheetTrial&&state.until>now))
    // The two-way trial waits for the ordinary relay quota window. Both
    // owners opt in at initialization. No operation renews an existing lease.
    const until=state?.until??now+(op.twoWay===true?120000:60000)
    let shelf=state?.shelf,blank
    if(op.program){
      if(state){
        requireThat(shelf?.active?.seal&&shelf.active.id===op.revise&&!shelf.offer&&
          now<shelf.active.until&&digest(blankOf(op.program))!==shelf.active.seal.hash)
      }else requireThat(op.name==='peer')
      const table=parseCSV(op.csv)
      const analysis=await analyze(op.program,table)
      if(state)checkAnswers(analysis.results,op.expected)
      shelf=stage(shelf,op.name,{at:now,source:state?'local':'chatgpt',message:op.csv,answer:'Synthetic'},
        analysis,Math.min(until,shelf?.active?.until??until))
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
