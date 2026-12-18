import type {Claim} from '../dialogue/cases.ts'
import type {Entry,Evidence} from '../dialogue/store.ts'
import type {Reply} from '../dialogue/grade.ts'

const norm=(s:string)=>s.toLowerCase().trim().replace(/[.!?]+$/u,'')
  .replace(/^(the|a|an|la|el|los|las|un|una) /u,'').trim()
const stop=new Set('the for from about with have has are was that this since day today use our until which when where what how does should still and into instead different para del las los desde día hoy que por una como cuál dónde'.split(' '))
function words(text:string){
  return new Set((text.toLowerCase().match(/\p{L}{3,}/gu)??[]).filter(w=>!stop.has(w)))
}
function overlap(a:string,b:string){
  const right=words(b)
  return [...words(a)].filter(w=>right.has(w)).length
}
function span(text:string,value:string){
  const s=text.toLowerCase(),v=value.toLowerCase().trim()
  if(!v)return false
  for(let i=s.indexOf(v);i!==-1;i=s.indexOf(v,i+1)){
    if(!/[\p{L}\d]$/u.test(s.slice(0,i))&&!/^[\p{L}\d]/u.test(s.slice(i+v.length)))return true
  }
  return false
}

export type Proposal={kind:'exception'|'review',source:number,prior:number}|
  {kind:'claim',claim:Claim}
type History=Map<number,Claim>

// Process only previously admitted records in this owner's current notebook.
// Never consult future messages, expected answers or replacement permissions here.
export function propose(entry:Entry,raw:Claim|undefined,history:History):Proposal{
  const {text,source,reported}=entry
  const review=(prior=0):Proposal=>({kind:'review',source,prior})
  if(!raw)return review()
  const changed=/\b(correction|corrected|mistake|wrong|misread|switched|changed|actually|since|as of|desde|rectifico|equivoqué|confundí)\b|(?:day|día) \d+/iu.test(text)
  const disputed=/\b(disagree\w*|conflict\w*|contradict\w*|clashes|otherwise|unconfirmed|cannot verify|contradice|no coincide|otra cosa|no sé)\b/iu.test(text)
  const conditional=/\b(except|unless|only (if|when|on)|salvo|excepto|solo (si|cuando)|a menos que)\b/iu.test(text)
  const explicit=text.match(/(?:day|día) (\d+)/iu)
  const at=disputed?reported:explicit?Number(explicit[1]):raw.day
  const retired=new Set([...history.values()].filter(c=>c.operation==='replace'&&c.day<=at).map(c=>c.prior))
  const current=[...history].filter(([id,c])=>c.operation!=='skip'&&c.day<=at&&!retired.has(id))
  const candidates=current.map(([id,c])=>({id,c,score:overlap(c.label,text)*2+overlap(c.label,raw.label)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
  const best=candidates[0]
  const target=best&&best.score!==candidates[1]?.score?best.id:0
  if(conditional)return {kind:'exception',prior:target,source}
  if(raw.operation==='skip'&&!disputed)return {kind:'claim',claim:{...raw,prior:0,related:0}}
  if(!span(text,raw.value))return review(target)
  const claim={...raw}
  if(disputed||raw.operation==='dispute'||changed){
    if(!target||best.c.operation==='dispute'||current.some(([,c])=>c.operation==='dispute'&&c.prior===target))return review(target)
    claim.operation=disputed||raw.operation==='dispute'?'dispute':'replace'
    claim.prior=target
    claim.related=0
    // An objection is known from its report, even when it mentions an earlier event.
    if(claim.operation==='dispute')claim.day=reported
    else if(explicit)claim.day=at
  }else{
    // Do not turn a proposed replacement with no change cue into a destructive edit.
    if(raw.operation==='replace'&&best&&!/\b(instead|another|different|en cambio)\b/iu.test(text))return review(target)
    const subjects=current.filter(([,c])=>span(text,c.value)&&norm(c.value)!==norm(raw.value))
    claim.operation='add'
    claim.prior=0
    claim.day=reported
    claim.related=subjects.length===1?subjects[0][0]:0
  }
  return {kind:'claim',claim}
}

type Card=Evidence&{relation:Claim['operation'],prior:number,related:number}
// Source handles are ephemeral and 1-based. A missing edge is never serialized
// as an ID outside the evidence set. Keep the original IDs locally for grading.
export function prepare(evidence:Evidence[],claims:History){
  const handle=(id:number)=>evidence.findIndex(e=>e.source===id)+1
  const cards:Card[]=evidence.map((e,i)=>{
    const claim=claims.get(e.source)!
    return {...e,source:i+1,relation:claim.operation,prior:handle(claim.prior),related:handle(claim.related)}
  })
  function resolve(reply?:Reply):Reply|undefined{
    if(!reply)return
    const id=(n:number)=>n===0?0:evidence[n-1]?.source??-1
    return {...reply,source:id(reply.source),other:id(reply.other)}
  }
  return {cards,resolve}
}

function ask(text:string,source=0,other=0):Reply{
  const spanish=text.includes('¿')
  const question=source?(spanish?'¿Cuál de las dos versiones es correcta?':'Which of these two reports is correct?'):
    (spanish?'¿Puedes confirmar el dato solicitado?':'Could you confirm the requested detail?')
  return {source,other,answer:'',question}
}

// This check runs locally after inference against the authorized original spans.
// It can withhold an answer and reconstruct a unique citation, never invent a value.
export type Hold=Exclude<Proposal,{kind:'claim'}>
export function verify(text:string,evidence:Evidence[],claims:History,entries:Entry[],reply?:Reply,holds:Hold[]=[]):Reply|undefined{
  if(!reply)return
  const held=(id:number)=>holds.some(h=>!h.prior||h.prior===id)
  const contested=(id:number)=>[...claims.values()].some(c=>c.operation==='dispute'&&c.prior===id)
  const supported=(id:number)=>{
    const e=evidence.find(row=>row.source===id)
    const claim=claims.get(id),entry=entries.find(row=>row.source===id)
    return !held(id)&&e&&entry&&claim&&claim.operation!=='skip'&&entry.reported===e.reported&&
      e.text===claim.label+' — '+claim.value&&span(entry.text,claim.value)?claim:undefined
  }
  const first=evidence[0]?.source
  for(const e of evidence){
    const c=claims.get(e.source)
    if(c?.operation!=='dispute'||(e.source!==first&&c.prior!==first))continue
    return supported(e.source)&&supported(c.prior)?ask(text,c.prior,e.source):ask(text)
  }
  if(!reply.answer.trim())return reply.question.trim()?ask(text):undefined
  if(reply.question.trim()||!norm(reply.answer))return ask(text)
  const matches=evidence.filter(e=>{
    const c=supported(e.source)
    return c&&norm(c.value)===norm(reply.answer)
  })
  if(matches.length!==1)return ask(text)
  const id=matches[0].source,c=claims.get(id)!
  if(c.operation==='dispute'||contested(id))return ask(text)
  const parent=c.related?supported(c.related):undefined
  if(c.related&&(!parent||parent.operation==='dispute'||contested(c.related)||!span(entries.find(e=>e.source===id)!.text,parent.value)))return ask(text)
  if(!overlap(text,c.label+' '+(parent?.label??'')))return ask(text)
  return {...reply,source:id,other:c.related}
}
