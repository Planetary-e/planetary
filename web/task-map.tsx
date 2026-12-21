import type { Assignment } from '../src/objective/engines.ts'
import { profiles,taskMap,screeningFor,type TaskId } from '../src/objective/task-map.ts'

const levels=['Control','Simple tasks','Personal understanding','Reasoning','Review','Improvement']

const studyNames:Record<string,string>={
  'gpt-6-luna':'Luna 6','gpt-6.1-terra':'Terra 6.1','gpt-6.2-sol':'Sol 6.2','gpt-6.3-astra':'Astra 6.3',
  gemma:'Gemma 4 E4B','9b':'Qwen3.5 9B'
}
function Comparison({id}:{id:TaskId}){
  const scores=screeningFor(id)
  if(!scores)return null
  return <details>
    <summary>Compare models on new examples</summary>
    <p>{id==='plan'?'Two AI reviewers independently checked finished drafts against supplied facts. Both had to agree. Follow-up conversations were not tested.':
      'Each answer had to meet the exact requirements for this question.'} A perfect result on so few examples still needs another test.</p>
    <small>EXP-132 · Fictional tasks. We count citation mismatches as serious even when the evidence is ambiguous. Missing responses earn no credit. This comparison cannot change your settings.</small>
    {[false,true].map(remote=><section key={String(remote)}>
      <p><strong>{remote?'OpenAI research sessions':'Local CPU tests'}</strong></p>
      <ul className="ob-trail">{scores.filter(row=>row.model.startsWith('gpt-')===remote).map(row=>
        <li key={row.model+row.effort}>
          <strong>{studyNames[row.model]}</strong> · {remote?row.effort:row.effort==='off'?'quick':'256 thinking tokens'}
          <small>{row.passed} of {row.total} passed{row.critical>0&&<> · Serious mistakes {row.critical}</>}{row.missing>0&&<> · Missing {row.missing}</>}</small>
        </li>)}</ul>
    </section>)}
  </details>
}

export function TaskMap({selection}:{selection:Assignment}){
  const rows=taskMap(selection)
  return <details className="ob-inset">
    <summary>What can my settings handle?</summary>
    <p>These are your saved choices. Each score counts successful examples in a fictional test. Different tasks need different skills. No setting has a proven minimum for independent use.</p>
    <p>Gemma 256 and 768 allow extra thinking tokens. External models appear only as research comparisons. Opening this guide sends nothing and makes no model calls.</p>
    {levels.map((title,level)=><details key={title} className="ob-tint">
      <summary>{title}</summary>
      {rows.filter(t=>t.level===level).map(({job,id,requirement,route,selected,score,evidence,cleanGemma})=>
        <section key={id}>
          <p><strong>{job}</strong></p>
          <p>{requirement}</p>
          <small>{route==='owner'?'Your decision':route==='rules'?'Local rules':route==='research'?'Research only':
            selected==='rules'?'Manual review':selected&&profiles[selected]+(score===undefined?' · No matched score':' · '+score+'/'+evidence!.total)}</small>
          {evidence&&<details>
            <summary>Compare results · EXP-{evidence.experiment}</summary>
            {evidence.danger&&<p>The second count tracks the specific serious mistakes described above. A low count can still hide other errors.</p>}
            <ul className="ob-trail">{Object.entries(evidence.scores).map(([name,n])=>
              <li key={name}>{profiles[name as keyof typeof profiles]} · {n}/{evidence.total}
                {evidence.danger&&<> · Serious mistakes {evidence.danger[name as keyof typeof evidence.danger]}</>}
              </li>)}</ul>
            {cleanGemma?<p>Lowest tested Gemma setting with no misses here · {profiles[cleanGemma]}. Check on more examples before relying on it.</p>:
              <p>No tested Gemma setting passed every example here.</p>}
            {evidence.scores.astra===undefined&&<p>There is no matched Astra result for this test.</p>}
          </details>}
          <Comparison id={id}/>
        </section>)}
    </details>)}
  </details>
}
