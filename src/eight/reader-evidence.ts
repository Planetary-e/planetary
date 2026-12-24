// Reviewed, anonymous paired outcomes only. Evidence is not supplied by
// the model, the caller, a backup or an imported blank method.
import {digest} from '../tools/runner.ts'
import type {Frame} from './language.ts'
import {designed} from './designed-reader.ts'
import {qualify,type Decision} from './quality.ts'

type Evidence={scope:string,qualification:Decision[],transfer:Decision[]}
const trials:Evidence[]=[
  {scope:'4ec235bb0a949dcc41e74c27210dd4788d69d9a6877c0b04e1e0669f7d4cf69e',
    qualification:["replace","defer","defer","replace"],transfer:["replace","defer","defer"]},
  {scope:'68d75c12f182da83e9f2198a3c654e9bc8fa1c1077b0dc8ec5b1188a651d9032',
    qualification:["replace","replace","defer","defer"],transfer:["replace","defer","defer"]},
  {scope:'eaaf0fcf9c622df6a91143b5ed345e8c70510be6dc9b532697d29d89e0b3174b',
    qualification:["defer","replace","replace","defer"],transfer:["replace","defer","defer"]}
]

export function tested(frame:Frame){
  const key=digest(['reader-1',designed,frame])
  const trial=trials.find(x=>x.scope===key)
  return !!trial&&qualify(trial.qualification,4)&&qualify(trial.transfer,3)
}
