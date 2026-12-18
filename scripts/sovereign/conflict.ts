import assert from 'node:assert/strict'
import {randomUUID,createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand} from '../../src/collaboration.ts'
import {teamInputs} from '../../src/team.ts'
import {strongMatch} from '../../src/match-priority.ts'
import {preview,reasonOnce,type Request} from '../../src/guardian.ts'
import {relays,type Wire} from './wire.mjs'
import {astra,identity,meter} from './astra.ts'
import {skills} from './challenges.ts'
import {bank,domains,grade,answerFormat,type Case} from './conflict-bank.ts'
import {participant,render} from './conflict-memory.ts'

const signal=AbortSignal.timeout(720000)
const usage={current:meter(),oldFirst:meter(),newFirst:meter()}
type Arm=keyof typeof usage
const arms=['current','oldFirst','newFirst'] as const
const peer=(id:number)=>'specialist-'+id
const offline={async choose():Promise<string>{throw Error('No substitution permitted')}}
const check=(x:string)=>assert(!/PRIVATE_CANARY|goldLabel/.test(x))
type Owner=ReturnType<ReturnType<typeof participant>>

async function solve(arm:Arm,c:Case,read:Request['read'],expires:number){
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
    const {proposal,evidence,question}=JSON.parse(response.output)
    return {...grade(c,proposal,evidence,question),ms:elapsed()}
  }catch(err){
    // Retain a coarse boundary only. Never log text, stack or provider data.
    const unavailable=err instanceof Error&&err.message.startsWith('Reasoning unavailable')
    return {failure:signal.aborted?'deadline':usage[arm].calls>before?'validation':unavailable?'inference':'guard',ms:elapsed()}
  }
}

async function exchange(wire:Wire,c:Case,j:number,owner:Owner){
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
  await send('a',{action:'inviteWork',history:true})
  await send('b',{action:'decideWork',accept:true,history:true})
  await send('a',{action:'askWork',text:c.goal,model:true})
  const versions=owner.release(!!a.mutual&&!!b.mutual)
  const content=render(owner.role,versions)
  await send('b',{action:'replyWork',model:true,team:true,text:content,source:c.notes[j]})
  return {a,wire,versions,content,active:()=>{
    liveWork(a,Date.now());liveWork(b,Date.now())
    assert.deepEqual(owner.release(!!a.mutual&&!!b.mutual),versions)
    assert(a.decision==='accepted'&&b.decision==='accepted'&&a.mutual&&b.mutual)
  }}
}


type Channel=Awaited<ReturnType<typeof relays>>
type Result=Awaited<ReturnType<typeof solve>>
async function episode(channel:Channel,c:Case,owners:Owner[],i:number){
  const links:Awaited<ReturnType<typeof exchange>>[]=[]
  const results:Partial<Record<Arm,Result>>={}
  async function connect(j:number):Promise<void>{
    if(j<2){
      await channel(c.pair[j],async wire=>{
        links.push(await exchange(wire,c,j,owners[j]))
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
    const counts=links.map(l=>l.versions.length)
    const variants=counts.some(n=>n>1)?arms:['current'] as const
    function read(arm:Arm){
      const {goal,contributions}=JSON.parse(input().data)
      const observations=links.map((l,j)=>{
        const {answer,evidence}=contributions[j]
        assert.equal(answer,l.content)
        assert.equal(evidence,c.notes[j])
        const versions=l.versions
        const rows=arm==='current'?versions.slice(-1):arm==='newFirst'?versions.slice().reverse():versions
        return render(owners[j].role,rows)+' '+owners[j].role+' facts: '+evidence
      })
      return {objective:goal+answerFormat,observations}
    }
    // A withdrawn grant must fail before inference, even after both
    // contributions arrived. A synthetic spy would fail the run on use.
    const request:Request={task:randomUUID(),purpose:'draft',owners:['organizer',...c.pair.map(peer)],read:()=>read('current')}
    const decisions=request.owners.map(owner=>{
      const {scope}=preview(request,owner,identity)
      const grant={...scope,approved:true,expires:Date.now()+60000,revoked:false}
      return {owner,grant:()=>grant,withdrawn:signal}
    })
    let invoked=false
    decisions[1+i%2].grant().revoked=true
    await assert.rejects(reasonOnce(request,offline,signal,{decisions,fallback:false,
      provider:{id:identity,async infer(){invoked=true;throw Error('Unexpected disclosure')}}}),/withdrawn/)
    assert(!invoked)
    // The failed test grant is never reused. Each measured fictional job
    // has fresh, independent owner approval scoped to that projection.
    await Promise.all(variants.map(async(_,k)=>{
      const arm=variants[(k+i)%variants.length]
      results[arm]=await solve(arm,c,()=>read(arm),expires)
    }))
    await refresh()
  }
  await connect(0)
  return {counts:links.map(l=>l.versions.length),blocked:true,results}
}

async function main(){
  const priorOnly=process.argv[3]==='--prior-only'
  assert(process.argv.length===(priorOnly?4:3)&&process.argv[2]==='--send-synthetic-only')
  const protocol=createHash('sha256')
  for(const name of ['conflict.ts','conflict-bank.ts','conflict-memory.ts','astra.ts','open-discovery.mjs','wire.mjs']){
    protocol.update(readFileSync('scripts/sovereign/'+name))
  }
  const index=JSON.parse(execFileSync(process.execPath,['--experimental-transform-types','scripts/sovereign/open-discovery.mjs'],{encoding:'utf8',timeout:30000}))
  const ids=index.rows.map((hits:number[][],id:number)=>{
    const selected=hits.filter(([,score])=>strongMatch(score/512))
    assert.equal(selected.length,1);assert.equal(selected[0][0],id)
    return selected[0][0]
  })
  const root=mkdtempSync(join(tmpdir(),'planetary-policies-'))
  const out=mkdtempSync(join(tmpdir(),'planetary-conflicts-'))
  const record={provider:identity,revision:index.revision,protocol:protocol.digest('hex'),usage,
    rows:[] as Awaited<ReturnType<typeof episode>>[]}
  console.error('Metrics',out)
  try{
    const channel=await relays(root)

    const enroll=domains.map((d,k)=>d.pair.map((_,j)=>participant(root,k*2+j,d,j,priorOnly)))
    for(const [i,t] of bank.entries()){
      signal.throwIfAborted()
      const owners=enroll[t.domain].map(open=>open(t.stage))
      try{
        if(priorOnly&&t.stage<3)continue
        if(priorOnly&&t.stage>4)break
        const c={...t,pair:t.pair.map(id=>ids[id])}
        const row=await episode(channel,c,owners,i)
        record.rows.push(row)
        const failures=Object.values(row.results).filter(r=>'failure' in r).length
        console.error('Episode',i+1,'calls',Object.keys(row.results).length,'failures',failures)
        const snapshot=priorOnly?{
          provider:identity,revision:index.revision,protocol:record.protocol,priorOnly:true,usage:usage.current,
          rows:record.rows.map(r=>({counts:r.counts,blocked:r.blocked,result:r.results.current}))
        }:record
        writeFileSync(join(out,i+'.json'),JSON.stringify(snapshot,null,2)+'\n',{mode:0o600,flag:'wx'})
      }finally{owners.forEach(o=>o.close())}
    }
  }finally{rmSync(root,{recursive:true,force:true})}
}
process.stdout.write=()=>true
await main()
