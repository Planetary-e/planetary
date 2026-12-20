import type { Check,LearnCommand,LearningView } from './learning.ts'
import type { Draft } from './reasoning.ts'

export const countQuestion='How many households are interested in a battery lamp quote? Only an anonymous total, no names or orders.'
export const reminders:Record<Check,string>={
  source:'Check the source and date',fallback:'Prepare a fallback',limits:'Verify time and cost',
  consent:'Review what may be shared',review:'Compare with the success criterion'
}
export type Note={id:string,text:string,source:string,state:'confirmed'|'unverified'|'disputed'|'outdated',until:number}
export type Contact={id:string,name:string,skill:string,channel:'Test email'|'Local peer',message:string}
export type Reply={id:string,name:string,status:'declined'|'committed'|'withdrawn',contribution:string,until:number}
export type ObjectiveView={
  now:number,relationships:{id:string,name:string,until:number}[],expires?:number,goals:{id:string,goal:string,closed:boolean}[],notes:Note[],learning?:LearningView,
  current?:{grounding?:{warnings:string[],sources:string[],blocked:boolean},canReason:boolean,canFinish:boolean,canChange:boolean,learningEligible:boolean,id:string,goal:string,criterion:string,confirmed:boolean,plan:Draft,tasks:{text:string,done:boolean}[],
    calculations:string[],next:string[],checks:Check[],suggested:Check[],evidence:Note[],context:string[],contacts:Contact[],replies:Reply[],
    report:string,verdict:string,closed?:{success:boolean,outcome:string},usage?:{calls:number,input:number,output:number,ms:number}}
}
export type ObjectiveAction=
  | {kind:'new',goal:string,criterion:string}
  | {kind:'open',id:string}
  | {kind:'confirm',criterion:string}
  | {kind:'reason',approved:true,context:string[]}
  | {kind:'task',at:number,done:boolean}
  | {kind:'addTask',text:string}
  | {kind:'order',checks:Check[]}
  | {kind:'invite',id:string,message:string,approved:true}
  | {kind:'remember',id:string,approved:true}
  | {kind:'forgetContact',id:string}
  | {kind:'withdraw',id:string}
  | {kind:'finish',success:boolean,outcome:string}
  | {kind:'addNote',text:string}
  | {kind:'forgetNote',id:string}
  | {kind:'start',approved:true}
  | {kind:'learn',action:LearnCommand}
  | {kind:'forgetLearning'|'erase'|'discardDraft'}
