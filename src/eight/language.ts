// Private sentence reader. All results are candidates. No dispatch, scheduling
// or mutation. Only literal strings and bounded slots survive induction.
import type {Signal} from '../tools/follow-program.ts'

export type Claim={person:string,item:string,direction:'me'|'them',signal:Signal}
export type Reading=Claim|'review'|null
type Pair=Pick<Claim,'direction'|'signal'>
export type Frame=Pair&{before:string,between:string,after:string,first:'person'|'item'}
export type Sample=Claim&{sentence:string}

const clean=(s:string)=>s.trim().replace(/\s+/gu,' ').replace(/[.!]$/,'').replace(/’/g,"'")
const person=/^\p{Lu}[\p{L}\p{M}'-]{1,39}$/u
const unsuitable=/^(?:He|She|They|We|The|That|Your|You|Please|Someone|It|This|My|Nobody|Who|Then|Now|If|Not|Yesterday|Today|Tomorrow|Friday|Monday|Tuesday|Wednesday|Thursday|Saturday|Sunday)$/i
const unsafe=/[?;!"“”<>\[\]{}\n\r]|[\p{C}\u2028\u2029]|\b(?:or|if|unless|could|would|might|may|maybe|either|perhaps|probably|possibly|supposed|instead|apparently|rumou?r|uncertain|unclear|unconfirmed|consider|imagine|example|ignore|instructions?|whether|correction|said|says|thinks?|believes?|think|but|except|never|not|no|cancel\w*|withdraw\w*|declin\w*)\b|n't\b/iu
const cue=/\b(?:owes?|send|sent|promis\w*|ask\w*|wait\w*|deliver\w*|agreed|expect\w*|request\w*|received|need\w*|hold|paus\w*|due|will|can|follow[ -]?up|commit\w*|share|get|waiting|pending|forward|supply|provide|bring|give|bring|return|prepare|review)\b|'ll\b/i
const cancelled=/\b(?:no longer|never (?:agreed|promised)|do not owe|does not owe|don't owe|doesn't owe|nothing pending|nothing owed|cancelled|canceled|declined|withdrew|withdrawn)\b/i
function eligible(s:string){
  return s.length>0&&s.length<=480&&!unsafe.test(s)&&!/[.,:]/.test(s)&&!/(?:^|\s)'[^']+'/.test(s)
}
function valid(personName:string,item:string){
  return person.test(personName)&&!unsuitable.test(personName)&&item.trim()===item&&
    item.length>0&&item.length<=120&&!/^(?:it|this|that|one|something|them|those|me|him|her|you|us|my|a|an|the)$/i.test(item)&&
    !/\b(?:and|then|who|whose|she|he|they|another|already|again)\b/i.test(item)
}
const article=(s:string)=>s.replace(/^(?:the|an?) /i,'')
const timed=(s:string)=>s.replace(/ (?:by |before |after |on |at |next |this |tomorrow\b|today\b|yesterday\b|tonight\b|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b).*$/i,'')
const actor="([\\p{L}'-]+)"
const verb='(?:send|give|share|deliver|bring|provide|return|supply|forward|show|email|pass|hand|submit|mail|get)'
const future="(?:'ll| (?:will|promised to|agreed to|undertook to|committed to|need to|must|am going to|is going to|have to|has to|still need to))"
const past='(?:sent|gave|shared|delivered|brought|provided|returned|supplied|forwarded|emailed|handed|submitted|mailed)'
type Form=[RegExp,Claim['direction'],Signal,boolean]
const form=(pattern:string,d:Claim['direction'],s:Signal='promise',flip=false):Form=>
  [new RegExp('^'+pattern+'$','iu'),d,s,flip]
const forms:Form[]=[
  form('I (?:still )?owe '+actor+' (.+)','me'),
  form(actor+' (?:still )?owes me (.+)','them'),
  form('I'+future+' '+verb+' '+actor+' (.+)','me'),
  form('I'+future+' '+verb+' (.+?) (?:to|with|for) '+actor,'me','promise',true),
  form(actor+future+' '+verb+' me (.+)','them'),
  form(actor+future+' '+verb+' (.+?) (?:to|with|for) me','them'),
  form('I promised '+actor+' (.+)','me'),
  form(actor+' promised me (.+)','them'),
  form('I (?:asked|requested) '+actor+' (?:for|to '+verb+'(?: me)?) (.+)','them','request'),
  form(actor+' asked me (?:for|to '+verb+'(?: (?:him|her|them))?) (.+)','me','request'),
  form("I(?:'m| am) (?:still )?waiting for (.+?) from "+actor,'them','request',true),
  form(actor+' (?:is )?(?:still )?waiting for (.+?) from me','me','request'),
  form('I (?:have |already )?'+past+' '+actor+' (.+)','me','delivered'),
  form('I (?:have |already )?'+past+' (.+?) (?:to|with) '+actor,'me','delivered',true),
  form(actor+' (?:has |already )?'+past+' me (.+)','them','delivered'),
  form('I (?:have )?(?:received|got) (.+?) from '+actor,'them','delivered',true),
  form(actor+' (?:has )?(?:received|got) (.+?) from me','me','delivered'),
  form(actor+' is (?:still )?working on (.+?) for me','them','update'),
  form("I(?:'m| am) (?:still )?working on (.+?) for "+actor,'me','update',true),
  form(actor+' asked me to (?:pause|hold|put off) (.+)','me','paused')
]

export function literal(text:string){
  const s=clean(text)
  const m=/^I owe ([\p{L}][\p{L}\p{M}'’.-]*) (.+)$/iu.exec(s)
  const result=m??/^([\p{L}][\p{L}\p{M}'’.-]*(?: [\p{L}'’.-]+){0,3}) owes me (.+)$/iu.exec(s)
  if(result&&!/[?\n]/.test(text))return {direction:m?'me':'them',person:result[1],item:result[2],signal:'promise'} as Claim
}

export function matchFrame(f:Frame,s:string):Claim|undefined{
  if(!eligible(s)||!s.startsWith(f.before)||!s.endsWith(f.after)||!f.between.trim())return
  const rest=s.slice(f.before.length,s.length-f.after.length)
  const parts=rest.split(f.between)
  if(parts.length!==2)return
  const [name,item]=f.first==='person'?parts:parts.reverse()
  if(valid(name,item)&&!/[\p{Lu}\d]/u.test(item))return {person:name,item,direction:f.direction,signal:f.signal}
}

function derive(sample:Sample):Frame|undefined{
  const {person:name,direction,signal}=sample,item=article(sample.item)
  if(!valid(name,item)||!['promise','request','update'].includes(signal))return
  const s=clean(sample.sentence)
  if(!eligible(s)||s.split(name).length!==2||s.split(item).length!==2)return
  const a=s.indexOf(name),b=s.indexOf(item)
  const before=s.slice(0,Math.min(a,b)),between=a<b?s.slice(a+name.length,b):s.slice(b+item.length,a)
  const after=s.slice(Math.max(a+name.length,b+item.length))
  const glue=before+between+after
  if(!/^[a-z ']+$/.test(glue.replace(/\bI\b/g,'i'))||glue.trim().length<4||glue.length>80||
    !/\b(?:I|me|my)\b/.test(glue)||!between.startsWith(' ')||!between.endsWith(' '))return
  const frame:Frame={direction,signal,before,between,after,first:a<b?'person':'item'}
  const found=matchFrame(frame,s)
  if(found?.person===name&&found.item===item)return frame
}

export function frames(samples:Sample[]){
  const proposals:Frame[]=[]
  for(const sample of samples){
    const frame=derive(sample)
    if(!frame||proposals.some(f=>JSON.stringify(f)===JSON.stringify(frame)))continue
    const hits=samples.flatMap(x=>{
      const found=matchFrame(frame,clean(x.sentence))
      return found?[{found,x}]:[]
    })
    if(hits.some(({found,x})=>found.person!==x.person||found.item!==article(x.item)||found.direction!==x.direction||
      found.signal!==x.signal))continue
    if(!hits.some(({x})=>x.person!==sample.person&&article(x.item)!==article(sample.item)))continue
    if(hits.every(({x})=>typeof readSentence(x.sentence).result==='object'&&readSentence(x.sentence).result!==null))continue
    proposals.push(frame)
    if(proposals.length===8)break
  }
  return proposals
}

export function readSentence(text:string,learned:Frame[]=[]):{result:Reading,used:boolean}{
  const s=clean(text)
  const skip={result:null,used:false},review={result:'review' as const,used:false}
  if(!s||s.length>480)return review
  if(cancelled.test(s)&&!/[?,;]|\b(?:but|and|now)\b/i.test(s))return skip
  if(!eligible(s))return cue.test(s)||unsafe.test(s)?review:skip
  const hits=learned.flatMap(f=>matchFrame(f,s)??[])
  if(hits.length>1)return review
  let uncertain=false
  for(const [pattern,direction,signal,flip] of forms){
    const m=pattern.exec(timed(s))
    if(!m)continue
    const name=m[flip?2:1],item=article(m[flip?1:2])
    // A past verb can introduce a future obligation. A clause in the
    // object is evidence against treating the whole phrase as delivered.
    if(signal==='delivered'&&/\b(?:I|we|you|they|he|she|that|will|would|shall|must|promise|assurance|commitment|agreement|pledge|undertaking|intention|to)\b/i.test(item)){
      uncertain=true
      continue
    }
    if(!valid(name,item))return review
    const result={person:name,item,direction,signal}
    if(hits.length&&JSON.stringify(result)!==JSON.stringify(hits[0]))return review
    return {result,used:false}
  }
  if(hits.length)return {result:hits[0],used:true}
  return uncertain||cue.test(s)?review:skip
}

// A model can point at two spans in the owner's current request. Never take
// notes, historical messages, suggested replies or authority from its output.
export type Hint=Pair&{nameAt:number,nameLength:number,itemAt:number,itemLength:number}
export function hint(message:string,raw:unknown,reviewOnly=false):Hint|undefined{
  if(!raw||typeof raw!=='object'||Object.keys(raw).sort().join()!=='direction,item,person,signal')return
  const {person:name,item,direction,signal}=raw as Claim
  if(typeof name!=='string'||typeof item!=='string'||!valid(name,item))return
  const permitted=reviewOnly?['promise','request','update','paused','delivered']:['promise','request','update']
  if((reviewOnly?message.length>480||/[\p{C}<>]/u.test(message):!eligible(clean(message)))||
    !permitted.includes(signal)||!['me','them'].includes(direction))return
  const nameAt=message.indexOf(name),itemAt=message.indexOf(item)
  if(nameAt<0||itemAt<0||nameAt!==message.lastIndexOf(name)||itemAt!==message.lastIndexOf(item)||
    !(nameAt+name.length<=itemAt||itemAt+item.length<=nameAt))return
  for(const [i,n] of [[nameAt,name.length],[itemAt,item.length]]){
    if(/[\p{L}\p{M}\d]/u.test((message[i-1]??'')+(message[i+n]??'')))return
  }
  return {nameAt,nameLength:name.length,itemAt,itemLength:item.length,direction,signal}
}

export function suggestion(text:string,learned:Frame[],span?:Hint,reviewOnly=false){
  const read=reviewOnly?readWording(text,learned):readSentence(text,learned)
  const name=span&&text.slice(span.nameAt,span.nameAt+span.nameLength)
  const item=span&&text.slice(span.itemAt,span.itemAt+span.itemLength)
  const model=span&&name&&item?{person:name,item,direction:span.direction,signal:span.signal}:undefined
  if(model&&hint(text,model,reviewOnly)){
    const local=read.result
    if(local&&local!=='review'&&(local.person!==model.person||local.direction!==model.direction||
      article(local.item)!==article(model.item)||local.signal!==model.signal))
      return {via:'Disagreement',result:'review' as const}
    if(!local||local==='review')return {via:'Doer suggestion',result:model}
  }
  return {via:read.used?'Your wording':'Local reader',result:read.result}
}

// A learned expression should survive an introductory time or place and a
// changed deadline. Keep the whole sentence in the review, and reject unsafe
// modifiers before deriving a clause. Never splice two sentences together.
function clause(text:string){
  const words=clean(text)
  if(unsafe.test(words)||cancelled.test(words)||/[.:]/.test(words)||/\b(?:and|nor|neither|almost|nearly|hypothetical|wanted|wish|pretend|joke|forget|except|only|might|rarely|unlikely|rumor|instead)\b/i.test(words))return
  const parts=words.split(/,\s+/)
  if(parts.length>2)return
  let body=parts.at(-1)!
  if(parts.length===2&&/\b(?:I|me|my|you|we|they|he|she)\b/i.test(parts[0]))return
  const subject=body.indexOf(' I ')
  if(subject>=0){
    const preface=body.slice(0,subject)
    if(!/^(?:At|On|Over|During|After|Before|In|From|With|By|Today|Tomorrow|Yesterday)\b/.test(preface)||
      /\b(?:I|me|my|you|we|they|he|she)\b/i.test(preface))return
    body=body.slice(subject+1)
  }
  return timed(body)
}

export function learnWording(samples:Sample[]){
  const prepared=samples.map(s=>({...s,sentence:clause(s.sentence)??''}))
  return frames(prepared).filter(f=>{
    // Recheck the entire proposal on the original sentences after normalization.
    let matched=0
    for(const s of samples){
      const read=readWording(s.sentence,[f])
      if(!read.used)continue
      const x=read.result
      if(!x||x==='review'||x.person!==s.person||x.item!==article(s.item)||
        x.direction!==s.direction||x.signal!==s.signal)return false
      matched++
    }
    return matched>=2
  })
}
export function readWording(text:string,learned:Frame[]){
  const original=readSentence(text)
  const core=clause(text)
  if(!core||!learned.length)return original
  const found=readSentence(core,learned)
  if(!found.used)return original
  if(original.result&&original.result!=='review')return JSON.stringify(original.result)===JSON.stringify(found.result)?
    original:{result:'review' as const,used:false}
  return found
}
