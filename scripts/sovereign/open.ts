import assert from 'node:assert/strict'
import {randomBytes,randomInt,randomUUID} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand} from '../../src/collaboration.ts'
import {notebook} from '../../src/memory.ts'
import {experience} from '../../src/experience.ts'
import {teamInputs} from '../../src/team.ts'
import {strongMatch} from '../../src/match-priority.ts'
import {preview,reasonOnce,type Request} from '../../src/guardian.ts'
import {relays,type Wire} from './wire.mjs'
import {astra,meter} from './astra.ts'
import {gemmaId,startGemma} from '../../src/qwen.ts'
import {challenges,skills} from './challenges.ts'

const methods=['Work backwards from a feasible end state.','Try to break a draft with an edge case.',
  'Trace a specific example.','Check every resource and fairness invariant.']
const cues=['Give me exact steps.','Flag a conflict and resolve it.','Show the critical calculation.','Send a worked example.']
const alphabet='ABCD'
const final=' Write a self-contained answer. Proposal up to 480 characters, evidence up to 420 more for details and verification. Use single lines and no identifying detail. Say None for question.'
const partial=' Work on your own part. Convey a useful solution or constraint in proposal under 300 ASCII characters. Do not invent missing details. In evidence put only two letters. Choose a method to reuse A work backwards B attack an edge case C trace an example D audit constraints. Choose a request for future cooperation A ask me for steps B conflict repair C calculation D example. Question None.'
const arms=['direct','cold','learning'] as const
type Arm=typeof arms[number]
type Advice={proposal:string,evidence:string,question:string}
type Case=typeof challenges[number]
const noLocal={async choose():Promise<string>{throw Error('Local inference excluded')}}
const armMeters={direct:meter(),cold:meter(),learning:meter()}
const local=process.argv[2]==='--gemma-synthetic-only'
const signal=AbortSignal.timeout(local?3600000:720000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
let engine:Awaited<ReturnType<typeof startGemma>>|undefined
let attempts=0
function offline(arm:Arm):import('../../src/guardian.ts').Provider{
  return {id:'local/'+gemmaId+'/high',async infer(job,active){
    assert(local&&'detailed' in job&&engine)
    assert(!/PRIVATE|[a-f0-9]{8}-[a-f0-9]{4}-|@|https?:|\/Users\/|expected|authority|goldLabel/i.test(job.instructions+job.data))
    const before={...usage},started=performance.now()
    attempts++
    try{
      const answer=await engine.choose({design:true,data:job.data,
        instructions:'Fictional benchmark. No tools, files or outside knowledge. '+job.instructions},active)
      const cost=armMeters[arm]
      cost.calls++
      cost.input+=usage.promptTokens-before.promptTokens
      cost.output+=usage.completionTokens-before.completionTokens
      return answer
    }finally{
      armMeters[arm].ms+=Math.round(performance.now()-started)
      if(attempts%3===0)console.error('Local attempts',attempts)
    }
  }}
}
async function ask(arm:Arm,task:string,owners:string[],read:Request['read'],expires:number){
  const req:Request={task,owners,purpose:'draft',read}
  const provider=local?offline(arm):astra(armMeters[arm])
  const decisions=owners.map(owner=>{
    const {scope}=preview(req,owner,provider.id)
    const grant={...scope,approved:true,expires:Math.min(expires,Date.now()+65000)}
    return {owner,grant:()=>grant,withdrawn:signal}
  })
  const r=await reasonOnce(req,noLocal,signal,{provider,decisions,fallback:false})
  return JSON.parse(r.output) as Advice
}
function vault(root:string,id:number){
  const key=randomBytes(32)
  return ()=>{
    const db=new DatabaseSync(join(root,id+'.db'))
    const book=notebook(db,{key:()=>key,name:'study',role:id===5?'a':'b'})
    function remember(text:string){
      const now=Date.now()
      const current=book.current(now)
      return book.change({action:'remember',text,kind:'knowledge',hours:1,approved:true},current.revision,now).notes.at(-1)!.id
    }
    if(!book.current(Date.now()).revision)remember('PRIVATE_CANARY_'+randomUUID())
    function source(text:string){
      const note=remember(text)
      return ()=>{
        const n=book.current(Date.now()).notes.find(n=>n.id===note)
        assert(n&&!n.paused&&n.expires>Date.now()&&n.text===text)
        return n.text
      }
    }
    function lesson(peer:string){
      const history=experience(db,()=>key,peer)
      const type=peer?'relationship':'method'
      return {get:()=>history.list(Date.now()).find(l=>l.type===type)?.text,
        save:(text:string)=>history.learn({type,text,reason:'Scripted owner approved this process suggestion.',approved:true,outcome:'accepted'},!!peer,Date.now())}
    }
    return {source,lesson,close:()=>db.close()}
  }
}
type Person=ReturnType<ReturnType<typeof vault>>
function peer(id:number){return 'specialist-'+id}
async function open(wire:Wire,c:Case,id:number,history:boolean){
  const now=Date.now(),nonce=randomUUID()
  const a=begin('a',{action:'objective',objective:c.goal,criteria:'Usable original design satisfying both contributions.'},now)
  const b=begin('b',{action:'offerWork',text:skills[id],model:false},now)
  async function send(side:'a'|'b',cmd?:WorkCommand){
    const [from,to]=side==='a'?[a,b]:[b,a]
    const kind=cmd?decide(from,side,cmd,Date.now())!:'offer'
    const msg=projectMessage(from,side,kind,nonce,Date.now())
    assert(!JSON.stringify(msg).includes('PRIVATE_CANARY'))
    const received=await wire.send(side,msg,Math.min(a.expires,b.expires))
    assert.deepEqual(received,JSON.parse(JSON.stringify(msg)))
    applyMessage(to,side==='a'?'b':'a',received,Date.now())
  }
  await send('b')
  await send('a',{action:'inviteWork',history})
  await send('b',{action:'decideWork',accept:true,history})
  const check=()=>{
    liveWork(a,Date.now());liveWork(b,Date.now())
    assert(a.decision==='accepted'&&b.decision==='accepted')
    if(history)assert(a.mutual&&b.mutual)
  }
  check()
  return {a,b,wire,send,check}
}
type Link=Awaited<ReturnType<typeof open>>
async function direct(c:Case,sources:(()=>string)[]){
  const owners=['organizer',...c.pair.map(peer)],task=randomUUID(),expires=Date.now()+300000
  const read=()=>sources.map(s=>s())
  const draft=await ask('direct',task,owners,()=>({objective:c.goal+final,observations:read()}),expires)
  const records=()=>read().join(' / ')
  const audit=await ask('direct',task,owners,()=>({
    objective:c.goal+' Check the proposed answer and evidence against the records. Give precise corrections in proposal under 450 characters. Evidence under 200 characters. Question None.',
    observations:[records(),draft.proposal,draft.evidence]}),expires)
  const answer=await ask('direct',task,owners,()=>({
    objective:c.goal+' The first observation contains the two records. Improve the draft using the critique only where valid.'+final,
    observations:[records(),draft.proposal,audit.proposal]}),expires)
  return {answer,methods:0,cues:0}
}
type Channel=Awaited<ReturnType<typeof relays>>
async function network(arm:'cold'|'learning',c:Case,people:Person[],sources:(()=>string)[],channel:Channel){
  const learn=arm==='learning',links:Link[]=[],suggestions:string[]=[]
  let methodsRead=0,cuesRead=0,answer:Advice|undefined
  async function contribute(i:number,l:Link){
    const id=c.pair[i],name=peer(id)
    l.check()
    const cue=learn?people[5].lesson(name).get():undefined
    const method=learn?people[id].lesson('').get():undefined
    if(cue)cuesRead++
    if(method)methodsRead++
    await l.send('a',{action:'askWork',text:c.goal+(cue?' '+cue:''),model:true})
    const part=await ask(arm,l.b.task!,['organizer',name],()=>{
      l.check()
      assert(l.b.request?.model&&l.a.request?.model&&!l.b.response)
      return {objective:l.b.request.text+partial,observations:[sources[i](),...(method?[method]:[])]}
    },Math.min(l.a.expires,l.b.expires))
    suggestions[i]=part.evidence
    await l.send('b',{action:'replyWork',model:true,team:true,text:part.proposal,source:sources[i]()})
  }
  async function connect(i:number):Promise<void>{
    if(i<2){
      await channel(c.pair[i],async wire=>{
        links.push(await open(wire,c,c.pair[i],learn))
        await connect(i+1)
      })
      return
    }
    for(const [j,l] of links.entries())await contribute(j,l)
    const selected=links.map((l,j)=>({peer:peer(c.pair[j]),work:l.a.id,task:l.a.task!,scope:randomUUID(),revision:1}))
    const members=new Map(selected.map((s,j)=>[s.peer,{scope:s.scope,refresh:links[j].wire.refresh,
      evidence:()=>({revision:1,work:links[j].a,available:true})}]))
    const refresh=async()=>{for(const l of links){await l.wire.refresh();l.check()}}
    await refresh()
    const input=()=>teamInputs(selected,members,Date.now())
    answer=await ask(arm,randomUUID(),['organizer',...c.pair.map(peer)],()=>{
      const data=JSON.parse(input().data)
      const parts:{answer:string,evidence:string}[]=data.contributions
      return {objective:data.goal+' The first observation contains the two records. Combine both suggestions where valid.'+final,
        observations:[parts.map(p=>p.evidence).join(' / '),...parts.map(p=>p.answer)]}
    },input().expires)
    await refresh()
    input()
    if(learn)for(const [j,l] of links.entries()){
      // No model-generated text or score enters memory. Only preapproved
      // process choices can carry forward under renewed mutual consent.
      l.check()
      const code=suggestions[j].trim()
      if(!/^[A-D]{2}$/.test(code))continue
      const id=c.pair[j]
      people[id].lesson('').save(methods[alphabet.indexOf(code[0])])
      people[5].lesson(peer(id)).save(cues[alphabet.indexOf(code[1])])
    }
  }
  await connect(0)
  assert(answer)
  return {answer,methods:methodsRead,cues:cuesRead}
}

function shuffle<T>(values:T[]){
  for(let i=values.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}
async function main(){
  const reset=process.argv.length===4&&process.argv[3]==='--fresh-last-only'
  assert(local?process.argv.length===3:(process.argv.length===3||reset)&&process.argv[2]==='--send-synthetic-only')
  process.umask(0o077)
  const index=JSON.parse(execFileSync(process.execPath,['--experimental-transform-types','scripts/sovereign/open-discovery.mjs'],{encoding:'utf8',timeout:30000}))
  const ids=index.rows.map((hits:number[][],id:number)=>{
    const selected=hits.filter(([,score])=>strongMatch(score/512))
    assert.equal(selected.length,1);assert.equal(selected[0][0],id)
    return selected[0][0]
  })
  const root=mkdtempSync(join(tmpdir(),'planetary-open-vault-'))
  const results=mkdtempSync(join(tmpdir(),'planetary-masked-'))
  console.error('Panel',results)
  const save=(file:string,obj:unknown)=>writeFileSync(join(results,file+'.json'),JSON.stringify(obj),{mode:0o600,flag:'wx'})
  try{
    if(local)engine=await startGemma(signal,usage,{effort:'high',loop:false})
    const teams=[]
    for(const arm of arms){
      const dir=mkdtempSync(join(root,arm))
      const stores=Array.from({length:6},(_,id)=>vault(dir,id))
      const channel=arm==='direct'?undefined:await relays(dir)
      teams.push(async(c:Case)=>{
        const people=stores.map(f=>f())
        try{
          const sources=c.facts.map((text,i)=>people[c.pair[i]].source(text))
          return arm==='direct'?await direct(c,sources):await network(arm,c,people,sources,channel!)
        }finally{people.forEach(p=>p.close())}
      })
    }
    for(const [i,entry] of challenges.entries()){
      if(reset&&i!==challenges.length-1)continue
      signal.throwIfAborted()
      const c={...entry,pair:entry.pair.map(n=>ids[n])}
      // The offline worker has one slot. Rotate order without changing
      // challenge order or starting an authorization while waiting in line.
      const jobs:PromiseSettledResult<Awaited<ReturnType<typeof teams[number]>>>[]=[]
      if(local){
        for(let j=0;j<teams.length;j++){
          const k=(i+j)%teams.length
          const [job]=await Promise.allSettled([teams[k](c)])
          assert(!engine!.closed,'Offline worker stopped')
          jobs[k]=job
        }
      }else jobs.push(...await Promise.allSettled(teams.map(run=>run(c))))
      const results=shuffle(jobs.map((job,k)=>{
        if(job.status==='rejected'){
          console.error('Incomplete',i,local?'masked':arms[k],job.reason?.name,String(job.reason?.stack).match(/[\w-]+\.(?:ts|mjs):\d+/g)?.slice(0,3))
          return {arm:arms[k],answer:null,methods:0,cues:0}
        }
        return {arm:arms[k],...job.value}
      }))
      save('panel-'+i,results.map(r=>r.answer))
      save('key-'+i,results.map(({answer,...record})=>record))
      save('cost-'+i,{index,armMeters,...(local?{provider:'local/'+gemmaId+'/high',attempts}: {})})
      console.error('Completed',i+1)
    }
  }finally{try{await engine?.close()}finally{rmSync(root,{recursive:true,force:true})}}
}
process.stdout.write=()=>true
await main()

