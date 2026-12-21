import { ConditionCheck } from './condition-check.tsx'
import { Preflight } from './preflight.tsx'
import { ReaderTrial } from './reader-trial.tsx'
import { memoryChoice } from '../src/objective/task-map.ts'
import { otherMatches,projectContext,sharedHeadings,withHeadings } from '../src/objective/memory-context.ts'
import { ContextTrial } from './context-trial.tsx'
import { useState } from 'react'
import type { ObjectiveAction,ObjectiveView } from '../src/objective/contract.ts'
import { words } from '../src/objective/owner.ts'
import { fields,lookupContext,lookupNotes } from '../src/objective/selection.ts'

const secondary='button button-secondary'
type Props={view:ObjectiveView,send:(action:ObjectiveAction)=>void}

export function MemoryLookup({view,send}:Props){
  const w=view.current!,study=w.study
  const [text,edit]=useState('')
  const [broader,include]=useState(false)
  const [labelView,identify]=useState<number>()
  const [checkView,requestCheck]=useState<number>()
  const verify=checkView===view.now
  const labels=labelView===view.now
  const [choice,choose]=useState<{mode:'adaptive'|'all'|'headings',at:number}>()
  const [target,pick]=useState('')
  const [dismissed,dismiss]=useState<number>()
  const project=w.id,question=text.trim()
  const records=w.pool.filter(n=>n.project===project)
  const weights=study?.phase==='active'&&!study.context&&!study.pilot?study.weights:undefined
  const allowed=w.canLookup&&!broader&&(!study||!!study.context||!!study.pilot)
  const active=study?.phase==='active'&&study.context
  const plain=question?lookupNotes(w.pool,question,project,broader,weights):[]
  const canShowTopics=allowed&&plain.some(n=>n.topic&&!n.claim)
  const learned=allowed&&active&&question?projectContext(w.pool,question,project,active.minimum):undefined
  const addsContext=learned?.snapshot.context.some((text,i)=>text!==plain[i]?.text)
  const canShowHeadings=canShowTopics&&plain.some(n=>w.availableHeadings?.[n.id])
  const mode=choice?.at===view.now&&(choice.mode==='all'?canShowTopics:
    choice.mode==='headings'?canShowHeadings:addsContext)?choice.mode:undefined
  const topics=mode==='all'||mode==='headings'?projectContext(w.pool,question,project,'all'):undefined
  const projection=mode==='adaptive'?learned:topics&&mode==='headings'?withHeadings(topics,w.availableHeadings):topics
  const notes=projection?.notes??plain
  const context=projection?.snapshot.context??lookupContext(notes,labels)
  const omitted=question&&!broader?otherMatches(w.pool,question,project,notes):[]
  const query=words(question)
  const labelHint=notes.some(n=>{
    const passage=words(n.text)
    return [...words(n.source)].some(word=>query.has(word)&&!passage.has(word))
  })
  const found=view.finding
  const result=found&&dismissed!==view.now&&found.question===question&&found.broader===broader?found.result:undefined
  const repeated=mode==='headings'||result&&found?.topics==='headings'?sharedHeadings(notes,w.availableHeadings):[]
  function reset(){
    dismiss(view.now)
    requestCheck(undefined)
    pick('')
    choose(undefined)
    identify(undefined)
  }
  return <details className="ob-inset">
    <summary>Look up a fact in memory</summary>
    <p>Search current, confirmed records. Check the original words before relying on an answer.</p>
    <label>What do you want to find?<input maxLength={240} value={text} autoComplete="off" spellCheck={false}
      placeholder="Who declined the livestream?" onChange={e=>{reset();edit(e.target.value)}}/></label>
    <label className="ob-scope"><input type="checkbox" checked={broader}
      onChange={e=>{reset();include(e.target.checked)}}/>Include my general notes in this search</label>
    {question&&!notes.length&&<p>No current matches in this scope. Try words from a record or change the scope.</p>}
    {notes.length>0&&<>
      {!!repeated.length&&<div className="ob-tint" role="status">
        <strong>Different passages share a heading</strong>
        <p>Compare these records before relying on one answer. A heading alone cannot resolve a disagreement.</p>
        <ul className="ob-trail">{repeated.map(n=><li key={n.id}>
          <small>{w.availableHeadings?.[n.id]}</small>{n.text}
        </li>)}</ul>
      </div>}
      {result&&<div role="status" className="ob-tint">
        {'answer' in result?<>
          <small>Unverified excerpt · {found?.quick?'Gemma quick':w.memoryEngine}</small>
          {result.checked&&<p>Two separate readings by the same model matched. Both can still be wrong.</p>}
          <small>{found?.labels?'Source labels included for this result.':'Source labels were withheld.'}</small>
          <p><strong>{result.answer}</strong></p>
          {found?.topics&&<small>{found.topics==='headings'?'Topics and headings':'Topics'} were enabled for this lookup only.</small>}
          {result.ids.map(id=>{
            const cited=w.pool.find(n=>n.id===id)
            return cited&&<p key={id}>Cited · {cited.source} · {found?.topics==='headings'&&w.availableHeadings?.[id]&&<>{w.availableHeadings[id]} · </>}{cited.text}</p>
          })}
          <p>A quote may omit a condition or refusal. No permission is granted.</p>
        </>:<p>{result.hold==='unconfirmed'?'The second reading did not confirm the same words and citations. Compare the records below.':result.hold==='missing'?'More information is needed. Check who, what and when.':'I could not verify the excerpt against its citations. Check the records below.'}</p>}
      </div>}
      {(canShowTopics||addsContext)&&<label>Topics for this lookup
        <select value={mode??''} onChange={e=>{
          reset()
          const value=e.target.value
          if(value==='all'||value==='adaptive'||value==='headings')choose({mode:value,at:view.now})
        }}>
          <option value="">Keep topics private</option>
          {canShowTopics&&<option value="all">Include all displayed note topics</option>}
          {canShowHeadings&&<option value="headings">Include displayed topics and saved headings</option>}
          {addsContext&&<option value="adaptive">Use learned topics for this question</option>}
        </select>
      </label>}
      {mode==='headings'&&<small>Check each heading below. It can contain private details or refer to the wrong version. Only a passage can be quoted as the answer.</small>}
      <ol className="ob-trail">{notes.map((n,i)=><li key={n.id}>
        <small>{n.source}{result&&'ids' in result&&result.ids.includes(n.id)?' · Cited':''}</small>{mode?context[i]:n.text}
      </li>)}</ol>
      <small>Up to four records. Other evidence may be missing. {weights&&!broader?'Using your approved order.':''}</small>
      {w.canLookup&&<>
        {!labels&&!mode&&labelHint&&<p>Some words in your question match a label but are missing from its record. Check the labels yourself or include them if appropriate.</p>}
        {!mode&&<label className="ob-scope"><input type="checkbox" checked={labels} onChange={e=>{dismiss(view.now);requestCheck(undefined);identify(e.target.checked?view.now:undefined)}}/>Include the displayed source labels in this lookup</label>}
        <label className="ob-scope"><input type="checkbox" checked={verify} onChange={e=>{
          dismiss(view.now)
          requestCheck(e.target.checked?view.now:undefined)
        }}/>Check the answer a second time before showing it</label>
        {verify&&<small>Experimental. The same model sees the same records and selected details twice, without seeing its first answer. A wording difference can hide a correct answer.</small>}
        <Preflight view={view} preview={{kind:'read',question,records:context}}
          variant={verify||labels||!!mode||notes.length!==3||notes.some(n=>!!n.claim)} matched={!!result}/>
        <p>{verify?'Up to two local calls to':'One local call to'} {w.memoryEngine}, up to {w.memoryLimit} generated tokens{verify?' per call':''}. The model sees the question and numbered texts above{labels?', including their labels':', without their labels'}. The result is temporary.</p>
        <button className="button button-primary" onClick={()=>{
          send({kind:'lookup',approved:true,...(verify?{verify:true as const}:{}),question,project,broader,...(labels?{labels:true as const}:{}),
            ...(mode?{topics:mode}:{}),...(mode==='adaptive'?{version:study!.version}:{}),
            ids:notes.map(n=>n.id),context})
          requestCheck(undefined)
          choose(undefined)
          identify(undefined)
        }}>Check these records</button>
        {!labels&&!mode&&!verify&&!broader&&<ConditionCheck key={question} view={view} send={send} role="read"
          ids={notes.map(n=>n.id)} evidence={context}/>}
      </>}
    </>}
    {omitted.length>0&&<details className="ob-tint" key={JSON.stringify([view.now,question,mode])}>
      <summary>Review other project matches ({omitted.length})</summary>
      <small>These records share words with your question. They stay outside the lookup above. You can read them here or refine your question.</small>
      <ul className="ob-trail">{omitted.map(n=><li key={n.id}>
        <small>{!n.claim&&n.topic?n.topic+' · ':''}{n.source}</small>{n.text}
      </li>)}</ul>
    </details>}
    {!!text&&<button className={secondary} onClick={()=>{reset();edit('');include(false)}}>Clear lookup</button>}
    {(study||records.length>=2)&&<details className="ob-tint">
      <summary>Improve my memory search</summary>
      <p>The Evolver can test the order of records, extra context or a lighter reader. One trial per project. Your original notes stay unchanged.</p>
      {w.nextMemoryCheck&&<p><strong>What to check next</strong> {w.nextMemoryCheck}</p>}
      {!study?<>
        <small>Keep scores, private duplicate checks and record links locally for up to seven days. No question text is saved. You can erase this trial at any time.</small>
        <button className={secondary} onClick={()=>send({kind:'startMemoryStudy',project,approved:true})}>Start a private trial</button>
        {w.canLookup&&memoryChoice(view.resources)==='thinking'&&records.filter(n=>!n.claim&&n.category==='fact'&&n.state==='confirmed').length>=3&&<>
          <p>Compare Gemma quick with thinking on local project facts. Quick gave unsupported answers in five of six fictional cases with missing or conflicting facts. Check every answer.</p>
          <button className={secondary} onClick={()=>{reset();send({kind:'startReaderTrial',project,approved:true})}}>Start a reader trial</button>
        </>}
        {w.canLookup&&records.some(n=>n.topic&&!n.claim)&&<>
          <p>Test topic hints separately. Teach with two examples, then approve each two-call comparison. A change of memory engine ends this trial.</p>
          <button className={secondary} onClick={()=>{reset();send({kind:'startContextStudy',project,approved:true})}}>Start a topic trial</button>
        </>}
      </>:study.pilot?<ReaderTrial key={JSON.stringify([view.now,question,study.version,study.pilot.stats.checks])}
        current={w} question={question} notes={notes} plain={!labels&&!broader&&!mode&&!verify} send={send}/>:
        study.context?<ContextTrial key={JSON.stringify([view.now,question,broader])} current={w} question={question} broader={broader} send={send}/>:<>
        <small>Trial {study.version.slice(0,8)} · expires {new Date(study.until).toLocaleString()}</small>
        <p>Examples {study.trained}/2 · Later improvements {study.wins} in {study.checks} checks · Checks after approval {study.monitored}</p>
        {study.trained>0&&<p>Extra points per matching word · {fields.map((f,i)=>f+' +'+study.weights[i]).join(' · ')}</p>}
        {study.phase==='withdrawn'?<p>Restored the original order because the new order missed your choice.</p>:
          study.phase==='ready'?<>
            <p>The new order put your choice first on two new questions where the original order missed it.</p>
            <button className={secondary} onClick={()=>send({kind:'approveMemory',project,version:study.version,approved:true})}>Use this order for this project</button>
          </>:<>
            <p>{study.phase==='active'?'The new order is active. A missed choice restores the original order.':
              study.phase==='testing'?'Test on different questions and different records. Two improvements and no misses are required.':
              'Give two different examples where the first record is wrong. Pick a record that matches words in your question.'}</p>
            {broader?<p>Turn off general notes to teach from this project.</p>:!!question&&(study.phase!=='learning'||!!notes.length)&&<>
              <label>Which record belongs first?<select value={target} onChange={e=>pick(e.target.value)}>
                <option value="">Choose a project record</option>
                {records.map(n=><option key={n.id} value={n.id}>{n.source} · {n.text}</option>)}
              </select></label>
              <button className={secondary} disabled={!target||study.phase==='learning'&&target===notes[0]?.id}
                onClick={()=>{send({kind:'teachMemory',project,question,target,version:study.version,approved:true});reset()}}>Use this example</button>
            </>}
          </>}
        <button className={secondary} onClick={()=>send({kind:'forgetMemoryStudy',project,version:study.version})}>Restore original order and erase trial</button>
      </>}
    </details>}
  </details>
}
