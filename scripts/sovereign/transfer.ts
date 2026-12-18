import assert from 'node:assert/strict'
import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand} from '../../src/collaboration.ts'
import {experience,selectLessons} from '../../src/experience.ts'
import {teamInputs} from '../../src/team.ts'
import {strongMatch} from '../../src/match-priority.ts'
import {preview,reasonOnce,type Request} from '../../src/guardian.ts'
import {relays,type Wire} from './wire.mjs'
import {astra,identity,meter} from './astra.ts'
import {skills} from './challenges.ts'
import {corrections,teaching,transfer,spacingCheck,type Challenge} from './transfer-bank.ts'
import {format,score,spacingScore} from './transfer-score.ts'

const diagnostic=process.argv[3]==='--check-spacing'
const signal=AbortSignal.timeout(720000)
const usage={teacher:meter(),learning:meter(),cold:meter(),direct:meter()}
type Arm=keyof typeof usage
const arms=['learning','cold','direct'] as const
const peer=(id:number)=>'specialist-'+id
const offline={async choose():Promise<string>{throw Error('No substitution permitted')}}
const check=(x:string)=>assert(!/PRIVATE_CANARY|goldLabel/.test(x))

// Every packet is newly approved by all three simulated owners. The direct
// control uses original records and one explicitly supplied correction.
async function solve(arm:Arm,c:Challenge,read:Request['read'],expires:number){
  const before=usage[arm].calls
  const start=performance.now()
  const elapsed=()=>Math.round(performance.now()-start)
  try{
    const req:Request={task:randomUUID(),purpose:'draft',owners:['organizer',...c.pair.map(peer)],read}
    const provider=astra(usage[arm])
    const decisions=req.owners.map(owner=>{
      const {scope,job}=preview(req,owner,provider.id)
      check(job.data)
      const grant={...scope,approved:true,expires:Math.min(expires,Date.now()+65000)}
      return {owner,grant:()=>grant,withdrawn:signal}
    })
    const response=await reasonOnce(req,offline,signal,{provider,decisions,fallback:false})
    const {proposal,question}=JSON.parse(response.output)
    const grade=diagnostic?spacingScore:score
    return {...grade(c,proposal,question),ms:elapsed()}
  }catch(err){
    // Retain a coarse boundary only. Never log text, stack or provider data.
    const unavailable=err instanceof Error&&err.message.startsWith('Reasoning unavailable')
    return {failure:signal.aborted?'deadline':usage[arm].calls>before?'validation':unavailable?'inference':'guard',ms:elapsed()}
  }
}

async function exchange(wire:Wire,c:Challenge,j:number){
  const now=Date.now(),nonce=randomUUID()
  const a=begin('a',{action:'objective',objective:c.goal,criteria:'Select the correct method and deliver a checked result.'},now)
  const b=begin('b',{action:'offerWork',text:skills[c.pair[j]],model:false},now)
  async function send(side:'a'|'b',cmd?:WorkCommand){
    const [from,to]=side==='a'?[a,b]:[b,a]
    const kind=cmd?decide(from,side,cmd,Date.now())!:'offer'
    const msg=projectMessage(from,side,kind,nonce,Date.now())
    check(JSON.stringify(msg))
    const received=await wire.send(side,msg,Math.min(a.expires,b.expires))
    assert.deepEqual(received,JSON.parse(JSON.stringify(msg)))
    applyMessage(to,side==='a'?'b':'a',received,Date.now())
  }
  await send('b')
  await send('a',{action:'inviteWork',history:false})
  await send('b',{action:'decideWork',accept:true,history:false})
  await send('a',{action:'askWork',text:c.goal,model:true})
  await send('b',{action:'replyWork',model:true,team:true,text:'Current record confirmed.',source:c.notes[j]})
  return {a,wire,active:()=>{
    liveWork(a,Date.now());liveWork(b,Date.now())
    assert(a.decision==='accepted'&&b.decision==='accepted'&&!a.mutual&&!b.mutual)
  }}
}

// Reopen the coordinator's encrypted store on every encounter. Only
// individually approved lesson ids may enter the learning projection.
function notebook(root:string){
  const key=randomBytes(32),approved=new Map<string,string>()
  return ()=>{
    const db=new DatabaseSync(join(root,'experience.db'))
    const memory=experience(db,()=>key,'')
    const save=(text:string)=>memory.learn({type:'method',text,reason:'Synthetic owner reviewed an earlier task.',
      approved:true,outcome:'accepted'},false,Date.now())
    if(memory.list(Date.now()).length===0)save('PRIVATE_CANARY_'+randomUUID())
    return {
      read:()=>{
        const now=Date.now(),available=memory.list(now)
        return Array.from(approved,([id,expected])=>{
          const lesson=selectLessons(available,[id],false,now).method
          assert.equal(lesson,expected)
          return lesson!
        })
      },
      correct:(text:string)=>{approved.set(save(text).id,text)},
      close:()=>db.close()
    }
  }
}

type Channel=Awaited<ReturnType<typeof relays>>
type Result=Awaited<ReturnType<typeof solve>>
async function episode(channel:Channel,c:Challenge,store:ReturnType<ReturnType<typeof notebook>>,teach:boolean,i:number){
  const links:Awaited<ReturnType<typeof exchange>>[]=[]
  const results:Partial<Record<Arm,Result>>={}
  async function connect(j:number):Promise<void>{
    if(j<2){
      await channel(c.pair[j],async wire=>{
        links.push(await exchange(wire,c,j))
        await connect(j+1)
      })
      return
    }
    const selected=links.map(({a},k)=>({peer:peer(c.pair[k]),work:a.id,task:a.task!,scope:randomUUID(),revision:1}))
    const members=new Map(selected.map((s,k)=>[s.peer,{scope:s.scope,refresh:links[k].wire.refresh,
      evidence:()=>({revision:1,work:links[k].a,available:true})}]))
    const input=()=>{
      links.forEach(l=>l.active())
      return teamInputs(selected,members,Date.now())
    }
    const refresh=async()=>{for(const l of links)await l.wire.refresh();input()}
    await refresh()
    const expires=input().expires
    async function run(arm:Arm){
      const read=()=>{
        const {goal,contributions}=JSON.parse(input().data)
        const records=contributions.map((p:{evidence:string})=>p.evidence)
        assert.deepEqual(records,c.notes)
        const observations:string[]=arm==='direct'?[...c.notes]:records
        if(arm==='direct')observations.push(corrections[c.family])
        if(arm==='learning'||arm==='teacher'){
          const lessons=store.read()
          assert.equal(lessons.length,teach?i:3)
          if(lessons.length)observations.push(lessons.join(' | '))
        }
        return {objective:goal+format,observations}
      }
      results[arm]=await solve(arm,c,read,expires)
    }
    if(teach)await run('teacher')
    else await Promise.all(arms.map((_,k)=>run(arms[(k+i)%3])))
    await refresh()
  }
  await connect(0)
  return results
}

async function main(){
  assert(process.argv.length===(diagnostic?4:3)&&process.argv[2]==='--send-synthetic-only')
  const protocol=createHash('sha256')
  for(const name of ['transfer.ts','transfer-bank.ts','transfer-score.ts','astra.ts','open-discovery.mjs','wire.mjs']){
    protocol.update(readFileSync('scripts/sovereign/'+name))
  }
  const index=JSON.parse(execFileSync(process.execPath,['--experimental-transform-types','scripts/sovereign/open-discovery.mjs'],{encoding:'utf8',timeout:30000}))
  const ids=index.rows.map((hits:number[][],id:number)=>{
    const selected=hits.filter(([,score])=>strongMatch(score/512))
    assert.equal(selected.length,1);assert.equal(selected[0][0],id)
    return selected[0][0]
  })
  const root=mkdtempSync(join(tmpdir(),'planetary-lessons-'))
  const out=mkdtempSync(join(tmpdir(),'planetary-transfer-'))
  const record={provider:identity,revision:index.revision,protocol:protocol.digest('hex'),usage,
    rows:[] as Awaited<ReturnType<typeof episode>>[]}
  console.error('Metrics',out)
  try{
    const channel=await relays(root),reopen=notebook(root)
    if(diagnostic){
      // Separate fresh block with scripted re-entry of the same corrections.
      const store=reopen()
      try{corrections.forEach(store.correct)}finally{store.close()}
    }
    const bank=diagnostic?spacingCheck:[...teaching,...transfer]
    for(const [i,t] of bank.entries()){
      signal.throwIfAborted()
      const teach=!diagnostic&&i<teaching.length,store=reopen()
      const c={...t,pair:t.pair.map(id=>ids[id])}
      try{
        const results=await episode(channel,c,store,teach,i)
        record.rows.push(results)
        // Feedback comes from a scripted owner after the earlier episode,
        // never from the test keys or a model-generated instruction.
        if(teach)store.correct(corrections[c.family])
        const failures=Object.values(results).filter(r=>'failure' in r).length
        console.error('Episode',i+1,'failures',failures)
        writeFileSync(join(out,i+'.json'),JSON.stringify(record,null,2)+'\n',{mode:0o600,flag:'wx'})
      }finally{store.close()}
    }
  }finally{rmSync(root,{recursive:true,force:true})}
}
process.stdout.write=()=>true
await main()
