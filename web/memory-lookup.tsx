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
  const [labels,identify]=useState(false)
  const [target,pick]=useState('')
  const [dismissed,dismiss]=useState<number>()
  const project=w.id,question=text.trim()
  const records=w.pool.filter(n=>n.project===project)
  const weights=study?.phase==='active'?study.weights:undefined
  const notes=question?lookupNotes(w.pool,question,project,broader,weights):[]
  const query=words(question)
  const labelHint=notes.some(n=>{
    const passage=words(n.text)
    return [...words(n.source)].some(word=>query.has(word)&&!passage.has(word))
  })
  const found=view.finding
  const result=found&&dismissed!==view.now&&found.question===question&&found.broader===broader?found.result:undefined
  function reset(){
    dismiss(view.now)
    pick('')
    identify(false)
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
      {result&&<div role="status" className="ob-tint">
        {'answer' in result?<>
          <small>Unverified excerpt · {w.memoryEngine}</small>
          <small>{found?.labels?'Source labels included for this result.':'Source labels were withheld.'}</small>
          <p><strong>{result.answer}</strong></p>
          <p>Check {result.ids.map(id=>'record '+(notes.findIndex(n=>n.id===id)+1)).join(' and ')} below. A quote may omit a condition or refusal. No permission is granted.</p>
        </>:<p>{result.hold==='missing'?'More information is needed. Check who, what and when.':'I could not verify the excerpt against its citations. Check the records below.'}</p>}
      </div>}
      <ol className="ob-trail">{notes.map(n=><li key={n.id}>
        <small>{n.source}{result&&'ids' in result&&result.ids.includes(n.id)?' · Cited':''}</small>{n.text}
      </li>)}</ol>
      <small>Up to four records. Other evidence may be missing. {weights&&!broader?'Using your approved order.':''}</small>
      {w.canLookup&&<>
        {!labels&&labelHint&&<p>Some words in your question match a label but are missing from its record. Check the labels yourself or include them if appropriate.</p>}
        <label className="ob-scope"><input type="checkbox" checked={labels} onChange={e=>{dismiss(view.now);identify(e.target.checked)}}/>Include the displayed source labels in this call</label>
        <p>One local call to {w.memoryEngine}, up to {w.memoryLimit} generated tokens. The model sees the question and numbered texts above{labels?', including their labels':', without their labels'}. The result is temporary.</p>
        <button className="button button-primary" onClick={()=>{
          send({kind:'lookup',approved:true,question,project,broader,...(labels?{labels:true as const}:{}),
            ids:notes.map(n=>n.id),context:lookupContext(notes,labels)})
          identify(false)
        }}>Check these records</button>
      </>}
    </>}
    {!!text&&<button className={secondary} onClick={()=>{reset();edit('');include(false)}}>Clear lookup</button>}
    {(study||records.length>=2)&&<details className="ob-tint">
      <summary>Improve my memory search</summary>
      <p>The Evolver learns which project records to show first. It cannot change a record or use a model. Only examples you choose count.</p>
      {!study?<>
        <small>Keep scores, private duplicate checks and record links locally for up to seven days. No question text is saved. You can erase this trial at any time.</small>
        <button className={secondary} onClick={()=>send({kind:'startMemoryStudy',project,approved:true})}>Start a private trial</button>
      </>:<>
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
