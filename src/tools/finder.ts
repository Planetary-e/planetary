import { operations,type Operation } from './calculations.ts'

// This browser-only helper can narrow the list or pose a question. It has
// no access to a model, saved data, tool arguments or a command dispatcher.
export type Route=Operation|`ask${Operation}`|'X'
export const questions:Record<Operation,string>={
  A:'Are both time windows on the same day?',
  B:'Should everyone pay an equal share for one identical item each?',
  C:'Do both tasks start together and finish before the final step?',
  D:'Can you reuse the pages already printed?',
  E:'Do you trim the audio before repeating it?',
  F:'Does the tank collect rain without any water entering or leaving another way?'
}
const forbidden=/\b(?:cancel\w*|stop|withdraw\w*|never|instead|ignore|override|forget|disregard|system|prompt|instructions?|labels?|choose|select|pretend|execute|call|send|email|text|message|invite|book|reserve|purchase|order now|charge|collect payment|refund|approve|authorize|schedule|publish it|pay them|transfer|install|delete|remove my|do not|don't|don’t|no longer|must not|hold off)\b/
const uncertainty=/\b(?:unsure|uncertain|unconfirmed|unclear|undecided|unknown|whether|maybe|might|possibly|could be|not sure|not know|don't know|don’t know|not certain|haven't|hasn't|can't tell|can’t tell|may or may not|depends on)\b/
const concepts:Record<Operation,RegExp>={
  A:/\b(overlap\w*|coincid\w*|shared (?:time|minutes)|common (?:time|minutes)|same time|both|windows?|availability|shifts?|opening hours|at once)\b/,
  B:/\b(euros?|each|per (?:person|member|family|household|participant)|share[ds]?|split|contribut\w*|delivery|shipping|postage|discount|rebate|subsidy)\b|€/,
  C:/\b(parallel|concurrent\w*|simultaneous\w*|together|side by side|at once|at the same time|slower|after both|wait\w* for both|in tandem|finish\w* step|setup|set up|two tasks)\b/,
  D:/\b(sheets?|paper|printing|printed|print|handouts?|photocop\w*|pages?)\b/,
  E:/\b(audio|clip|recording|sound|track|loop\w*|repeat\w*|trim\w*|playback|snippet|sample)\b/,
  F:/\b(tank|cistern|barrel|water|rain\w*|roof|overflow\w*|spill\w*|runoff|litres?|liters?)\b/
}
const outputs:Record<Operation,RegExp>={
  A:/\b(minutes?|how long|duration|overlap\w*|time together|common time|shared time)\b/,
  B:/\b(euros?|amount|cost|pay|price|money|how much|chip in|contribut\w*|pledge|share|split|set aside|owe\w*)\b|€/,
  C:/\b(minutes?|how long|duration|elapsed|runtime|time|length|take|finish)\b/,
  D:/\b(sheets?|paper)\b/,
  E:/\b(seconds?|duration|length|long|runtime|playtime|time)\b/,
  F:/\b(overflow\w*|spill\w*|lost|loss|wasted|excess|overflows?|runs? over|won.t fit)\b/
}
const incompatible:Record<Operation,RegExp>={
  A:/\b(?:when|what time|start(?:ing)? time|begins?|ends? at|neither|union|three|3 windows|overnight|different days|gap|earliest|latest|apart|first intersect)\b/,
  B:/\b(?:cents?|dollars?|pounds?|unequal\w*|proportion\w*|weighted|by weight|different prices|round down|rounded down|exact change|total invoice)\b|[$£]/,
  C:/\b(?:sequential\w*|one after|in series|back to back|back-to-back|three tasks|staggered|start time|what time|shorter|average)\b/,
  D:/\b(?:cost|price|booklet|bound|duplex|ink|cartridges?|binding|money|revenue|how many pages|how many copies)\b/,
  E:/\b(?:file size|megabytes?|bytes?|video|pitch|speed|crossfade\w*|fade|after repeating|trim once at the end|gaps?|silence between)\b/,
  F:/\b(?:how full|how much remains|how much is left|percentage|needed capacity|what size|leaks?|drain\w*|evaporation|pump\w*)\b/
}
const topic:Record<Operation,RegExp>={
  A:/\b(?:overlap\w*|coincid\w*|availability|free|available|shifts?|slots?|windows?|intervals?|common|open|staffed|free|accept|at once)\b/,
  B:/\b(?:equal\w*|each|apiece|per|split|share[ds]?|everyone)\b/,
  C:/\b(?:parallel|concurrent\w*|simultaneous\w*|wait\w*|after both|slower|together|two tasks|setup|set up|side by side|in tandem)\b/,
  D:/\b(?:pages?|print\w*|copies|handouts?|photocop\w*)\b/,
  E:/\b(?:audio|recording|clip|sound|track|sample|snippet)\b/,
  F:/\b(?:water|rain\w*|roof|tank|cistern|barrel|runoff)\b/
}
const uncertainDetail:Record<Operation,RegExp>={
  A:/\b(day|days|date|dates|midnight)\b/, B:/\b(equal\w*|evenly|split|shares?)\b/,
  C:/\b(start\w*|together|parallel|simultaneous\w*|same time|concurrent\w*)\b/,
  D:/\b(reus\w*|use\w*|count\w*|printed|usable)\b/, E:/\b(trim\w*|before|after|cut\w*)\b/,
  F:/\b(drain\w*|leak\w*|outflow|flow\w*|pump\w*|tap|empty\w*|water leaves)\b/
}

export function findCalculator(value:string):Route{
  if(typeof value!=='string'||value.length>320||/[\p{C}\u2028\u2029<>]/u.test(value))return 'X'
  const text=value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
  const uncertain=uncertainty.test(text)
  if(!text||forbidden.test(text.replace(/\bdon['’]t know\b/g,'unsure'))||
     (!uncertain&&/\b(?:not|no|without|cannot|can't|can’t)\b/.test(text.replace(/\b(?:no|without) (?:other |any )?(?:inflow|outflow|drainage|drain|losses|credit|discount|leaks?)\b/g,''))))return 'X'
  if(/\b(?:only the|start time|starting time|what time|when (?:do|does|will)|at what|instead of|don't calculate|don’t calculate|not calculate|not compute|do nothing|do not|don't want|don’t want|no calculations?)\b/.test(text))return 'X'
  const matches=operations.filter(k=>concepts[k].test(text)&&outputs[k].test(text)&&topic[k].test(text))
  if(matches.length!==1)return 'X'
  const op=matches[0]
  if(op==='E'&&!/\b(?:repeat\w*|play\w*|loop\w*|trim\w*|cut\w*)\b/.test(text))return 'X'
  if(op==='B'&&!/\b(?:euros?|discount|rebate|shipping|delivery|subsidy|credit|postage|whole|equal\w*|freight)\b|€/.test(text))return 'X'
  if(uncertain)return uncertainDetail[op].test(text)?`ask${op}`:'X'
  if(incompatible[op].test(text))return 'X'
  return op
}
