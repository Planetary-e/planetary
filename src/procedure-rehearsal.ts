import type { Example, Topic } from './procedure.ts'

// Complete, explicitly fictional histories for the optional product tour.
// Training and validation sets have separate labels. No preview owner data.
export function rehearsal():Example[]{
  const bank:Topic[]=['permission','people','resources','timing','other']
  return [
    ['32104',0,1,1],['10432',2,0,0],['03241',1,1,0],['42103',3,0,1],
    ['40123',0,1,0],['04312',2,0,1],['12430',1,1,1],['31024',3,0,0],
    ['20314',0,1,0],['13204',2,0,0],['34120',1,1,1],['40321',3,0,1]
  ].map(([seq,block,outside,urgent])=>{
    const topics=String(seq).split('').map(v=>bank[Number(v)])
    return {topics,outside:!!outside,urgent:!!urgent,stale:false,
      answers:topics.map(t=>t===bank[Number(block)]?'no':'yes')}
  })
}
