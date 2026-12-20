import type { PersonalCommand,PersonalResult,StudyView } from '../src/tools/personal-advice.ts'
import { useState } from 'react'
import { calculations,operations,questions,type Operation } from '../src/tools/calculations.ts'
import type { Advice,AdviceCommand,Comparison } from '../src/tools/advice.ts'
import type { Label } from '../src/tools/routing.ts'

export type AdvicePanel={advice?:Advice,comparison?:Comparison,comparisonFailed?:boolean,
  personal?:StudyView,personalResult?:PersonalResult,now:number,submit:(command:AdviceCommand|PersonalCommand)=>void}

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
  const study=panel.personal&&panel.personal.since<=now&&now<panel.personal.until?panel.personal:undefined
  const rating=result&&study&&panel.personalResult
  const bytes=new TextEncoder().encode(request).length
  const secondary='button button-secondary'
  return <details onToggle={e=>{if(!e.currentTarget.open)clear()}}>
    <summary>Ask Gemma which calculator fits</summary>
    <p>Use a fictional request. Only this text and calculator descriptions go to Gemma on this device. No account or payment. Choose the calculator and submit its numbers separately.</p>
    <Learning study={study} submit={submit}/>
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
        <small>This one-time rating compares the usual check with EXP-111 before any personal rule applies. It never trains a rule.</small>
      </>}
    </>}
    <button className={secondary} type="button" disabled={!request.trim()||bytes>320||/[\p{C}\u2028\u2029]|<\|/u.test(request)}
      onClick={()=>{
        submit({kind:'advice',approved:true,request,shadow:shadow?'EXP-111.v2':false,expected:shadow&&expected?expected:null})
        clear()
        show(true)
      }}>Check once with Gemma</button>
    {result&&<div role="status" className="fo-pick">
      {rating?.changed&&<p>Your rule {study?.candidate?.number} applied to {calculations[rating.goal].name}.</p>}
      {goal?<>
        <strong>{result.route.startsWith('ask')?'Check the assumption for ':'Possible fit · '}{calculations[goal].name}</strong>
        <p>{questions[goal]}</p>
        <button type="button" className={secondary} onClick={()=>review(goal)}>{rating?.changed?'Check this condition in the guide':'Review this calculator'}</button>
        {rating?.changed&&<button type="button" className={secondary} onClick={clear}>Skip this suggestion</button>}
      </>:<p>{rating?.changed?'Suggestion withheld as requested.':'No clear fit.'} You can still choose a calculator yourself.</p>}
      <small>{result.calls} local {result.calls===1?'call':'calls'} · {result.input} input and {result.output} output tokens · {(result.ms/1000).toFixed(1)} s. Nothing calculated.</small>
      {study&&!study.stopped&&!rating&&<small>Only direct suggestions can be rated. Questions and declines stay unchanged.</small>}
      {rating&&study&&<div>
        {rating.duplicate||study.count>=24?<small>{rating.duplicate?'Similar wording already counted.':'Rating limit reached.'}</small>:<p>What would you prefer for this request?</p>}
        {(['suggest','ask','skip'] as const).map(preferred=>{
          const limited=rating.duplicate||study.count>=24
          if(limited&&(!rating.changed||preferred===study.candidate?.then))return null
          return <button key={preferred} type="button" className={secondary}
            onClick={()=>{clear();submit({kind:'rateAdvice',preferred,receipt:rating.receipt})}}>
            {preferred==='suggest'?'Suggest this directly':preferred==='ask'?'Ask me first':'Don’t suggest this'}
          </button>
        })}
        {rating.changed&&<small>Choosing a different response withdraws this rule immediately.</small>}
      </div>}
      <button className={secondary} type="button" onClick={clear}>Dismiss advice</button>
    </div>}
    {panel.comparisonFailed&&submitted&&<p role="alert">The one-time comparison was skipped.</p>}
    {trial&&<details>
      <summary>Private comparison · {trial.runs} of 12</summary>
      <p>EXP-111 v2 differed {trial.disagreements} times. Of {trial.rated} rated requests, the usual check matched {trial.baseline} and the proposal matched {trial.candidate}.</p>
      <p>{trial.gains} gains · {trial.losses} losses · {trial.risks} mismatched suggestions or questions, including {trial.newRisks} new ones.</p>
      <small>This comparison cannot install a method. Counts clear when the local app stops or in {Math.ceil((trial.until-now)/60000)} minutes.</small>
      {trial.undo&&<button type="button" className={secondary} onClick={()=>{clear();submit({kind:'undoComparison'})}}>Undo last comparison</button>}
      <button type="button" className={secondary} onClick={()=>{clear();submit({kind:'eraseComparison'})}}>Erase comparison</button>
    </details>}
  </details>
}

const conditions={
  missing:'none of the recognized confirmation phrases appear',
  uncertain:'the wording signals uncertainty',
  excluded:'the wording contains an exception',
  disagree:'the local finder does not confirm this calculator',
  question:'the second method would ask a question',
  hold:'the second method would hold back'
}
function Learning({study,submit}:{study?:StudyView,submit:AdvicePanel['submit']}){
  const c=study?.candidate
  const secondary='button button-secondary'
  if(!study)return <details>
    <summary>Learn from my feedback</summary>
    <p>Rate direct suggestions to teach Planetary when to ask first or stay quiet. Each check looks for patterns locally. Only rated examples count. You approve any change.</p>
    <small>For 24 hours this device keeps up to 24 ratings, calculator names, signals, private fingerprints to recognize repeats and rule progress encrypted. No request text or numbers saved. Separate from the one-time comparison below.</small>
    <button className={secondary} type="button" onClick={()=>submit({kind:'startPersonalAdvice',approved:true})}>Start private learning for 24 hours</button>
  </details>
  return <section className="fo-pick" aria-label="Private learning">
    <strong>Private learning · {study.count} of 24 ratings</strong>
    <p>Clears {new Date(study.until).toLocaleString()} on this device.</p>
    {study.lastFailure&&<p role="status">Rule {study.lastFailure.number} {study.lastFailure.active?'rolled back':'discarded before use'} after conflicting feedback.</p>}
    {study.stopped?<p>Learning stopped. Usual advice restored.</p>:<>
      {!c&&<p>{study.count>=24||study.generation>=8?'This round is complete. Erase it to start again.':'Rate direct suggestions below. Two similar corrections on different requests can create a rule.'}</p>}
      {c&&<>
        <strong>Rule {c.number} · {calculations[c.goal].name}</strong>
        <p>When {c.when.map(x=>conditions[x]).join(' and ')}, {c.then==='ask'?'ask first':'withhold the suggestion'}.</p>
        {c.phrases&&<details><summary>Which phrases count?</summary>
          <p>{c.phrases.join(', ')}.</p>
          <small>Wording can mislead. A phrase may appear even when the condition is false.</small>
        </details>}
        {c.then==='ask'&&<p>“{questions[c.goal]}”</p>}
        <p>Based on {c.corrected} corrections. On {c.later.n} later ratings for this calculator, {c.later.gains} improved and {c.later.preserved} correct suggestions stayed correct.</p>
        {c.active?<p>{c.used<8?'In use':'Use limit reached. Usual advice restored.'} · {c.used} of 8 changes used.</p>:
          c.ready?<button className={secondary} type="button" onClick={()=>submit({kind:'approveAdvice',approved:true,number:c.number})}>Use rule {c.number} for up to 8 changes</button>:
          <p>{study.count>=24?'Insufficient evidence. Usual advice stays in place.':'Testing privately. Usual advice stays in place until you approve. Need two improvements and one correct suggestion preserved on later requests.'}</p>}
      </>}
      {!!study.count&&<button className={secondary} type="button" onClick={()=>submit({kind:'removeAdviceRating'})}>Undo last rating and reset rule</button>}
      <button className={secondary} type="button" onClick={()=>submit({kind:'stopPersonalAdvice'})}>Stop learning and restore usual advice</button>
    </>}
    <button className={secondary} type="button" onClick={()=>submit({kind:'forgetPersonalAdvice'})}>Erase feedback and rules</button>
  </section>
}
