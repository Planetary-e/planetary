export type Interpretation = {
  relation:'sum'|'product'|'difference'|'unknown'
  given:'first'|'second'|'unknown'
  local:number
  supplied:number
}

export function solve({ relation,given,local,supplied }:Interpretation) {
  if (!['sum','product','difference'].includes(relation) || !['first','second'].includes(given) ||
    ![local,supplied].every(n=>Number.isSafeInteger(n) && n>0)) return null
  const other = relation==='sum' ? local-supplied : relation==='product' ? local/supplied :
    given==='first' ? supplied+local : supplied-local
  if (!Number.isSafeInteger(other) || other<=0) return null
  const [first,second] = given==='first' ? [supplied,other] : [other,supplied]
  return { first,second }
}
