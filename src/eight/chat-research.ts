import {randomUUID} from 'node:crypto'
import {line,requireThat} from '../policy.ts'
import type {ChatSend} from './assistant.ts'
import {slug,type Catalog,type Lookup,type Source} from './project-tools.ts'
import {ProjectLimit,type Meter} from './project-budget.ts'

export type SearchOffer={ticket:string,catalog:Catalog,queries:string[]}
export type Findings={status:'skipped'|'failed'|'empty'|'found'|'partial',catalog:Catalog,sources:Source[]}
export type Research=(argument:string)=>Promise<Findings>

// Bind the read receipt to the exact, already authorized conversation request.
// No transcript, prompt field, or serialized receipt can stand in for that grant.
const receipts=new WeakMap<ChatSend,string>()
export function verifiedSearch(chat:ChatSend,value:unknown){
  return receipts.has(chat)&&receipts.get(chat)===JSON.stringify(value)
}
export function researchOffer(argument:string,message:string):SearchOffer{
  const term=line(argument,200)
  requireThat(!/[\p{C}\u2028\u2029]|<\|/u.test(term))
  const prefix=/^(GitHub|Wikipedia|Crossref|Hacker News):\s*/i.exec(term)
  const query=line(term.slice(prefix?.[0].length??0),200)
  const repos=[...new Set(Array.from(message.matchAll(/\bgithub\.com\/([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9_.-]{0,99})/giu),m=>m[1].replace(/\.$/,'')).slice(0,2))]
  const catalog=(['GitHub','Wikipedia','Crossref','Hacker News'] as const).find(c=>c.toLowerCase()===prefix?.[1].toLowerCase())??
    (repos.length||/\b(github|developer[s]?|repository|contributors?|open.source)\b/i.test(message+' '+query)?'GitHub':'Wikipedia')
  const targets=query.split(',').map(q=>q.trim())
  const pair=targets.length===2&&targets.every(t=>slug.test(t))
  const queries=catalog==='GitHub'&&repos.length?repos:catalog==='GitHub'&&pair?[...new Set(targets)]:[query]
  return {ticket:randomUUID(),catalog,queries}
}
export async function research(chat:ChatSend,offer:SearchOffer,approved:boolean,lookup:Lookup,meter:Meter,signal:AbortSignal,check:()=>void){
  check()
  const sources:Source[]=[]
  let failures=0
  if(approved)for(const term of offer.queries){
    check()
    try{
      const rows=await meter(chat.project,'search',signal,s=>lookup(offer.catalog,term,AbortSignal.any([s,AbortSignal.timeout(12000)])))
      sources.push(...rows)
    }catch(error){
      if(error instanceof ProjectLimit)throw error
      failures++
    }
  }
  check()
  const result:Findings={catalog:offer.catalog,status:!approved?'skipped':failures?(failures===offer.queries.length?'failed':'partial'):sources.length?'found':'empty',sources}
  receipts.set(chat,JSON.stringify(result))
  return result
}
