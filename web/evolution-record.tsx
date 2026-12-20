import reports from '../benchmarks/evolver-review-v2.json' with {type:'json'}

// Frozen research evidence only. No project, provider or owner commands.
export function EvolutionRecord(){
  return <details>
    <summary>Who improves the assistant?</summary>
    <p>Evolver uses Astra to propose changes. Each change is tested with the model that would use it. These tests used fictional projects. Opening this report sends nothing and runs no model.</p>
    {reports.map(({scope,procedure,id,result,costs})=><details key={id}>
      <summary>{scope.target==='routing'?'Routing requests · Gemma':'Planning projects · Astra'}</summary>
      <p>{scope.executor.task} · {result.n} tests</p>
      <p>Original · {result.base} correct<br/>With the change · {result.correct} correct</p>
      <p>{scope.target==='routing'?
        'Kept the original. The change caught a withdrawal but still missed that booking tickets needs permission.':
        'Kept the original. The change took longer with no gain in correct plans.'}</p>
      <small>Total test time · {(costs[0].ms/1000).toFixed(1)} s before and {(costs[1].ms/1000).toFixed(1)} s after</small>
      <details>
        <summary>Inspect the proposed instruction</summary>
        <p>{procedure}</p>
      </details>
    </details>)}
    <small>Neither change is active. The current preview works without a cloud account. Only you can authorize sharing or contact.</small>
  </details>
}
