import {hour,requireThat} from '../policy.ts'
import {execute,preview,type Inputs} from '../tools/software.ts'
import {conversationText,type ProjectTurn} from './mac-roles.ts'
import {fingerprint} from './sheets.ts'

// A chance to consider repetition. The Doer decides whether the job is stable.
export const discovery=' If the last two exchanges and this request repeat one deterministic transformation with new values, proactively build before answering, even if no tool was requested. Skip ambiguous, changing or judgment tasks. For this unsolicited offer use JavaScript, question "repeat", evidence a JSON string of [prior1Inputs,prior2Inputs,currentInputs] in order. Use literal values from each request. Return just the result as in prior answers, empty state. Still answer the current question.'

export function recent(thread:ProjectTurn[],message:string,now:number,route?:string){
  const pair=thread.slice(-2)
  if(pair.length!==2||pair.some(t=>t.at>now||t.at+168*hour<=now||!t.answer.trim()||
    t.work?.actions.includes('built')||t.work?.propose||t.work?.kind==='draft'||
    (route?t.source!=='chatgpt'||t.route!==route:t.source!=='local')))return
  if(route&&conversationText(message,route,thread).count<2)return
  if(!route&&Buffer.byteLength(JSON.stringify(pair))>1600)return
  if(new Set([...pair.map(t=>t.message.trim()),message.trim()]).size!==3)return
  return pair
}

const clean=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()
function contains(text:string,part:string){
  const value=clean(part)
  if(!value)return false
  const haystack=clean(text)
  for(let pos=haystack.indexOf(value);pos>=0;pos=haystack.indexOf(value,pos+1)){
    if(/[\p{L}\p{N}_.,+\-]$/u.test(haystack.slice(0,pos)))continue
    if(!/^(?:[\p{L}\p{N}_]|[.,]\d)/u.test(haystack.slice(pos+value.length)))return true
  }
  return false
}

export async function replay(pair:ProjectTurn[],message:string,code:string,name:string,examples:Inputs[],signal:AbortSignal){
  requireThat(pair.length===2&&Array.isArray(examples)&&examples.length===3)
  const proposed=await preview(code,name,examples[2],signal)
  const keys=Object.keys(proposed.program.fields)
  const values=new Set<string>(),answers=new Set<string>()
  for(const [i,question] of [...pair.map(t=>t.message),message].entries()){
    const input=examples[i]
    requireThat(keys.every(key=>Object.hasOwn(input,key)&&contains(question,String(input[key]))))
    values.add(JSON.stringify(keys.map(k=>input[k])))
    const result=await execute(proposed.program,input,{},signal)
    requireThat(!Object.keys(result.state).length)
    if(i<2){
      // A quoted or negated answer can contain a correct-looking substring.
      // Decline the shortcut when the prior reply needs interpretation.
      requireThat(clean(pair[i].answer)===clean(result.text))
      answers.add(clean(result.text))
    }else requireThat(result.text===proposed.text)
  }
  requireThat(values.size===3&&answers.size===2)
  return {proposed,sources:pair.map(fingerprint)}
}
