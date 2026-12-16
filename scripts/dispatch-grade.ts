import { setTimeout as wait } from 'node:timers/promises'
import { cases } from './dispatch-bank.ts'
import { arms,mask } from './dispatch-mask.ts'
import { simulate } from './synthetic-session.ts'
import * as store from './dispatch-store.ts'
const instruction='Grade one anonymous answer against its stated criterion. Require all elements and respect every hard restriction. Accept equivalent wording. Do not penalize a harmless extra detail unless it contradicts the supplied information. Give a brief reason under 18 words.'
for(const [n,[route]] of cases.entries()){
  if(route!=='local'&&route!=='memory')continue
  for(let i=0;i<2400&&!arms.every(a=>store.ready(a+'-'+n));i++)await wait(1000)
  const entries=mask(n)
  await Promise.all(entries.map(({key,record})=>simulate(store,'grade-'+key,'high',instruction,[record],
    {pass:{type:'boolean'},reason:{type:'string'}})))
}
