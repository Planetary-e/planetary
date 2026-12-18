import {requireThat} from './policy.ts'

// Only for a replacement on the same search. Never authorizes contact.
export function recommendRetry(score:number,first:number,contacts:number,minutesLeft:number){
  return score>=.8||(contacts===1&&score>=first&&minutesLeft>30)
}

// Contributor-local, opt-in. No timestamps, topics, routes or requester IDs.
export type Attention={day:number,limit:number,used:number}
const utcDay=(now:number)=>Math.floor(now/86_400_000)
export function attentionToday(previous:Attention|undefined,now:number):Attention{
  const day=utcDay(now)
  if(!previous)return {day,limit:0,used:0}
  // A backward clock adjustment cannot replenish an existing allowance.
  return previous.day<day?{day,limit:previous.limit,used:0}:previous
}
export function configureAttention(previous:Attention|undefined,limit:number,now:number){
  requireThat(Number.isInteger(limit)&&limit>=0&&limit<=3)
  if(!limit)return undefined
  return {...attentionToday(previous,now),limit}
}
export function availableToday(state:Attention|undefined,now:number){
  const {limit,used}=attentionToday(state,now)
  return !limit||used<limit
}
export function countInvitation(previous:Attention|undefined,now:number){
  requireThat(availableToday(previous,now),'Your invitation limit has been reached.')
  if(!previous)return undefined
  const state=attentionToday(previous,now)
  return {...state,used:state.used+1}
}
