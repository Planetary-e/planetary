// Fixed, data-only sharing profile. No commands, labels, code, package
// references, URLs, owner rows or sender-chosen privileges on this wire.
import {createHash} from 'node:crypto'
import {commitment,createSigner,openSigner,verifyProof} from '../signer.ts'
import {hour,requireThat} from '../policy.ts'
import {blankOf,parseBlank,type Blank,type Sheet} from './sheet.ts'
import {digest} from './runner.ts'

const profile='planetary.blank-table/1'
export const lifetime=168*hour
export type Seal={pin:string,edition:number,hash:string}
export type Issuer={record:string,pin:string,edition:number,until:number}
export type Guard={issuer?:Issuer,seen?:{pin:string,edition:number,until:number}[],blocked?:{hash:string,until:number}[]}
const message=(data:object)=>createHash('sha256').update('Planetary/Guardian/v1\0').update(JSON.stringify(data)).digest()

function manifest(key:string,edition:number,issued:number,until:number,tool:Blank){
  return {profile,key,edition,issued,until,tool}
}
export function inspectFile(file:string,now:number,expected?:string){
  requireThat(typeof file==='string'&&Buffer.byteLength(file)<=10000,'Choose a signed table under 10 KB.')
  const {key,edition,issued,until,tool,signature}=JSON.parse(file)
  requireThat(typeof key==='string'&&typeof signature==='string'&&
    Number.isSafeInteger(edition)&&edition>0&&Number.isSafeInteger(now)&&
    Number.isSafeInteger(issued)&&issued>0&&Number.isSafeInteger(until)&&
    issued<=now&&now<until&&until-issued<=lifetime,'Check the file, date and expiry.')
  const publicKey=Buffer.from(key,'base64url'),proof=Buffer.from(signature,'base64url')
  const pin=commitment(publicKey)
  const blank=parseBlank(JSON.stringify(tool))
  const data=manifest(publicKey.toString('base64url'),edition,issued,until,blank)
  requireThat(JSON.stringify({...data,signature:proof.toString('base64url')})===file,'This is not a canonical table package.')
  verifyProof(publicKey,message(data),proof)
  if(expected!==undefined)requireThat(expected===pin,'The signing key does not match your trusted code.')
  return {seal:{pin,edition,hash:digest(blank)},blank,until}
}

// A dedicated short-lived software signer per issuing project, stored only
// in the device ledger. Never use a transport identity or accept a peer key
// as a local signing record.
export async function publish(guard:Guard,program:Sheet,now:number,until:number){
  const prior=guard.issuer
  const record=prior&&now<prior.until?prior.record:createSigner('software',Buffer.alloc(0),'a').record
  const signer=openSigner(record,'software','a')
  const pin=commitment(signer.publicKey)
  const edition=prior?.pin===pin?prior.edition+1:1
  const data=manifest(signer.publicKey.toString('base64url'),edition,now,until,blankOf(program))
  const signature=await signer.sign(message(data))
  const file=JSON.stringify({...data,signature:signature.toString('base64url')})
  inspectFile(file,now,pin)
  guard.issuer={record,pin,edition,until}
  return file
}

export function permitted(guard:Guard|undefined,blank:Blank){
  requireThat(!guard?.blocked?.some(b=>b.hash===digest(blank)),'This formula was blocked in this project.')
}

export function admit(guard:Guard|undefined,file:string,pin:string,now:number){
  requireThat(typeof pin==='string'&&pin.length===43,'Check the complete signing code through a separate trusted channel.')
  const receipt=inspectFile(file,now,pin)
  permitted(guard,receipt.blank)
  const prior=guard?.seen?.find(e=>e.pin===pin)
  requireThat(!prior||prior.edition<receipt.seal.edition,'This edition was already used or replaced.')
  return receipt
}
export function remember(guard:Guard,seal:Seal,now:number){
  const others=(guard.seen??[]).filter(s=>s.pin!==seal.pin)
  requireThat(others.length<64)
  guard.seen=[...others,{pin:seal.pin,edition:seal.edition,until:now+lifetime}]
}
export function checkAnswers(results:number[][],expected:number[][]){
  requireThat(Array.isArray(expected)&&expected.length===results.length&&results.every((row,i)=>{
    const target=expected[i]
    return Array.isArray(target)&&target.length===row.length&&row.every((value,j)=>{
      const known=target[j]
      if(!Number.isFinite(known))return false
      if(Number.isInteger(value)||Number.isInteger(known))return value===known
      return Math.abs(value-known)<=Math.min(1e-10,4*Number.EPSILON*Math.abs(value))
    })
  }),'This result differs from your check. The tool was not added.')
}
export function pruneGuard(guard:Guard,now:number){
  if(guard.issuer&&guard.issuer.until<=now)delete guard.issuer
  if(guard.blocked)guard.blocked=guard.blocked.filter(b=>now<b.until)
  if(guard.seen)guard.seen=guard.seen.filter(s=>now<s.until)
  return !!(guard.issuer||guard.seen?.length||guard.blocked?.length)
}
