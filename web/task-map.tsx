import type { Assignment } from '../src/objective/engines.ts'
import { profiles,taskMap } from '../src/objective/task-map.ts'

const levels=['Control','Simple tasks','Personal understanding','Reasoning','Review','Improvement']

export function TaskMap({selection}:{selection:Assignment}){
  const rows=taskMap(selection)
  return <details className="ob-inset">
    <summary>What can my settings handle?</summary>
    <p>These are your saved choices. Each score counts successful examples in a fictional test. Different tasks need different skills. No setting has a proven minimum for independent use.</p>
    <p>Gemma 256 and 768 allow extra thinking tokens. Astra high is a research comparison only. Opening this guide sends nothing and makes no model calls.</p>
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
        </section>)}
    </details>)}
  </details>
}
