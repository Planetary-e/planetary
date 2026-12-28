// EXP-172. Product components only. No provider, external mail, network or evaluator key.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {change,fresh} from '../src/objective/workspace.ts'
import {hour,Blocked} from '../src/policy.ts'
import {scan,revise,type Book} from '../src/eight/follow.ts'
import {modify,propose,type Instance} from '../src/eight/software.ts'
import {readReply} from '../src/eight/mail-reply.ts'
import {preview} from '../src/tools/software.ts'
import {projectRows,records} from '../src/tools/record-view.ts'
import type {Shelf} from '../src/eight/sheets.ts'

type Updates=Record<string,boolean|null>
export type Day=[string,Updates,string,('peer'|'mail'|'wrong')?,string?]
const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const {program,example}=read('../tests/fixtures/alpha11-kit.json')
const resume=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
export const start=Date.UTC(2031,2,1,9)
const signal=new AbortController().signal

// Two fictional approvals and two owner-labelled examples each week. No grading examples.
async function teach(project:string,now:number){
  let book=await revise(undefined,project,now,[],{kind:'learn'})
  for(const [item,person] of [['journal','Oli'],['banner','Ivy']]){
    book=await revise(book,project,now,[],{kind:'add',item,person,direction:'me',signal:'promise',
      sample:'I reserved the '+item+' for '+person+'.'})
  }
  assert(book?.pending)
  return revise(book,project,now,[],{kind:'activate',id:book.pending.id})
}

async function activate(project:string,now:number){
  assert.equal(program.runtime,'records-1')
  const checked=await preview(program.code,program.name,example,signal,program.runtime)
  const proposal=propose(undefined,project,'EXP-160',now,checked,now+168*hour)
  return (await modify(proposal,project,{kind:'adopt',id:proposal.software!.offer!.id})).next!
}

// The owner maps each reviewed reply to its reference. No inferred identity or auto-acceptance.
export async function incoming(channel:Day[3],reference:string|undefined,day:number){
  if(!channel)return {}
  assert(reference)
  const from='desk@demo.invalid',to='visitor@demo.invalid',id='loan'+day
  const raw=['From: '+(channel==='wrong'?'other@demo.invalid':to),'To: '+from,
    'Message-ID: <response'+day+'@demo.invalid>','In-Reply-To: <'+id+'@demo.invalid>','','Returned.'].join('\r\n')
  const reply=()=>readReply(Buffer.from(raw).toString('base64'),id,to,{from,ancestors:[],seen:[]})
  if(channel==='wrong'){
    await assert.rejects(reply(),Blocked)
    return {}
  }
  if(channel==='mail'){
    assert.equal((await reply()).body,'Returned.')
    return {[reference]:true}
  }
  throw Error('Peer reports come from their separate workspace.')
}

function sheet(rows:Updates){
  return Object.keys(rows).sort().flatMap(k=>rows[k]===true?[]:[rows[k]===null?'?'+k:k]).join(' ')
}
function classify(book:Book|undefined,message:string){
  const {result}=scan(book,[],'draft',message).candidates[0]
  if(!result||result==='review'||result.direction!=='me')return result
  return result.person+'/'+result.item+(result.signal==='promise'?'':'/'+result.signal)
}

export async function replay(shared:boolean){
  const days:Day[]=read('./twelve-month.json')
  let owner=fresh(start,true)
  let peer=await change(fresh(start,true),{kind:'addNote',text:'PRIVATE-PEER-MARKER'},start,signal)
  owner=await change(owner,{kind:'new',goal:'Coordinate public Planetary demonstrations and partner events',
    criterion:'Reconcile each dispatch and identify any follow-up.'},start,signal)
  const project=owner.selected!
  const daily=[]
  let book:Book|undefined,shelf:Shelf|undefined,spreadsheet:Updates={}
  for(const [i,[goal,input,message,channel,reference]] of days.entries()){
    const at=start+i*24*hour,day=i+1
    const changes={...input}
    const begin=performance.now()
    if(shared&&channel==='peer'){
      assert(reference)
      peer=await change(resume(peer),{kind:'addNote',text:'Returned '+reference},at,signal)
      // Scripted disclosure of this one approved status. No transport.
      const approved=peer.notes[0].text
      assert.equal(approved,'Returned '+reference)
      changes[reference]=true
    }else if(shared)Object.assign(changes,await incoming(channel,reference,day))
    const afterReply=performance.now()
    owner=await change(resume(owner),{kind:'saveDocument',project,name:'dispatch-'+day+'.md',
      text:goal+'\n'+message+'\n'+JSON.stringify(changes)},at,signal)
    assert(!owner.spent)
    assert(!peer.spent)
    const docs=owner.goals[0].documents!
    assert.equal(docs.length,day)
    for(const [j,doc] of docs.entries())assert(doc.text.startsWith(days[j][0]+'\n'+days[j][2]+'\n'))
    assert(!JSON.stringify(owner).includes('PRIVATE-PEER-MARKER'))
    const result=await processDispatch({project,docs,book,shelf,spreadsheet,begin,afterReply})
    daily.push(result.score)
    book=result.book
    shelf=result.shelf
    spreadsheet=result.spreadsheet
  }
  return daily
}

// Shared with EXP-173. The node only reads documents received so far.
export async function processDispatch({project,docs,book,shelf,spreadsheet,begin,afterReply}:{
  project:string,docs:{text:string}[],book?:Book,shelf?:Shelf,spreadsheet?:Updates,begin:number,afterReply:number
}){
  const day=docs.length,i=day-1,at=start+i*24*hour
  const [,message,text]=docs.at(-1)!.text.split('\n')
  const changes:Updates=JSON.parse(text)
  const memory:Updates={}
  const first=i-i%7
  for(const doc of docs.slice(first))Object.assign(memory,JSON.parse(doc.text.split('\n').at(-1)!))
  const plain=classify(undefined,message)
  const afterMemory=performance.now()
  if(!spreadsheet)spreadsheet={...memory}
  if(i===first)spreadsheet={}
  Object.assign(spreadsheet,changes)
  const filtered=sheet(spreadsheet)
  const afterSheet=performance.now()
  if(!shelf||!book||at>=book.until||at>=shelf.software!.active!.until){
    book=await teach(project,at)
    shelf=await activate(project,at)
  }else{
    book=resume(book)
    shelf=resume(shelf)
  }
  assert(book)
  const afterSetup=performance.now()
  const learned=classify(book,message)
  const id=shelf.software!.active!.id
  const beforeWrites=performance.now()
  let edits=0,unknown=0
  for(const [kitReference,returned] of Object.entries(changes)){
    const active:Instance=shelf.software!.active!
    const index=records(active.program,active.result?.state??{}).findIndex(row=>row.kitReference===kitReference)
    if(returned===null){
      unknown++
      await assert.rejects(modify(shelf,project,{id,kind:'run',input:{kitReference,returned:'unknown'}}),Blocked)
      continue
    }
    if(index>=0)edits++
    shelf=(await modify(shelf,project,index>=0?{id,kind:'edit',index,input:{kitReference,returned}}:
      {id,kind:'run',input:{kitReference,returned}})).next!
  }
  const active=shelf.software!.active!
  const projected=projectRows(active.program,active.result!.state)[0].rows.map(r=>r.kitReference).sort().join(' ')
  const afterTool=performance.now()
  // Same documents and learned wording. Disable software, check blocked use and fall back to a sheet.
  const stopped=(await modify(shelf,project,{kind:'toggle',id})).next!
  await assert.rejects(modify(stopped,project,{kind:'run',id,input:example}),Blocked)
  const off=sheet(memory)
  assert.equal(off,filtered)
  const restored=(await modify(stopped,project,{kind:'toggle',id})).next!
  assert.deepEqual(restored.software!.active!.result,active.result)
  shelf=restored
  return {book,shelf,spreadsheet,score:{day,filtered,off,projected,plain,learned,edits,unknown,writes:Object.keys(changes).length-unknown,
    documents:docs.length,replyMs:afterReply-begin,memoryMs:afterMemory-afterReply,sheetMs:afterSheet-afterMemory,
    setupMs:afterSetup-afterSheet,learnedMs:beforeWrites-afterSetup,toolMs:afterTool-beforeWrites}}
}
