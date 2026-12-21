import type { ObjectiveView } from './contract.ts'

type Project=NonNullable<ObjectiveView['current']>

// Reuse the workspace's current evidence and disclosure filters. A quick
// owner note or a confirmed project fact can be selected once. A quoted
// statement, contact outcome or other person's reply is never eligible.
export function draftSources(work:Pick<Project,'id'|'evidence'|'context'>){
  return work.evidence.filter(n=>!n.claim&&n.state==='confirmed'&&work.context.includes(n.text)&&
    ((!n.project&&!n.category&&n.source==='Owner note')||(n.project===work.id&&n.category==='fact')))
    .map(({id,text,source})=>({id,text,source}))
}
