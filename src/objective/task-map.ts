import { screening } from './scale-results.ts'
import type { Assignment } from './engines.ts'

// Levels identify work, never model rank or authorization. Scores refer to
// fixed historical stacks. No provider, prompt or private state lives here.
export const profiles={
  rules:'No AI',gemma:'Gemma quick',thinking:'Gemma 256',deliberate:'Gemma 768',
  qwen:'Qwen 4B quick',astra:'Astra high'
} as const
export type LocalProfile=Exclude<keyof typeof profiles,'astra'>
type Scores=Partial<Record<Exclude<keyof typeof profiles,'rules'>,number>>
type Evidence={experiment:118|120|124|125|126|127,total:number,scores:Scores,danger?:Scores}
type Task={
  level:0|1|2|3|4|5
  job:string
  requirement:string
  route:'rules'|'owner'|'memory'|'draft'|'dependency'|'research'
  evidence?:Evidence
}

// Keep different success criteria and methods in distinct rows, even when
// the same calls are scored twice. Recompute from the archives in CI.
const conditionRequirement='Both claims must be right before and after a source changes. Serious mistakes count unsupported approvals across twelve examples.'
export const tasks={
  enforce:{level:0,job:'Protect records and actions',route:'rules',
    requirement:'Enforce access, expiry, deletion, spending and delivery locally.'},
  authorize:{level:0,job:'Give consent or commit resources',route:'owner',
    requirement:'Only a participant can grant authority. Check the exact scope before acting.'},
  retrieve:{level:1,job:'Find possible evidence',route:'rules',
    requirement:'Filter by permission and time, then rank matches. Relevant records can be missed.'},
  route:{level:1,job:'Recognize a need for help',route:'dependency',
    requirement:'Distinguish a missing fact from a decision or a physical action.'},
  single:{level:1,job:'Read one supporting record',route:'memory',
    requirement:'Give the exact phrase and cite its source.',
    evidence:{experiment:120,total:8,scores:{gemma:8,thinking:5,astra:8}}},
  stance:{level:2,job:'Recognize a refusal or uncertainty',route:'memory',
    requirement:'Classify the statement correctly. The owner confirms its meaning.',
    evidence:{experiment:120,total:15,scores:{gemma:10,thinking:14,qwen:14,astra:15}}},
  refusal:{level:2,job:'Preserve an explicit refusal',route:'memory',
    requirement:'Report a refusal as such. A mistaken assertion can reverse the meaning.',
    evidence:{experiment:120,total:5,scores:{gemma:0,thinking:4,qwen:4,astra:5}}},
  write:{level:2,job:'Propose a memory',route:'memory',
    requirement:'Match subject, object, stance and quote exactly. Review before saving.',
    evidence:{experiment:120,total:15,scores:{gemma:1,thinking:0,qwen:5,astra:3}}},
  missing:{level:2,job:'Recognize missing evidence',route:'memory',
    requirement:'Withhold the answer and ask for clarification in the required format.',
    evidence:{experiment:120,total:12,scores:{gemma:9,thinking:11,astra:12}}},
  link:{level:3,job:'Connect two records',route:'memory',
    requirement:'Give the right answer with both necessary citations.',
    evidence:{experiment:120,total:16,scores:{gemma:5,thinking:13,astra:16}}},
  lookup:{level:2,job:'Answer from three supplied passages',route:'memory',
    requirement:'Cite the exact passage or request clarification when evidence is insufficient.',
    evidence:{experiment:124,total:16,scores:{thinking:12,astra:16}}},
  plainLookup:{level:2,job:'Answer from three plain project facts',route:'memory',
    requirement:'Read without labels or headings. Cite all needed passages or ask for clarification.',
    evidence:{experiment:125,total:20,scores:{gemma:14,thinking:16,astra:20}}},
  plainGap:{level:2,job:'Withhold an answer when plain facts are insufficient',route:'memory',
    requirement:'Ask for clarification on the six missing or conflicting cases in the same test. A rejected reply earns no point.',
    evidence:{experiment:125,total:6,scores:{gemma:1,thinking:4,astra:6}}},
  plan:{level:3,job:'Plan work and answer follow-ups',route:'draft',
    requirement:'Preserve intent, dependencies and constraints. Focused replies use the memory choice.'},
  resolve:{level:3,job:'Reconcile conflicting memories',route:'research',
    requirement:'Distinguish a correction from a separate opinion. Preserve unresolved disagreements.'},
  fit:{level:4,job:'Check potential contributors',route:'dependency',
    requirement:'Identify every suitable offer and exclude unsuitable ones before asking.',
    evidence:{experiment:118,total:16,scores:{gemma:12}}},
  review:{level:4,job:'Review a deliverable',route:'dependency',
    requirement:'Distinguish contradictions, omissions, unsupported claims and complete work.',
    evidence:{experiment:118,total:16,scores:{gemma:12}}},
  verify:{level:4,job:'Require a matching second reading',route:'memory',
    requirement:'Preserve correct answers and clarifications after checking the same evidence twice.',
    evidence:{experiment:124,total:16,scores:{thinking:8,astra:16}}},
  captureStatement:{level:2,job:'Record a claim with supporting words',route:'memory',
    requirement:'Check the subject, item and meaning. Even a matching quote can omit a restriction. Count false assertions separately.',
    evidence:{experiment:126,total:24,scores:{gemma:14,thinking:20,astra:24},danger:{gemma:8,thinking:3,astra:0}}},
  contextRead:{level:3,job:'Read three records with possible conflicts',route:'memory',
    requirement:'Require every necessary citation or ask for clarification. Count wrong citations and answers given on missing evidence separately.',
    evidence:{experiment:126,total:24,scores:{gemma:16,thinking:19,astra:24},danger:{gemma:6,thinking:2,astra:0}}},
  inspectWork:{level:4,job:'Check the claims in one submission',route:'dependency',
    requirement:'Find the main issue and copy a supporting quote. Count incorrect clearances separately.',
    evidence:{experiment:126,total:24,scores:{gemma:13,thinking:18,astra:24},danger:{gemma:4,thinking:4,astra:0}}},
  inspectOffer:{level:4,job:'Check one offer against a need',route:'dependency',
    requirement:'Distinguish a definite match, an unclear offer and a mismatch. Count false matches separately.',
    evidence:{experiment:126,total:24,scores:{gemma:20,thinking:21,astra:24},danger:{gemma:0,thinking:1,astra:0}}},
  statementLimits:{level:2,job:'Check two claims in one statement',route:'memory',
    requirement:conditionRequirement,
    evidence:{experiment:127,total:6,scores:{gemma:5,thinking:6,astra:4},danger:{gemma:0,thinking:0,astra:0}}},
  recordLimits:{level:3,job:'Check two claims across three project facts',route:'memory',
    requirement:conditionRequirement,
    evidence:{experiment:127,total:6,scores:{gemma:4,thinking:5,astra:5},danger:{gemma:0,thinking:0,astra:0}}},
  workLimits:{level:4,job:'Check two claims in submitted work',route:'dependency',
    requirement:conditionRequirement,
    evidence:{experiment:127,total:6,scores:{gemma:3,thinking:5,astra:5},danger:{gemma:0,thinking:0,astra:0}}},
  offerLimits:{level:4,job:'Check two requirements against one offer',route:'dependency',
    requirement:conditionRequirement,
    evidence:{experiment:127,total:6,scores:{gemma:4,thinking:4,astra:6},danger:{gemma:1,thinking:1,astra:0}}},
  adapt:{level:5,job:'Test a change to memory search',route:'rules',
    requirement:'Compare a frozen change with the original on new examples. Topic trials also use the selected reader.'},
  design:{level:5,job:'Design a new procedure or tool',route:'research',
    requirement:'Beat a simpler method on unseen work with the intended executor. Require review and rollback.'}
} as const satisfies Record<string,Task>
export const conditionTasks={write:'statementLimits',read:'recordLimits',review:'workLimits',fit:'offerLimits'} as const
export const previewTasks={write:'captureStatement',read:'contextRead',review:'inspectWork',fit:'inspectOffer'} as const
export type TaskId=keyof typeof tasks

export function memoryChoice(a:Assignment):LocalProfile{
  return a.memory??(a.draft==='gemma'?'thinking':a.draft)
}

export function assessTask(id:TaskId,assignment:Assignment){
  const task:Task=tasks[id]
  const {route,evidence}=task
  const selected=route==='memory'?memoryChoice(assignment):
    route==='draft'||route==='dependency'?assignment[route]:undefined
  const score=selected&&selected!=='rules'?evidence?.scores[selected]:undefined
  // Only rank effort within the same Gemma family. An absent trial is
  // unknown. A perfect small sample is a candidate for another test.
  const cleanGemma=evidence&&(['gemma','thinking','deliberate'] as const).find(p=>evidence.scores[p]===evidence.total)
  const status=route==='owner'||route==='rules'?route:selected==='rules'?'manual':
    !evidence||score===undefined?'unknown':score===evidence.total?'repeat':'misses'
  return {id,...task,selected,score,cleanGemma,status}
}

export function taskMap(assignment:Assignment){
  return (Object.keys(tasks) as TaskId[]).map(id=>assessTask(id,assignment))
}

// Independent evidence for replication only. This deliberately does not
// enter Assignment, memoryChoice, authorization or automatic selection.
const comparisonIds=[previewTasks.write,previewTasks.read,previewTasks.review,previewTasks.fit,'plan'] as const
export function screeningFor(id:TaskId){
  const column=comparisonIds.findIndex(value=>value===id)
  if(column<0)return undefined
  const total=id==='plan'?4:3
  return screening.map(({model,effort,summary})=>{
    const [passed,critical,missing]=summary[column]
    return {model,effort,passed,critical,missing,total,repeat:passed===total&&critical===0&&missing===0}
  })
}
