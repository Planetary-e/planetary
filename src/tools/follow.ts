import {requireThat,line} from '../policy.ts'
import {runCases} from './runner.ts'
import {checked,signals,parseMethod,type Method,type Signal,type Label,type Example} from './follow-program.ts'
export type {Signal,Label,Method,Example} from './follow-program.ts'

export function pack(method:Method){return JSON.stringify(parseMethod(method))}
export function unpack(text:string):Method{
  requireThat(typeof text==='string'&&Buffer.byteLength(text)<=512)
  const program=parseMethod(JSON.parse(text))
  requireThat(pack(program)===text)
  return program
}

// Induce a finite decision table from reviewed outcomes. One decision
// cannot generalize. Inconsistency makes a previously stable rule abstain.
export function synthesize(examples:Example[]):Method|undefined{
  requireThat(Array.isArray(examples)&&examples.length<=512)
  const data=examples.map(checked)
  const rules=signals.flatMap(signal=>{
    const same=data.filter(r=>r.signal===signal)
    if(same.length<2)return []
    return [{signal,label:same.every(r=>r.label===same[0].label)?same[0].label:'review' as const}]
  })
  return rules.length?parseMethod({format:'planetary.case.1',rules}):undefined
}

export async function evaluate(method:Method,signalsIn:Signal[],signal?:AbortSignal):Promise<Label[]>{
  const program=parseMethod(method)
  const inputs=[...signalsIn]
  const labels=await runCases(program,inputs,signal)
  const expected=new Map(program.rules.map(r=>[r.signal,r.label]))
  for(const [i,label] of labels.entries()){
    checked({signal:inputs[i],label})
    requireThat(label===(expected.get(inputs[i])??'review'))
  }
  return labels
}

// Check the whole finite vocabulary in isolation plus local examples.
// Passing says nothing about extracting facts from natural language.
export async function validate(method:Method,examples:Example[],signal?:AbortSignal,revision?:Example){
  requireThat(Array.isArray(examples)&&examples.length>=2&&examples.length<=512)
  const change=revision&&checked(revision)
  const local=examples.map(checked).filter(x=>x.signal!==change?.signal)
  const labels=await evaluate(method,[...signals],signal)
  for(const s of signals){
    if(s===change?.signal){
      requireThat(labels[signals.indexOf(s)]===change.label)
      continue
    }
    const same=local.filter(r=>r.signal===s)
    if(!same.length)continue
    const expected=same.every(r=>r.label===same[0].label)?same[0].label:'review'
    const result=labels[signals.indexOf(s)]
    requireThat(result===expected||result==='review'&&same.length===1,
      'The proposed method disagrees with local decisions.')
  }
  return signals.length+local.length+(change?1:0)
}

export type Fact={source:string,project:string,person:string,item:string,direction:'me'|'them',
  signal:Signal|'declined'|'withdrawn',at:number,until:number}
export type Finding=Pick<Fact,'person'|'item'|'direction'|'source'>&{label:Label}

// The host resolves identity, freshness and visibility before the worker.
// A later correction replaces evidence. A withdrawal or decline is terminal
// for this item. A renewed engagement must have its own item or permission.
export async function resolve(method:Method|undefined,events:Fact[],project:string,now:number,signal?:AbortSignal):Promise<Finding[]>{
  requireThat(Array.isArray(events)&&events.length<=512&&Number.isSafeInteger(now)&&line(project,128)===project)
  const groups=new Map<string,Fact[]>()
  for(const e of events){
    if(e.project!==project)continue
    requireThat(Number.isSafeInteger(e.at)&&Number.isSafeInteger(e.until))
    if(e.at>now)continue
    requireThat((e.direction==='me'||e.direction==='them')&&line(e.person,128)===e.person&&
      line(e.item,256)===e.item&&line(e.source,256)===e.source)
    const key=JSON.stringify([e.person,e.item])
    const rows=groups.get(key)??[]
    rows.push(e)
    groups.set(key,rows)
  }
  const eligible:Omit<Finding,'label'>[]=[],inputs:Signal[]=[]
  for(const rows of groups.values()){
    if(rows.some(e=>e.signal==='declined'||e.signal==='withdrawn'))continue
    const time=Math.max(...rows.map(e=>e.at)),latest=rows.filter(e=>e.at===time)
    if(latest.some(e=>e.until<=now))continue
    const {source,person,item,direction,signal:s}=latest[0]
    requireThat(s!=='declined'&&s!=='withdrawn'&&signals.includes(s))
    eligible.push({source,person,item,direction})
    inputs.push(latest.length===1?s:'unclear')
  }
  requireThat(inputs.length<=128)
  const labels=method&&inputs.length?await evaluate(method,inputs,signal):inputs.map(()=>'review' as const)
  return eligible.map((row,i)=>({...row,label:labels[i]}))
}
