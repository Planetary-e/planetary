import {line,requireThat} from '../policy.ts'
import type {Evidence} from '../seven.ts'

export type Limits={calls?:number,tokens?:number,ms:number,messages:number,contacts:number,concurrency:1,euros:0}
export type Consent={id:string,project:string,objective:string,until:number,approved:true,accept:true,
  localInference:boolean,chatGPTResearch?:true,answers?:string[],actions:('request'|'followup'|'clarify'|'contribute'|'decline')[],passages:string[],rounds:number}
export function allowance(project:string,objective:string,terms:Consent[],limits:Limits,clock=Date.now,destination:'local'|'chatgpt-research'='local'){
  const issued=clock(),grants=new Map(terms.map(g=>[g.id,structuredClone(g)]))
  const used={calls:0,tokens:0,messages:0,contacts:0,active:0,euros:0}
  const revoked=new Set<string>(),sent=new Map<string,string[]>(),pending=new Set<string>()
  const bounds={...limits}
  let paused=false,closed=false,last=issued
  requireThat(grants.size===terms.length&&limits.concurrency===1&&limits.euros===0)
  for(const n of Object.values(bounds))requireThat(Number.isSafeInteger(n)&&n>=0)
  function check(){
    const now=clock()
    if(now<last||now>=issued+bounds.ms)closed=true
    last=now
    requireThat(!paused&&!closed,'Work paused, expired or cancelled.')
  }
  function live(id:string){
    check()
    const g=grants.get(id)
    requireThat(g&&g.project===project&&g.objective===objective&&g.approved===true&&g.accept===true&&
      (destination==='local'?g.localInference===true:destination==='chatgpt-research'&&g.chatGPTResearch===true)&&
      !revoked.has(id)&&last<g.until,'Conversation needs permission.')
    return g
  }
  function available(id:string){
    const g=live(id),n=sent.get(id)?.length??0
    return n<g.rounds&&g.actions.includes(n?'followup':'request')&&
      (n>0||used.contacts<bounds.contacts)&&used.messages+2<=bounds.messages
  }
  function ask(id:string,question:string,additions:string[]=[]){
    requireThat(available(id)&&!pending.size)
    const prior=sent.get(id)??[]
    const g=live(id)
    requireThat(!additions.length||prior.length&&additions.every(p=>g.answers?.includes(p)))
    const draft=[line(question,500),...additions].join(' ')
    const body=line(objective+' '+draft,1800)
    const key=draft.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    requireThat(key&&!prior.includes(key),'Question repeated.')
    if(!prior.length)used.contacts++
    sent.set(id,[...prior,key])
    pending.add(id)
    used.messages++
    return body
  }
  function release(r:Evidence,publicQuestion?:string){
    const g=live(r.id)
    requireThat(pending.has(r.id)&&g.actions.some(a=>a===r.position)&&used.messages<bounds.messages)
    requireThat(r.position==='contribute'?r.passages.length&&r.passages.every(p=>g.passages.includes(p)):
      r.position==='clarify'?r.passages.length===1&&r.passages[0]===line(publicQuestion,500):
      r.position==='decline'&&!r.passages.length)
    pending.delete(r.id)
    used.messages++
  }
  return {check,available,ask,release,used,verify(id:string){live(id)},
    start(){
      check()
      requireThat(!used.active&&used.calls<(bounds.calls??Infinity)&&used.tokens<(bounds.tokens??Infinity),'Inference allocation reached.')
      used.active=1;used.calls++
    },
    finish(tokens:number){
      requireThat(used.active===1&&Number.isSafeInteger(tokens)&&tokens>=0)
      used.active=0;used.tokens+=tokens
      check()
      requireThat(used.tokens<=(bounds.tokens??Infinity),'Measured token allocation exceeded.')
    },
    pause(){paused=true},resume(){paused=false;check()},cancel(){closed=true},
    revoke(id:string){revoked.add(id);pending.delete(id)},
    extend(extra:Partial<Pick<Limits,'calls'|'messages'|'tokens'|'contacts'|'ms'>>,approved:true){
      check()
      requireThat(approved===true&&Object.entries(extra).every(([k,n])=>['calls','tokens','messages','contacts','ms'].includes(k)
        &&Number.isSafeInteger(n)&&n>=(bounds[k as keyof Limits]??Infinity)))
      Object.assign(bounds,extra)
    }}
}
