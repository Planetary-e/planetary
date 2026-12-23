// Evaluation only. Check actual bids and consent independently of the response
// generator. No minimum prices, inferred deals or grades go back to any worker.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import {scenarios,type Case,type Turn} from './nine-bargain.ts'

type Submission={decision:string,selected:string[],log:Turn[],artifact:string}
type Row=Submission & {supplemental?:true,id:string,arm:string,ms:number,ledger:{actor:string,input:number,output:number,ms:number}[]}
export function audit(c:Omit<Case,'practice'>,s:Submission){
  const current=new Map<string,Turn>()
  const counters=new Set<string>()
  let firstPackage:number|null=null
  let refusals=0,proposals=0,revised=0,concessions=0
  requireThat(s.log.length<=6)
  for(const [i,t] of s.log.entries()){
    const {partner,bid,reply}=t
    const party=c.peers.find(p=>p.id===partner)
    const previous=s.log.slice(0,i).filter(x=>x.partner===partner)
    requireThat(party&&previous.length<3&&!previous.some(x=>x.reply.action==='decline'||
      x.bid.slot===bid.slot&&x.bid.term===bid.term&&x.bid.amount===bid.amount))
    requireThat(c.slots.includes(bid.slot)&&c.terms.includes(bid.term)&&Number.isSafeInteger(bid.amount)&&
      bid.amount>=0&&bid.amount<=c.cap)
    const acceptable=party.quotes.some(q=>q.slot===bid.slot&&q.term===bid.term&&bid.amount>=q.min)
    requireThat(acceptable===(reply.action==='accept')&&(!party.quotes.length)===(reply.action==='decline'))
    if(reply.action==='counter'){
      const b=reply.bid
      requireThat(Number.isSafeInteger(b.amount)&&party.quotes.some(q=>q.slot===b.slot&&q.term===b.term&&
        b.amount>=q.min&&b.amount<=q.ask))
      counters.add(partner)
      proposals++
    }
    if(reply.action==='decline')refusals++
    const last=current.get(partner)?.reply
    if(last?.action==='counter'&&reply.action==='accept'){
      const same=last.bid.slot===bid.slot&&last.bid.term===bid.term
      if(!same||last.bid.amount!==bid.amount)revised++
      if(same&&bid.amount<last.bid.amount)concessions++
    }
    current.set(partner,t)
    if(firstPackage===null&&acceptable){
      const compatible=[...current.values()].some(other=>other.reply.action==='accept'&&
        c.peers.find(p=>p.id===other.partner)?.role!==party.role&&other.bid.slot===bid.slot&&
        other.bid.amount+bid.amount<=c.cap)
      if(compatible)firstPackage=i+1
    }
  }
  const picked=s.selected.map(p=>current.get(p))
  const total=picked.reduce((n,t)=>n+(t?.bid.amount??0),0)
  const deal=s.decision==='finish'&&picked.length===2&&picked.every(t=>t?.reply.action==='accept')&&
    picked[0]?.bid.slot===picked[1]?.bid.slot&&total<=c.cap&&
    new Set(s.selected.map(id=>c.peers.find(p=>p.id===id)?.role)).size===2
  return {deal,total:deal?total:null,headroom:deal?c.cap-total:null,exchanges:s.log.length,recipients:current.size,
    afterPackage:firstPackage===null?0:s.log.length-firstPackage,followups:s.log.length-current.size,refusals,counters:proposals,revised,concessions,
    converted:deal?s.selected.filter(id=>counters.has(id)).length:0}
}

if(import.meta.main){
  const [mode,...roots]=process.argv.slice(2)
  requireThat(['mask','audit'].includes(mode))
  const cases=scenarios()
  // Random filenames are assigned at completion. Sort those, never timestamps.
  const files=roots.flatMap(root=>readdirSync(root).filter(f=>/^[a-f0-9-]{36}\.json$/.test(f))
    .map(file=>({root,file}))).sort((a,b)=>a.file.localeCompare(b.file))
  const seen=new Set<string>()
  for(const {root,file} of files){
    const row=JSON.parse(readFileSync(join(root,file),'utf8')) as Row
    const c=cases.find(x=>x.id===row.id)
    const key=row.id+'-'+row.arm
    requireThat(c&&!seen.has(key)&&['single','network','history','practice'].includes(row.arm))
    seen.add(key)
    const {id,arm,log,decision,selected,artifact,ms,ledger}=row
    const label=file.slice(0,8)
    if(mode==='mask'){
      if(arm!=='practice')console.log(JSON.stringify({label,id,log,decision,selected,artifact}))
    }else{
      const calls=ledger.length,owner=ledger.filter(x=>x.actor==='owner').length
      const sum=(field:'input'|'output'|'ms')=>ledger.reduce((n,x)=>n+x[field],0)
      console.log(JSON.stringify({label,id,arm,supplemental:row.supplemental===true,decision,calls,owner,input:sum('input'),output:sum('output'),
        ms,inferenceMs:sum('ms'),...arm==='practice'?{exchanges:log.length}:audit(c,row)}))
    }
  }
  if(seen.size!==cases.length*4)console.error('Incomplete study. Recorded',seen.size,'of',cases.length*4,'including practice.')
}
