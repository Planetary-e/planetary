import { accepts, openSource, renewedSource, stripRequest } from './result-mail.ts'
export { openSource, renewedSource } from './result-mail.ts'
import type { Work } from './collaboration.ts'
import { requireThat } from './policy.ts'
import { alexAddress, samAddress, type Message } from './mail.ts'

// A suggestion has a different purpose from a vote. Only this label may
// leave the recipient's private review, never the surrounding mail.
export const suggestionSource='Share this alternative with Sam and ask me once for a new decision.'
export const renewedText='I support this revision.'

export function alternative(label:string,labels:string[]) {
  requireThat(typeof label==='string' && label===label.trim() && label.length>0 &&
    label.length<=64 && !/[\p{C}\u2028\u2029"]/u.test(label) && label===label.normalize('NFC'),
    'Use a short single-line name without double quotes.')
  const key=(s:string)=>s.toLowerCase().replace(/\s+/gu,' ')
  requireThat(!labels.some(s=>key(s)===key(label)),'Suggest a different alternative.')
  return label
}

export function canAskAgain(w:Work,label:string) {
  if(w.request?.model!==false || w.response?.model!==false)return false
  if(!accepts(w.response.source,openSource) && !(w.response.source===suggestionSource && w.response.text===label))return false
  try{
    const list=JSON.parse(w.request.text)
    if(!Array.isArray(list)||list.length<3||list.length>5||!list.every(v=>typeof v==='string'))return false
    return alternative(label,list.slice(1))===label
  }catch{return false}
}

export function renewed(w:Work){
  const follow=w.clarification
  return !!follow && !follow.question.model && canAskAgain(w,follow.question.text) &&
    follow.answer?.model===false && follow.answer.text===renewedText && accepts(follow.answer.source,renewedSource)
}

export function suggestionInstructions(){
  return '\nInstead of supporting a letter, you may propose one new alternative. Replace the quoted name in this exact sentence.\n'+
    'I suggest "New name". Share this name with Lee and ask me once about the revision.'
}

export function mailSuggestion(replies:Message[],thread:string,labels:string[]){
  if(replies.length!==1||!fromSam(replies[0],thread))return
  const match=/^I suggest "([^"]+)"\. Share this name with Lee and ask me once about the revision\.$/.exec(replies[0].body.trim())
  if(!match||match[1]==='New name')return
  try{return alternative(match[1],labels)}catch{return}
}

function fromSam(m:Message,thread:string){
  return m.thread===thread && m.channel==='email' && m.from===samAddress && m.to===alexAddress
}

export const privatePrompt='Check privately. What do you need or have to avoid? Can you verify it for each choice? If unsure, leave it out or reply “I decline.” Keep your reasons private.'

export function approval(code:string){
  return 'I checked and support revision '+code+'. You may share the decision.'
}

export function revisionMail(goal:string,label:string,code:string,deadline:number){
  return ['Alex here. Please review one new fictional alternative. Earlier choices no longer count.',
    'Goal · '+goal,'Revision '+code+' · '+label,
    'Participation is optional. No action, payment, binding vote, AI, reuse or reminders.',
    'I will read your reply privately. Only the decision may go to Lee.',
    'Reply by '+new Date(deadline).toISOString()+'. Ignore, decline or withdraw by reply before confirmation.',
    privatePrompt,
    'To approve this exact alternative, reply with the following line.',approval(code)].join('\n')
}

export function supportsRevision(replies:Message[],thread:string,code:string,original?:Message,permitted=false){
  if(replies.length!==(original?2:1)||!replies.every(m=>fromSam(m,thread)))return false
  if(original && (replies[0].id!==original.id || replies[0].body!==original.body || replies[1].id===original.id))return false
  return stripRequest(replies.at(-1)!.body.trim(),permitted)===approval(code)
}
