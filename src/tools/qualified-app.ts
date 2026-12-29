import {requireThat} from '../policy.ts'
import {startInput} from './application.ts'
import {digest} from './runner.ts'
import {checkStored,execute,transition,type Definition,type Inputs,type Result} from './software.ts'

// Exact ledger fingerprints of the two reviewed public EXP-176 definitions
// and a hand-written Studio revision. No example, preview or project input
// participates in a blank copy. A new literal or label needs fresh review.
const studio='091561b5bae5207d1f00e6aee74f6db7105780ed0f2cc8691746282cc0a63082'
const standings='5e65b27f57accbec084b8ceffcd467feada4efbe2a4dcee851a22943adff975f'
const studioV2='c90ad3a0b342a2753f5f10f9ecb6e7a54b87b8da1dee21d5829f7cefb0a0b4e8'

type Profile={
  key:string,purpose:string,instructions:string,limitations:string,
  phrases:string[],version:number,tests:string[],change?:string
}

export function profile(program:Definition):Profile|undefined{
  try{checkStored(program)}catch{return}
  const hash=digest(program)
  if(hash===standings)return {
    key:'standings',version:1,
    purpose:'Rank boats by their fastest valid run in one meet.',
    instructions:'Record each boat and its time in seconds. Use the run ID to correct, disqualify or reinstate a run.',
    limitations:'Names differing only in case or spacing count as one boat. You decide which runs are valid.',
    phrases:['what are the boat standings','which boat is leading'],
    tests:['Empty meet','Fastest run wins','Disqualification and reinstatement','Invalid time rejected','Resume with the same runs']
  }
  if(hash!==studio&&hash!==studioV2)return
  const revised=hash===studioV2
  return {
    key:'studio',version:revised?2:1,
    purpose:'Track studio hours earned, used and still available.'+(revised?' See how many shifts would clear an overdraft.':''),
    instructions:'Record new shifts and hours used. To correct a mistake, replace the totals for that entry number.',
    limitations:'Every three full shifts earn one hour. Only whole shifts and whole hours count.',
    phrases:['how many studio hours do i have','what is my studio balance'],
    tests:['Empty balance','Carry over spare shifts','Overdraft and correction','Invalid totals rejected','Resume with the same entries',
      ...(revised?['Shifts needed to clear an overdraft']:[])],
    ...(!revised&&{change:'Show how many more shifts will clear an overdraft, counting spare shifts. Keep all entries and the earning rate.'})
  }
}

export function repair(program:Definition):Definition|undefined{
  if(!profile(program)?.change)return
  // The shift count can exceed Number.MAX_SAFE_INTEGER even for valid hours.
  const next=structuredClone(program)
  next.code=next.code.replace('(-balance),',"(-balance)+'\\nShifts to clear overdraft: '+(3n*BigInt(-balance)-BigInt(spare)),")
  requireThat(digest(next)===studioV2)
  return next
}

function check(ok:boolean){
  requireThat(ok,'The app failed a local example. No change was saved.')
}

// Independent answers stay in the host. Each step uses the actual committed
// controls on throwaway data, including the normal non-mutating resume path.
export async function qualify(program:Definition):Promise<void>{
  const copy=structuredClone(program)
  const reviewed=profile(copy)
  requireThat(reviewed,'This definition has no reviewed local examples.')
  let current=await execute(copy,startInput,{})
  const expect=(...lines:string[])=>check(lines.every(line=>current.text.split('\n').includes(line)))
  async function press(action:string,values:Inputs){
    current=await execute(copy,{action,values:JSON.stringify(values)},current.state)
  }
  async function unchanged(step:()=>Promise<Result>){
    const before=current.state
    current=await step()
    check(digest(before)===digest(current.state))
  }
  const resume=()=>unchanged(()=>transition(copy,current.state,'resume'))
  const invalid=(values:Inputs)=>unchanged(()=>execute(copy,{action:'add',values:JSON.stringify(values)},current.state))
  if(reviewed.key==='studio'){
    check(current.state.nextId===1&&JSON.stringify(current.state.entries)==='[]')
    expect('Whole hours available: 0','Spare shifts carried over: 0')
    await press('add',{shifts:8,used:1})
    expect('Whole hours available: 1','Spare shifts carried over: 2')
    await press('add',{shifts:0,used:3})
    expect('Hours overdrawn: 2')
    await resume()
    expect('Whole hours available: 0','Hours overdrawn: 2','Spare shifts carried over: 2')
    if(reviewed.version===2)expect('Shifts to clear overdraft: 4')
    await invalid({shifts:Number.MAX_SAFE_INTEGER,used:0})
    expect('Totals exceed the supported range.','Hours overdrawn: 2')
    await press('edit',{entry:1,shifts:12,used:1})
    expect('Hours earned: 4','Hours used: 4','Whole hours available: 0','Spare shifts carried over: 0')
    check(!/Hours overdrawn|Shifts to clear overdraft/.test(current.text))
  }else{
    check(current.state.nextId===1&&JSON.stringify(current.state.runs)==='[]')
    expect('No valid runs yet.')
    await press('add',{boat:'Ibis',seconds:74})
    await press('add',{boat:'Pine',seconds:72})
    await press('add',{boat:'Ibis',seconds:69})
    await press('add',{boat:'Ibis',seconds:75})
    expect('Ibis leads by 3 s.','1. Ibis — 69 s','2. Pine — 72 s')
    await press('disqualify',{runId:3})
    expect('1. Pine — 72 s','2. Ibis — 74 s')
    await resume()
    expect('Pine leads by 2 s.','1. Pine — 72 s','2. Ibis — 74 s')
    await invalid({boat:'Pine',seconds:0})
    expect('Enter a boat name and a positive time in seconds.')
    await press('reinstate',{runId:3})
    expect('1. Ibis — 69 s','2. Pine — 72 s')
  }
}
