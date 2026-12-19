import { analysisMs, contextTokens, maxDrafts, thinkingTokens, type Reasoning } from '../src/effort.ts'
import type { Progress } from '../src/deliberation.ts'

export function EffortControls({value,change,busy,action,text}:{
  value:Reasoning, change:(next:Reasoning)=>void, busy:boolean, action:string, text?:string
}) {
  return <div className="lesson">
    <label>Thinking effort
      <select value={value.effort} disabled={busy}
        onChange={event=>change({...value,effort:event.target.value as Reasoning['effort']})}>
        <option value="off">Off · fastest</option>
        <option value="medium">Medium · {thinkingTokens.medium} tokens</option>
        <option value="high">High · {thinkingTokens.high} tokens</option>
      </select>
    </label>
    <label className="attest"><input type="checkbox" checked={value.loop} disabled={busy}
      onChange={event=>change({...value,loop:event.target.checked})}/>Review and revise locally</label>
    <p className="small">For <strong>{action}</strong>{value.loop ?
      `, Gemma checks up to ${maxDrafts} drafts against the same inputs and pauses if it needs your help.` :
      ', Gemma makes one draft.'} Each call has a {contextTokens.toLocaleString('en-US')}-token context including instructions and output. Allow up to {analysisMs(value,text)/1000} seconds. You can stop at any time.</p>
  </div>
}

export function LoopResult({progress,question}:{progress:Progress,question?:string}) {
  return <div role="status"><strong>Local review · {progress.drafts} {progress.drafts===1?'draft':'drafts'}</strong>
    <p>{{accepted:'Gemma found no further changes. Check the result yourself.',
      ask:'Paused for your input.',repeated:'Paused because Gemma repeated a proposal.',
      limit:'No draft passed review within the limit.'}[progress.stop]}</p>
    {question && <blockquote>{question}</blockquote>}
  </div>
}
