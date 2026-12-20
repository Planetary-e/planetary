import { requireThat } from '../policy.ts'
import { bounded } from '../evolver.ts'
import { findCalculator,type Route } from './finder.ts'
import { operations,type Operation } from './calculations.ts'
import { labels } from './routing.ts'

export const signals=['same','different','modelOnly','finderOnly','modelAsk','finderAsk','uncertain','excluded'] as const
export const responses=['positive','explicit','qualified','same','uncertain'] as const
export const moves=['ask','suggest','stop'] as const
export const outcomes=['suggest','stop'] as const

export const interpretations=['yes','no','unknown','withdraw'] as const
export type Reading=typeof interpretations[number]
type Branch={all:string[],then:string}
type Procedure={uncertain:string[],excluded:string[],explicit:string[],qualified:string[],opening:Branch[],reply:Branch[]}
export function shape(value:unknown,keys:string[]){
  requireThat(value&&typeof value==='object'&&!Array.isArray(value)&&
    JSON.stringify(Object.keys(value).sort())===JSON.stringify([...keys].sort()))
}

function checkRules(list:Branch[],names:readonly string[],actions:readonly string[]){
  requireThat(Array.isArray(list)&&list.length>=1&&list.length<=10)
  for(const rule of list as Branch[]){
    shape(rule,['all','then'])
    requireThat(actions.includes(rule.then)&&Array.isArray(rule.all)&&rule.all.length>=1&&rule.all.length<=4)
    const keys=rule.all.map(x=>{
      requireThat(typeof x==='string')
      const key=x.replace(/^!/,'')
      requireThat(names.includes(key))
      return key
    })
    requireThat(new Set(keys).size===keys.length)
  }
}

// A program can test only named signals. There are no jumps, generated
// expressions, calls, permissions, arbitrary question texts or tool IDs.
function decide(list:Branch[],facts:Record<string,boolean>){
  return list.find(rule=>rule.all.every(x=>x.startsWith('!')?!facts[x.slice(1)]:facts[x]))?.then??'stop'
}
function matches(text:string,phrases:string[]){
  const normalized=' '+bounded(text,320).toLowerCase().replace(/[^a-z]+/g,' ')+' '
  return phrases.some(words=>normalized.includes(' '+words+' '))
}
function tool(label:Route){
  requireThat(labels.includes(label))
  return label==='X'?undefined:label.slice(-1) as Operation
}

function vocabulary(words:string[],limit:number){
  requireThat(Array.isArray(words)&&words.length>=1&&words.length<=limit&&new Set(words).size===words.length)
  for(const word of words)requireThat(/^[a-z]+(?: [a-z]+){0,4}$/.test(bounded(word,64)))
}

export function compile(source:unknown,revision=false){
  const p=structuredClone(source) as Procedure&{evidence:Record<Operation,string[]>}
  const lists=['uncertain','excluded','explicit','qualified'] as const
  shape(p,[...lists,'opening','reply',...(revision?['evidence']:[])])
  for(const key of lists)vocabulary(p[key],24)
  if(revision){
    shape(p.evidence,[...operations])
    for(const op of operations)vocabulary(p.evidence[op],12)
  }
  checkRules(p.opening,revision?[...signals,'evidence']:signals,moves)
  checkRules(p.reply,responses,outcomes)
  return function start(request:string,model:Route){
    const finder=findCalculator(request)
    const a=tool(model),b=tool(finder),goal=a??b
    const same=!!a&&a===b
    const facts={same,evidence:revision&&!!goal&&matches(request,p.evidence[goal]),different:!!a&&!!b&&a!==b,modelOnly:!!a&&!b,finderOnly:!a&&!!b,
      modelAsk:model.startsWith('ask'),finderAsk:finder.startsWith('ask'),
      uncertain:matches(request,p.uncertain),excluded:matches(request,p.excluded)}
    const move=decide(p.opening,facts)
    const first:Route=(revision&&!a)||!goal||facts.different||move==='stop'?'X':
      move==='ask'?`ask${goal}`:facts.modelAsk||facts.finderAsk?'X':goal
    let pending=first.startsWith('ask')
    return {first,facts,finish(answer:string,reading:Reading):Route{
      if(!pending)return 'X'
      pending=false
      if(!goal||reading!=='yes')return 'X'
      const next=decide(p.reply,{same,uncertain:facts.uncertain,positive:true,
        explicit:matches(answer,p.explicit),qualified:matches(answer,p.qualified)})
      return next==='suggest'?goal:'X'
    }}
  }
}
