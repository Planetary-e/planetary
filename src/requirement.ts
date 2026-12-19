import { understand } from './understanding.ts'
import { compareNeed } from './feasibility.ts'

export type Requirement={mode:'need'|'avoid'|'max',name:string,bound:string,cue:string}

// Deliberately narrow. Preserve the wording for owner review instead of
// turning a conditional, quote or negated need into a hard requirement.
export function interpretNeed(text:string,cue=''):Requirement|undefined {
  const clean=(s:string,n:number)=>typeof s==='string'&&s.length<=n&&s.trim()===s&&
    !/[\p{C}\u2028\u2029]/u.test(s)&&s===s.normalize('NFC')
  if(!clean(text,105)||!clean(cue,48)||(cue&&!/[\p{L}\d]/u.test(cue)))return
  const cost=/^(?:I can spend up to|Puedo gastar hasta) €(0|[1-9]\d{0,6})\.?$/iu.exec(text)
  if(cost)return {mode:'max',name:'Total cost in euros',bound:cost[1],cue}
  const parsed=understand(text)
  const match=/^(I need|I require|Necesito|I avoid|Evito) ([\p{L}\p{M}\d][\p{L}\p{M}\d -]{0,74})\.?$/iu.exec(text)
  if(!match||parsed.suggestions.length!==1||parsed.suggestions[0].text!==text.replace(/\.$/,'')||
    /\b(no|not|never|unless|except|without|or|and|but|sin|ni|tampoco|excepto|salvo|o|y|pero)\b/iu.test(match[2]))return
  return {mode:/avoid|evito/i.test(match[1])?'avoid':'need',name:match[2],bound:'',cue}
}

function words(s:string){
  return ' '+s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu,' ').trim()+' '
}

// A possible conflict only prompts a question. Even explicit prices may be
// estimates, in a different unit or only part of the total.
export function warning(rule:Requirement,label:string){
  const phrase=words(label)
  if(rule.cue&&phrase.includes(words(rule.cue)))return 'Your warning phrase appears here · '+rule.cue
  if(rule.mode==='avoid'&&phrase.includes(words(rule.name)))return 'This mentions something you avoid · '+rule.name
  if(rule.mode==='need'&&['no ','without ','sin '].some(prefix=>phrase.includes(words(prefix+rule.name))))
    return 'This may lack '+rule.name+'.'
  if(rule.mode==='max'){
    const price=/(?:^|\s)€(0|[1-9]\d{0,6})(?=\s|$)/u.exec(label)
    if(price&&compareNeed('max',price[1],rule.bound)==='conflict')
      return 'The listed €'+price[1]+' exceeds your €'+rule.bound+' limit.'
  }
}

export function clarifyNeed(rule:Requirement){
  return rule.mode==='max'?'What is the verified total in euros?':
    'Is “'+rule.name+'” present? You '+(rule.mode==='need'?'need it.':'want to avoid it.')
}
