import { meets } from './limits.ts'

export type Rule='need'|'avoid'|'min'|'max'
export type Finding='unknown'|'conflict'|'fits'

// Only compare facts the participant entered. Never infer absence from a
// missing observation, or take an alternative's name as evidence.
export function compareNeed(rule:Rule,observed:string,bound=''):Finding {
  if(rule==='need'||rule==='avoid'){
    if(observed!=='present'&&observed!=='absent')return 'unknown'
    return (rule==='need')===(observed==='present')?'fits':'conflict'
  }
  const whole=/^(?:0|[1-9][0-9]{0,6})$/
  if((rule!=='min'&&rule!=='max')||!whole.test(observed)||!whole.test(bound))return 'unknown'
  return meets(Number(observed),rule==='min'?'>=':'<=',Number(bound))?'fits':'conflict'
}
