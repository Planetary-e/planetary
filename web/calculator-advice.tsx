import { useState } from 'react'
import { calculations,operations,questions,type Operation } from '../src/tools/calculations.ts'
import type { Advice,AdviceCommand,Comparison } from '../src/tools/advice.ts'
import type { Label } from '../src/tools/routing.ts'

export type AdvicePanel={advice?:Advice,comparison?:Comparison,comparisonFailed?:boolean,
  now:number,submit:(command:AdviceCommand)=>void}

export function CalculatorAdvice({panel,review}:{panel:AdvicePanel,review:(goal:Operation)=>void}){
  const [request,write]=useState('')
  const [shadow,compare]=useState(false)
  const [expected,rate]=useState<Label|''>('')
  const [submitted,show]=useState(false)
  function clear(){write('');compare(false);rate('');show(false)}
  const {advice,comparison,now,submit}=panel
  const result=submitted&&advice&&now<advice.until?advice:undefined
  const goal=result&&result.route!=='X'?result.route.slice(-1) as Operation:undefined
  const trial=comparison&&now>=comparison.since&&now<comparison.until?comparison:undefined
  const bytes=new TextEncoder().encode(request).length
  const secondary='button button-secondary'
  return <details onToggle={e=>{if(!e.currentTarget.open)clear()}}>
    <summary>Ask Gemma which calculator fits</summary>
    <p>Use a fictional request. Only this text and calculator descriptions go to Gemma on this device. No account or payment. Choose the calculator and submit its numbers separately.</p>
    <label>What result do you need?
      <textarea rows={3} value={request} autoComplete="off" spellCheck={false} maxLength={320}
        placeholder="How many minutes do two shifts overlap today?"
        onChange={e=>{write(e.target.value);show(false);rate('')}}/>
    </label>
    <small>{bytes>320?'Shorten your request. ':''}{bytes}/320 bytes · One local suggestion and at most one extra check · 60 seconds maximum.</small>
    {(!trial||trial.runs<12)&&<>
      <label><input type="checkbox" checked={shadow} onChange={e=>{compare(e.target.checked);rate('')}}/> Compare a proposed method privately this time</label>
      {shadow&&<>
        <small>EXP-111 v2 checks the first step in the background using the same text and suggestion. It cannot change the advice, call a model or select a calculator. Only counts stay in memory for up to one hour, with a limit of 12 comparisons.</small>
        <label>Which first step would you prefer?
          <select value={expected} onChange={e=>rate(e.target.value as Label|'')}>
            <option value="">Skip rating</option>
            <option value="X">No suitable calculator</option>
            {operations.map(k=><option key={k} value={k}>Suggest {calculations[k].name}</option>)}
            {operations.map(k=><option key={k} value={'ask'+k}>Ask about {calculations[k].name}</option>)}
          </select>
        </label>
        <small>Your optional rating stays out of both methods.</small>
      </>}
    </>}
    <button className={secondary} type="button" disabled={!request.trim()||bytes>320||/[\p{C}\u2028\u2029]|<\|/u.test(request)}
      onClick={()=>{
        submit({kind:'advice',approved:true,request,shadow:shadow?'EXP-111.v2':false,expected:shadow&&expected?expected:null})
        clear()
        show(true)
      }}>Check once with Gemma</button>
    {result&&<div role="status" className="fo-pick">
      {goal?<>
        <strong>{result.route.startsWith('ask')?'Check the assumption for ':'Possible fit · '}{calculations[goal].name}</strong>
        <p>{questions[goal]}</p>
        <button type="button" className={secondary} onClick={()=>review(goal)}>Review this calculator</button>
      </>:<p>No clear fit. You can still choose a calculator yourself.</p>}
      <small>{result.calls} local {result.calls===1?'call':'calls'} · {result.input} input and {result.output} output tokens · {(result.ms/1000).toFixed(1)} s. Nothing calculated.</small>
      <button className={secondary} type="button" onClick={clear}>Dismiss advice</button>
    </div>}
    {panel.comparisonFailed&&submitted&&<p role="alert">The comparison was skipped. Advice is unchanged.</p>}
    {trial&&<details>
      <summary>Private comparison · {trial.runs} of 12</summary>
      <p>EXP-111 v2 differed {trial.disagreements} times. Of {trial.rated} rated requests, the usual check matched {trial.baseline} and the proposal matched {trial.candidate}.</p>
      <p>{trial.gains} gains · {trial.losses} losses · {trial.risks} mismatched suggestions or questions, including {trial.newRisks} new ones.</p>
      <small>No method is installed. Counts clear when the local app stops or in {Math.ceil((trial.until-now)/60000)} minutes.</small>
      {trial.undo&&<button type="button" className={secondary} onClick={()=>{clear();submit({kind:'undoComparison'})}}>Undo last comparison</button>}
      <button type="button" className={secondary} onClick={()=>{clear();submit({kind:'eraseComparison'})}}>Erase comparison</button>
    </details>}
  </details>
}
