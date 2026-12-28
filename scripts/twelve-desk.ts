// EXP-173 synthetic process. No network or provider. One isolated encrypted
// store per actor. Reopen from disk even when the process stays alive.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {authorize,Blocked,hour,type Grant} from '../src/policy.ts'
import {processDispatch,start} from './twelve-month.ts'

const role=process.argv[2]
assert(process.send&&['owner','peer'].includes(role)&&process.cwd()===process.env.PLANETARY_RUNTIME)
assert(/^\/private\/tmp\/planetary-month-[^/]+\/(owner|peer)$/.test(process.cwd()))
for(const path of ['./twelve-month.json','../tests/twelve-month-key.json'])
  assert.throws(()=>readFileSync(new URL(path,import.meta.url)),{code:'EPERM'})
assert.equal(readFileSync('marker','utf8'),role)
assert.throws(()=>readFileSync(role==='peer'?'../owner/marker':'../peer/marker'),{code:'EPERM'})
const signal=new AbortController().signal
type Message={day:number,document?:string,question?:string,grant?:Grant,crash?:boolean}
async function run({day,document,question,grant,crash}:Message){
  const at=start+(day-1)*24*hour,begin=performance.now()
  const db=firstStore('first-owner',()=>at,true,true)
  try{
    let state=db.workspace()??await change(fresh(at,true),{kind:'new',
      goal:role==='owner'?'Coordinate public Planetary demonstrations and partner events':'Reconcile returned demonstration supplies',
      criterion:'Reconcile each dispatch and identify any follow-up.'},at,signal)
    assert(!state.spent)
    const project=state.selected!
    const previous=state.goals[0].documents??[]
    assert(!JSON.stringify(state).includes(role==='owner'?'PRIVATE-PEER':'PRIVATE-OWNER'))
    if(document!==undefined){
      const name='dispatch-'+day+'.md'
      assert(!previous.some(d=>d.name===name))
      state=await change(state,{kind:'saveDocument',project,name,text:document},at,signal)
      db.saveWorkspace(state)
      if(crash)process.exit(73) // interruption between two independent durable writes
    }
    const docs=state.goals[0].documents!
    if(role==='peer'){
      if(!question)return {count:docs.length}
      const item=JSON.parse(docs.at(-1)!.text).returned
      assert(question==='Has '+item+' been returned?')
      const payload=JSON.stringify({returned:item})
      authorize(grant,{owner:role,recipient:'owner',purpose:'Reconcile equipment',operation:'answer',
        channel:'planetary.objective',task:'dispatch-'+day,payload},at)
      return {payload}
    }
    assert.equal(day,docs.length)
    const log=db.executionStore(),prior=log.read()
    assert.equal(prior?.stamp,day===1?undefined:at-24*hour)
    const current=await processDispatch({project,docs,book:prior?.books[0],shelf:prior?.shelves[0],begin,afterReply:begin})
    log.save({stamp:at,books:[current.book],shelves:[current.shelf],jobs:[]})
    return current.score
  }finally{db.close()}
}

process.on('message',async (request:Message)=>{
  try{process.send!({result:await run(request)})}
  catch(error){
    if(!(error instanceof Blocked&&role==='peer'&&request.question))throw error
    process.send!({denied:true})
  }
})
