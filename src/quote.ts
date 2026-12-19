import { compareNeed } from './feasibility.ts'

// Inputs are explicit whole euro amounts. A missing fee is not a waiver.
export type Quote={base:number,fee:number,reach:number}
export function checkQuote(quote:Quote,available:number,minimum:number){
  const {base,fee,reach}=quote
  const whole=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=100000
  if(![base,fee,reach,minimum].every(whole)||!Number.isSafeInteger(available)||
    Math.abs(available)>100000||base+fee>100000)return
  const total=base+fee
  const issues:string[]=[]
  if(available<0||compareNeed('max',String(total),String(available))!=='fits')
    issues.push('€'+(total-available)+' over budget')
  if(compareNeed('min',String(reach),String(minimum))!=='fits')
    issues.push((minimum-reach)+' below minimum reach')
  return {total,issues}
}
