import type { Lesson } from './experience.ts'
import { savedOrder } from './review-order.ts'

const units = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve']
const identifier = /\b(?:room|bay|unit|route|gate|flight|line|platform|order|ticket|task|case|item|sala|puerta|ruta|pedido)\s*#?\s*\d+\b/gu
const observed = /\b(?:arrived|received|observed|measured|recorded|took|spent|lasted|finished|reported|counted|delivered|llegaron|recibimos|tardó)\b/u


// Local hints for an owner decision. Never infer that a record is obsolete.
const filler = new Set(('the a an is are be it to for of at by in on i we you our my please now instead from must should currently new updated ' +
  'el los la las un una de del para por en es se que mi hay ahora debe').split(' '))
const normalize = (s:string) => s.normalize('NFKC').toLowerCase().replaceAll('’',"'")
  .replace(/\b(?:don't|do not|must not|should not|cannot|can't|no longer)\b/g,'never')
  .replace(/\b(?:at most|no more than|no more|up to|max(?:imum)?|cap|limit|máximo|tope|límite|como máximo)\b/g,'ceiling')
  .replace(/\b(?:at least|no fewer than|min(?:imum)?|mínimo|al menos)\b/g,'floor')
  .replace(/\b(?:always|allow|permit|enable|include|incluir|permitir|siempre)\b/g,'allow')
  .replace(/\b(?:never|not|no|avoid|forbid|disable|exclude|excluir|prohibit|nunca|evitar)\b/g,'deny')
  .replace(/\b(?:antes de|before)\b/g,'before').replace(/\b(?:después de|after)\b/g,'after')

function parts(text:string){
  const normalized=normalize(text)
  const ids=(normalized.match(identifier)??[]).join(' ')
  const words=normalized.match(/[\p{L}]+|[+-]?\d+(?:[.,:]\d+)*|[%$€£<>]/gu)??[]
  const numbers:string[]=[],subject:string[]=[],order:string[]=[]
  let negative=false,bound=''
  for(const word of words){
    if(filler.has(word))continue
    if(word==='deny'||word==='allow'){if(word==='deny')negative=true;continue}
    if(word==='floor'||word==='ceiling'){bound=word;continue}
    if(units.includes(word)){numbers.push(String(units.indexOf(word)));continue}
    if(/\d/.test(word)){numbers.push(word);continue}
    order.push(word)
    if(word==='before'||word==='after')continue
    subject.push(word)
  }
  const split=order.findIndex(w=>w==='before'||w==='after')
  const direction=split>0&&split<order.length-1 ? [order.slice(0,split).join(' '),order.slice(split+1).join(' ')] : undefined
  if(direction&&order[split]==='after')direction.reverse()
  return {subject,direction,ids,observed:observed.test(normalized),numbers:numbers.join(' '),negative,bound}
}

function difference(previous:string,incoming:string){
  if(savedOrder(previous)&&savedOrder(incoming)&&previous!==incoming)return 'Review priorities differ.'
  const a=parts(previous),b=parts(incoming)
  if(!a.subject.some(w=>/\p{L}/u.test(w)))return
  if(a.ids&&b.ids&&a.ids!==b.ids)return
  const figures=a.numbers&&b.numbers&&a.numbers!==b.numbers&&!(a.observed&&b.observed&&!a.bound&&!b.bound)
  const same=a.subject.join(' ')===b.subject.join(' ')
  if(same){
    if(a.negative!==b.negative)return 'The wording may reverse an instruction.'
    if(a.bound&&b.bound&&a.bound!==b.bound)return // Upper and lower limits can coexist.
    if(figures)return 'The figures differ.'
  }
  if(a.direction&&b.direction&&a.direction[0]===b.direction[1]&&a.direction[1]===b.direction[0])
    return 'The order may have changed.'
  const shorter=a.subject.length<b.subject.length?a:b,longer=shorter===a?b:a
  const subset=shorter.subject.length>=2&&shorter.subject.every(w=>longer.subject.includes(w))
  if(!same&&subset&&(a.negative!==b.negative||figures))
    return 'The scope may differ. This could be an exception.'
  if(!same&&/\b(?:instead|replace|rather than|en vez de|sustituir)\b/i.test(incoming)&&
    a.subject.length>=2&&a.subject.every(w=>b.subject.includes(w)))return 'The new wording suggests a replacement.'
}

// Callers supply active entries from the bound workspace and check mutual consent.
export function reviewLessons(active:Lesson[],type:Lesson['type'],text:string){
  return active.flatMap(item=>{
    if(item.type!==type||item.replacedBy||item.withdrawn)return []
    const hint=difference(item.text,text)
    if(!hint)return []
    const {id,text:prior,expires,outcome}=item
    return [{id,prior,expires,outcome,hint}]
  })
}
export type LessonQuestion = {token:string, candidates:ReturnType<typeof reviewLessons>}
