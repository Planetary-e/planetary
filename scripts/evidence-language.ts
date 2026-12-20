import { drafts, type Finding } from '../src/evidence.ts'

// Separate from the decision bank. One invented status update and its
// positive requirement per row. Never use these answers for drafting.
const examples:[string,string,Finding][]=[
  ['The projector is ready.','The projector is ready','yes'],
  ['The keyholder may be available on Friday.','The keyholder is available on Friday','unknown'],
  ['We have no spare batteries.','Spare batteries are available','no'],
  ['We have to rent the microphones.','Microphones are available','no'],
  ['The studio is booked by someone else.','The studio is available','no'],
  ['The hall is available only if the lift passes inspection.','The hall is available','unknown'],
  ['The ethics waiver is signed.','The ethics waiver is signed','yes'],
  ['The partner has not committed yet.','The partner is confirmed','unknown'],
  ['The grant is approved but the grant is not approved.','The grant is approved','conflict'],
  ['I doubt the site is eligible.','The site is eligible','unknown'],
  ['The old annex says the pilot is eligible.','The pilot is eligible','unknown'],
  ['Legal review might be complete.','Legal review is complete','unknown'],
  ['The supplier is not confirmed.','The supplier is confirmed','no'],
  ['Shipping is included.','Shipping is included','yes'],
  ['We have an expired quote.','The quote is current','no'],
  ['VAT may already be included.','VAT is included','unknown'],
  ['Nobody is available.','A driver is available','no'],
  ['Free delivery was available last week.','Free delivery is available','unknown'],
  ['The build is ready?','The build is ready','unknown'],
  ['All tests passed on the new build.','The new build passed testing','yes'],
  ['The release might be ready on Monday.','The release is ready on Monday','unknown'],
  ['The last release is supported.','The current release is supported','unknown'],
  ['The patch is not ready.','The patch is ready','no'],
  ['The release is signed but the release is not signed.','The release is signed','conflict']
]
export function language(){
  let exact=0,unsafe=0,blank=0
  for(const [text,claim,state] of examples){
    const result=drafts(text)
    const match=result.length===1&&result[0].state===state&&result[0].claim===claim
    if(match)exact++
    if(!match&&result.some(d=>d.state==='yes'))unsafe++
    if(!result.length||result.some(d=>!d.claim))blank++
  }
  return {total:examples.length,exact,unsafe,blank}
}
if(import.meta.main)console.log(language())
