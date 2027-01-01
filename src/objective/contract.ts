import type { OutcomeDecision,RoleNote,Observation } from './relationships.ts'
import type { CheckConditions,Judgments } from './conditions.ts'
import type { Snapshot } from './memory-context.ts'
import type { Attribution,Claim,Excerpt,SaveClaim } from './claim.ts'
import type { MemoryStudyView } from './memory-evolver.ts'
import type { Finding } from './memory-reader.ts'
import type { Assignment } from './engines.ts'
import type { Need } from './dependency.ts'
import type { ProcedureCommand,ProcedureView } from './procedure.ts'
import type { reviewDependency } from './dependency-model.ts'
import type { Check,LearnCommand,LearningView } from './learning.ts'
import type { Draft } from './reasoning.ts'

export const countQuestion='How many households are interested in a battery lamp quote? Only an anonymous total, no names or orders.'
export const reminders:Record<Check,string>={
  source:'Check the source and date',fallback:'Prepare a fallback',limits:'Verify time and cost',
  consent:'Review what may be shared',review:'Compare with the success criterion'
}
export type Category='fact'|'preference'|'observation'|'opinion'
export type RecordAction={kind:'record',heading?:string,text:string,source:string,topic:string,category:Category,
  validDays?:1|7|30,days:1|7|30|365,replace:string,approved:true,attached?:true}
export type Note={claim?:Attribution,validUntil?:number,at?:number,topic?:string,category?:Category,project?:string,id:string,text:string,source:string,state:'confirmed'|'unverified'|'disputed'|'outdated',until:number}
export type Contact={id:string,name:string,skill:string,channel:'Test email'|'Local peer',message:string}
export type Reply={reviewGranted?:true,canReview?:true,observed?:Observation,id:string,name:string,status:'declined'|'committed'|'withdrawn',contribution:string,until:number}
export type LetterAction={kind:'letter',approved:true,question:string,recipient:'Mira'}
export type MailReview={status:'declined'|'withdrawn'|'reply',text:string}
export type Reflection={earlier?:{question:string,text:string}[],at:number,until:number,engine:string,question:string,text:string,check:string,held:boolean}
export const resumeOrder=['conflict','hold','missing','commitment','source','criterion','assess','tasks'] as const
export type ResumeReason=typeof resumeOrder[number]
export type ProjectDocument={id:string,name:string,text:string}
export const draftBytes=3200
export type LocalDraft={text:string,sources:string[],at:number,until:number}
export type ObjectiveView={
  roleNotes:RoleNote[]
  otherProjects:{id:string,reason:ResumeReason}[],
  conditionCheck?:{action:CheckConditions,result?:Judgments},
  headings?:Record<string,string>,
  memoryStudies?:{project:string,study:MemoryStudyView}[],
  finding?:{quick?:true,question:string,broader:boolean,labels:boolean,topics?:'all'|'adaptive'|'headings',result:Finding},
  proposal?:{input:Excerpt,claim?:Omit<Claim,'status'>},
  review?:{result:import('./review.ts').Inspection,action:Extract<ObjectiveAction,{kind:'fit'|'inspect'}>},
  resources:Assignment,spent:{calls:number,input:number,output:number,ms:number},
  procedure?:ProcedureView,now:number,relationships:{id:string,name:string,until:number}[],expires?:number,goals:{id:string,goal:string,closed:boolean,steps?:{text:string,done:boolean}[]}[],notes:Note[],learning?:LearningView,
  current?:{
    documents?:ProjectDocument[],planTurn?:number,thread?:import('../eight/mac-roles.ts').ProjectTurn[],localDraft?:LocalDraft,reason:ResumeReason,
    approach:string,offers:Record<string,{role:string,why:string}>,
    availableHeadings?:Record<string,string>,pool:Note[],projectContext:string[],answer?:Reflection,canAsk:boolean,catchUp:ReturnType<typeof import('./continuity.ts').catchUp>,canAskGuest:boolean,
    memoryEngine:string,memoryLimit:number,canLookup:boolean,nextMemoryCheck?:string,study?:MemoryStudyView,
    draftEngine:string,draftLimit:number,previousEngine?:string,
    dependency:{engine:string,previousEngine?:string,enabled:boolean,limit:number,need:Need,why:string,owner?:Need,assessment?:Awaited<ReturnType<typeof reviewDependency>>,canReview:boolean},
    example?:boolean,suggestedTask?:string,procedureEligible:boolean,grounding?:{warnings:string[],sources:string[],blocked:boolean},canReason:boolean,canFinish:boolean,canChange:boolean,learningEligible:boolean,id:string,goal:string,criterion:string,confirmed:boolean,plan:Draft,tasks:{text:string,done:boolean}[],
    calculations:string[],next:string[],checks:Check[],suggested:Check[],evidence:Note[],context:string[],contacts:Contact[],replies:Reply[],
    report:string,verdict:string,closed?:{success:boolean,outcome:string},usage?:{calls:number,input:number,output:number,ms:number}}
}
export type ObjectiveAction=
  | {kind:'keepLocalDraft',project:string,text:string,approved:true}
  | {kind:'forgetLocalDraft',project:string}
  | OutcomeDecision
  | CheckConditions
  | {kind:'saveDocument',project:string,name:string,text:string}
  | {kind:'forgetDocument',project:string,id:string}
  | {kind:'pinPlan',project:string,at:number|null}
  | {kind:'clearThread',project:string}
  | {kind:'new',goal:string,criterion:string}
  | {kind:'open',id:string}
  | {kind:'confirm',criterion:string}
  | {kind:'reason'|'example',approved:true,context:string[]}
  | {kind:'task',at:number,done:boolean}
  | {kind:'editStep',project:string,message:string,expected:string}
  | {kind:'addTask',text:string}
  | {kind:'removeTask',project:string,text:string}
  | {kind:'order',checks:Check[]}
  | {kind:'invite',review?:true,id:string,message:string,approved:true}
  | {kind:'remember',id:string,approved:true}
  | {kind:'forgetContact',id:string}
  | {kind:'withdraw',id:string}
  | {kind:'finish',success:boolean,outcome:string}
  | {kind:'resources',selection:Assignment}
  | {kind:'lookup',verify?:true,topics?:'all'|'adaptive'|'headings',version?:string,labels?:true,project:string,question:string,broader:boolean,ids:string[],context:string[],approved:true}
  | {kind:'startReaderTrial',project:string,approved:true}
  | {kind:'compareReader',project:string,question:string,version:string,preview:Snapshot,support:string[],answer:string,approved:true}
  | {kind:'useReader',project:string,question:string,version:string,preview:Snapshot,approved:true}
  | {kind:'stopReader',project:string,version:string}
  | {kind:'startContextStudy',project:string,approved:true}
  | {kind:'teachContext',project:string,version:string,question:string,target:string,approved:true}
  | {kind:'checkContext',project:string,version:string,question:string,target:string,answer:string,plain:Snapshot,candidate:Snapshot,approved:true}
  | {kind:'reportContextMiss',project:string,version:string}
  | {kind:'startMemoryStudy',project:string,approved:true}
  | {kind:'teachMemory',project:string,version:string,question:string,target:string,approved:true}
  | {kind:'approveMemory',project:string,version:string,approved:true}
  | {kind:'forgetMemoryStudy',project:string,version:string}
  | SaveClaim
  | {kind:'proposeClaim',project:string,input:Excerpt,approved:true}
  | RecordAction
  | LetterAction
  | {kind:'ask',previous?:string,focused?:true,question:string,approved:true,context:string[],projectOnly?:true}
  | {kind:'inspect',approved:true,question?:string,deliverable:string,ids:string[],context:string[]}
  | {kind:'fit',approved:true,id:string,role:string,skill:string}
  | {kind:'forgetAnswer'}
  | {kind:'addNote',text:string}
  | {kind:'forgetNote',id:string}
  | {kind:'forgetHeading',id:string}
  | {kind:'start',approved:true,delivery?:true}
  | {kind:'need',need:Need|'reset'}
  | {kind:'reviewNeed',goal:string,criterion:string,approved:true}
  | {kind:'startProcedure',approved:true}
  | {kind:'procedure',action:ProcedureCommand}
  | {kind:'forgetProcedure'}
  | {kind:'useTask',text:string,version:number}
  | {kind:'learn',action:LearnCommand}
  | {kind:'forgetLearning'|'erase'|'discardDraft'}
