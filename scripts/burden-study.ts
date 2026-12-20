import type { Example } from '../src/procedure.ts'
import type { Arm } from '../src/prospective.ts'
import { bank } from './procedure-study.ts'
import { fresh, runList, stream } from './prospective-study.ts'
import { requireThat } from '../src/policy.ts'

// A known no at position k guarantees that ordinary order would stop by k.
function extraAnswers(row:Example){
  const failed=row.answers.indexOf('no')
  if(failed<0)return 0
  return Math.max(0,row.answers.filter(a=>a!=='unseen').length-(failed+1))
}
function score(){
  return {assigned:0,qualified:0,stoppedForWork:0,answers:0,early:0,earlyLater:0,
    ownersMore:0,ownersLess:0,worstExtra:0,extraTotal:0}
}
function cohort(seeds:number[],mode:'stable'|'random'|'mixed'){
  const v7=score(),limited=score(),light=score()
  let ordinaryAnswers=0,ordinaryEarly=0
  for(const seed of seeds)for(const [i,g] of bank(seed).entries()){
    const key=seed*100+i
    let state=key+32041
    const draw=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
    const {before,after}=stream(g,key+812)
    const lists=before.concat(after)
    if(mode!=='stable')for(const x of lists){
      if(mode==='random'||draw()<0.3){
        x.answers.fill('yes')
        x.answers[Math.floor(draw()*5)]='no'
      }
      if(mode==='mixed'){
        if(draw()<0.2)x.answers.fill('yes')
        if(draw()<0.2)x.answers[Math.floor(draw()*5)]='no'
      }
    }
    const base=lists.reduce((a,x)=>a+(x.answers.includes('no')?x.answers.indexOf('no')+1:5),0)
    ordinaryAnswers+=base
    ordinaryEarly+=lists.filter(x=>x.answers.slice(0,2).includes('no')).length
    for(const result of [v7,limited,light]){
      let p=fresh(key+91721),answers=0,extra=0
      if(result===light){
        const training:Arm[]=['original','original','original','original','original','original','ends','reverse']
        let seed=key+91721
        for(let j=7;j>0;j--){
          const k=Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*(j+1))
          ;[training[j],training[k]]=[training[k],training[j]]
        }
        p.evolution!.trial!.schedule.splice(0,8,...training)
      }
      for(const [j,x] of lists.entries()){
        const next=runList(p,x,j)
        answers+=next.answers
        result.early+=+next.early
        if(j>=24)result.earlyLater+=+next.early
        const prior=p.evolution!.history.length
        p=next.p
        // Discarded pilot policy. Use only its own observed answer history.
        if(result===limited&&p.evolution!.history.length>prior){
          extra+=extraAnswers(p.evolution!.history.at(-1)!)
          if(extra>=2&&!p.evolution!.stopped){
            p.evolution!.stopped=true
            result.stoppedForWork++
          }
        }
        if(j===23&&!p.evolution!.stopped){
          requireThat(p.evolution!.generations[0].status==='active')
          result.qualified++
        }
      }
      const e=p.evolution!
      result.assigned+=e.history.length
      result.answers+=answers
      result.ownersMore+=+(answers>base)
      result.ownersLess+=+(answers<base)
      result.extraTotal+=Math.max(0,answers-base)
      result.worstExtra=Math.max(result.worstExtra,answers-base)
    }
  }
  return {seeds,mode,owners:48*seeds.length,ordinaryAnswers,ordinaryEarly,v7,limited,light}
}
export function burdenStudy(){
  return {baseline:cohort([10307,10317,10327,10337],'stable'),
    fresh:cohort([10401,10402,10403,10404],'stable'),
    confirmation:cohort([10421,10423,10425,10427],'stable'),
    random:cohort([10405,10406],'random'),mixed:cohort([10407,10408],'mixed')}
}
if(import.meta.main)console.log(JSON.stringify(burdenStudy(),null,2))
