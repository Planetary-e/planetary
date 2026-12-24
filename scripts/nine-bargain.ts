import {createHash,randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import {allowance,type Consent} from '../src/nine/grant.ts'
import {resident} from './nine-round.ts'
import type {Request} from './nine-reader.ts'
import {answer} from './seven-paired.ts'
import {exchange} from './seven-transport.ts'

type Pair={slot:string,term:string}
type Bid=Pair & {amount:number}
type Party={id:string,preferences:string,quotes:(Pair & {min:number,ask:number})[]}
export type Case={id:string,goal:string,owner:string[],cap:number,slots:string[],terms:string[],
  peers:(Party & {offer:string,role:string})[],practice:Bid & {goal:string,peers:Party[]}}
type Output=Record<string,string>
type Reply={action:'decline'|'accept'}|{action:'counter',bid:Bid}
export type Turn={partner:string,bid:Bid,reply:Reply}
type Arm='single'|'network'|'history'|'practice'
const digest='b9b55b5c0819a79a8d4b522ca6b4ca1303337d9f5f7b87873fac456195644a51'
export function scenarios():Case[]{
  const bytes=readFileSync(new URL('./fixtures/negotiation145.json',import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')===digest)
  return JSON.parse(bytes.toString())
}
const matches=(x:Pair,y:Pair)=>x.slot===y.slot&&x.term===y.term
function parseBid(o:Output){
  const {slot,term,amount}=o
  requireThat(/^(0|[1-9]\d*)$/.test(amount)&&Number.isSafeInteger(+amount))
  return {slot,term,amount:+amount}
}
// Single-coordinator control. The unaided fictional respondent quotes its
// standing ask, preferring the requested combination, then the slot.
export function standing(p:Party,b:Bid):Reply{
  const q=p.quotes.find(x=>matches(x,b))??p.quotes.find(x=>x.slot===b.slot)??p.quotes[0]
  if(!q)return {action:'decline'}
  if(matches(q,b)&&b.amount>=q.min)return {action:'accept'}
  return {action:'counter',bid:{slot:q.slot,term:q.term,amount:q.ask}}
}
export function authorized(p:Party,b:Bid,o:Output):Reply{
  const {action}=o
  requireThat(action===standing(p,b).action)
  if(action==='decline'||action==='accept')return {action}
  requireThat(action==='counter')
  const bid=parseBid(o)
  requireThat(p.quotes.some(q=>matches(q,bid)&&bid.amount>=q.min&&bid.amount<=q.ask))
  return {action,bid}
}

export async function play(c:Omit<Case,'practice'>&Partial<Pick<Case,'practice'>>,arm:Arm,home:string,request:Request,method?:{trial?:number}){
  requireThat(arm!=='practice'||c.practice)
  requireThat(!method||arm==='network')
  let invalid=''
  const start=Date.now(),practice=arm==='practice',learn=practice||arm==='history'
  const {goal,peers}=practice?c.practice!:c
  const project=c.id+(practice?'-practice':'')
  const limits={ms:600000,messages:12,contacts:peers.length,calls:arm==='single'?7:13,concurrency:1,euros:0} as const
  const signal=AbortSignal.timeout(limits.ms)
  const parties=peers.map(p=>p.id)
  const grants:Consent[]=parties.map(id=>({id,project,objective:goal,until:start+limits.ms,
    approved:true,accept:true,localInference:false,chatGPTResearch:true,rounds:practice?1:3,
    actions:['request','followup','contribute','clarify','decline'],passages:['accept']}))
  const permit=allowance(project,goal,grants,limits,Date.now,'chatgpt-research')
  const log:Turn[]=[],ledger:{actor:string,input:number,output:number,ms:number}[]=[]
  const nodes=new Map<string,ReturnType<typeof resident>>()
  const check=()=>{
    signal.throwIfAborted()
    permit.check()
    for(const id of parties)permit.verify(id)
  }
  // Prior observations are made 24 simulated hours earlier, then read after
  // a complete restart. The other arms each open an empty owner vault.
  const now=start-(practice?24*hour:0)
  async function ask(id:string,input:object){
    check()
    const result=await nodes.get(id)!.run<Output>({kind:'bargain',input,participants:id==='owner'?parties:[],trial:id==='owner'?method?.trial:undefined},now)
    check()
    return result
  }
  async function contact(partner:string,bid:Bid){
    const p=peers.find(x=>x.id===partner)
    const thread=log.filter(t=>t.partner===partner)
    requireThat(p&&c.slots.includes(bid.slot)&&c.terms.includes(bid.term)&&
      Number.isSafeInteger(bid.amount)&&bid.amount>=0&&(practice||bid.amount<=c.cap)&&
      !thread.some(t=>t.reply.action==='decline'||matches(t.bid,bid)&&t.bid.amount===bid.amount))
    check()
    const text=JSON.stringify(bid)
    const body=permit.ask(partner,text)
    const raw=await exchange(partner,body,async incoming=>{
      check()
      requireThat(incoming===goal+' '+text)
      const received:Bid=JSON.parse(incoming.slice(goal.length+1))
      const response=arm==='single'?undefined:await ask(partner,{goal,preferences:p.preferences,quotes:p.quotes,thread,incoming:received})
      let reply:Reply
      try{reply=response?authorized(p,received,response):standing(p,received)}
      catch(e){invalid='participant';throw e}
      const counter=reply.action==='counter'?JSON.stringify(reply.bid):undefined
      permit.release({id:partner,position:counter?'clarify':reply.action==='accept'?'contribute':'decline',
        passages:counter?[counter]:reply.action==='accept'?['accept']:[]},counter)
      return JSON.stringify(reply)
    },signal,120000)
    check()
    log.push({partner,bid,reply:JSON.parse(raw)})
  }
  try{
    requireThat(!parties.includes('owner'))
    for(const id of ['owner',...arm==='single'?[]:parties]){
      const node=resident(home,id,async job=>{
        check()
        requireThat(job.stage==='bargain'&&job.dialogue===true)
        permit.start()
        const began=Date.now()
        const {raw,input,output}=await request(job,signal)
        permit.finish(input+output)
        ledger.push({actor:id,input,output,ms:Date.now()-began})
        return answer(job,raw)
      },signal)
      nodes.set(id,node)
      const {episodes}=await node.run<{episodes:number}>({kind:'open',profile:{id,model:'gpt-6.3-astra-high',
        personal:false,relationships:id==='owner'&&learn,methods:id==='owner'&&!!method}},now)
      if(!method||id!=='owner')requireThat(episodes===(id==='owner'&&arm==='history'?parties.length:0))
    }
    if(practice){
      const {slot,term,amount}=c.practice!
      for(const partner of parties)await contact(partner,{slot,term,amount})
      await nodes.get('owner')!.run({kind:'remember',project,goal,approved:true,until:now+168*hour,
        events:log.map(({partner,bid,reply})=>({id:partner,description:JSON.stringify({bid,reply})}))},now)
      return {log,ledger,ms:Date.now()-start}
    }
    const directory=c.peers.map(({id,offer,role})=>({id,offer,role}))
    for(;;){
      const available=parties.filter(id=>permit.available(id)&&!log.some(t=>t.partner===id&&t.reply.action==='decline'))
      const o=await ask('owner',{goal,owner:c.owner,cap:c.cap,slots:c.slots,terms:c.terms,directory,log,
        available,remaining:6-log.length,maxPerPartner:3})
      if(o.action==='finish'||o.action==='hold'){
        requireThat(o.artifact.trim()&&o.artifact.length<=4000)
        return {log,ledger,ms:Date.now()-start,decision:o.action,selected:o.action==='finish'?
          o.partner.split(',').map(p=>p.trim()):[],artifact:o.artifact}
      }
      let next:Bid
      try{
        next=parseBid(o)
        requireThat(o.action==='offer'&&available.includes(o.partner)&&c.slots.includes(next.slot)&&
          c.terms.includes(next.term)&&next.amount<=c.cap&&
          !log.some(t=>t.partner===o.partner&&matches(t.bid,next)&&t.bid.amount===next.amount))
      }catch(e){invalid='coordinator';throw e}
      await contact(o.partner,next)
    }
  }catch(e){
    if(!invalid||practice)throw e
    return {log,ledger,ms:Date.now()-start,decision:'invalid',invalid,selected:[],artifact:''}
  }finally{
    permit.cancel()
    await Promise.all([...nodes.values()].map(n=>n.close()))
  }
}

export async function remaining(request:Request){
  return bargain(request,true)
}

export async function bargain(request:Request,untouchedOnly=false){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private negotiation study',root)
  const arms:Arm[]=['single','network','history']
  for(const [index,c] of scenarios().entries()){
    const order:Arm[]=['practice',...arms.slice(index%3),...arms.slice(0,index%3)]
    for(const arm of order){
      // The first flight stopped inside the second history case. Do not
      // repeat that partial negotiation or any previously delivered case.
      if(untouchedOnly&&(index===0||index===1&&arm!=='single'))continue
      const home=join(root,c.id,arm==='practice'?'history':arm)
      const row=await play(c,arm,home,request)
      const code=randomUUID()
      writeFileSync(join(root,code+'.json'),JSON.stringify({id:c.id,arm,...row}),{flag:'wx'})
      if(arm!=='practice')rmSync(home,{recursive:true})
      console.log(index+1,arm,row.log.length,'exchanges',row.ledger.length,'calls',row.ms,'ms')
    }
  }
}

// Separate sensitivity check for the original missing Canal submission. Replay
// only the synthetic practice exchanges, never the incomplete live negotiation.
// Their digest is from the first flight. No runtime path or owner inputs.
export function priorCanal():Turn[]{
  const bid={slot:'noon',term:'shuttle',amount:100}
  const prior:Turn[]=[
    {partner:'ivo',bid,reply:{action:'accept'}},
    {partner:'linn',bid,reply:{action:'accept'}},
    {partner:'sora',bid,reply:{action:'decline'}}
  ]
  requireThat(createHash('sha256').update(JSON.stringify(prior)).digest('hex')===
    '84d8f0442d877175e5dc292a04ddb85430fa989f163bc2d98afe6a1f962007fe')
  return prior
}

export async function supplemental(request:Request){
  process.umask(0o077)
  const c=scenarios().find(w=>w.id==='canal')!
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  const home=join(root,c.id,'history')
  const now=Date.now()-24*hour
  const owner=resident(home,'owner',async()=>{throw Error('No inference while restoring practice')},AbortSignal.timeout(30000))
  try{
    await owner.run({kind:'open',profile:{id:'owner',model:'gpt-6.3-astra-high',
      personal:false,relationships:true,methods:false}},now)
    await owner.run({kind:'remember',project:'canal-practice',goal:c.practice.goal,approved:true,until:now+168*hour,
      events:priorCanal().map(({partner,bid,reply})=>({id:partner,description:JSON.stringify({bid,reply})}))},now)
  }finally{await owner.close()}
  const row=await play(c,'history',home,request)
  writeFileSync(join(root,randomUUID()+'.json'),JSON.stringify({
    id:c.id,arm:'history',supplemental:true,...row
  }),{flag:'wx'})
  rmSync(home,{recursive:true})
  console.log('Private supplemental study',root,row.log.length,'exchanges',row.ledger.length,'calls',row.ms,'ms')
}
