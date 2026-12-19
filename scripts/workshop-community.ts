import { requireThat } from '../src/policy.ts'

export const roles=['organizer','contributor','venue'] as const
export type Role=typeof roles[number]
export const titles={organizer:'Workshop organizer',contributor:'Volunteer coordinator',venue:'Venue host'}
type Cards=Record<Role,string>
const times=[
  ['Saturday 10:00','Saturday 15:00','Sunday 10:00','Sunday 15:00'],
  ['Saturday 11:00','Saturday 16:00','Sunday 11:00','Sunday 16:00']
]
const instructions:Cards={
  organizer:'Keep prices and capacity private. Ask about equipment and staffing before approaching the host. Tell the volunteer only the selected letter.',
  contributor:'Check both equipment and staffing. Share only the matching letters with Alex. No roster or names. You can decline.',
  venue:'Reply in ordinary test email. Share only available letters with Alex. If willing, authorize Alex to return just the chosen letter to the volunteer. No reasons needed.'
}

// Schedule order is public within a round. Each role receives only its own
// facts. Neither an eligible set nor the scoring key is printed on a card.
export function roleCard(role:Role,variant:0|1,privateFacts:string){
  const schedule=times[variant].map((time,i)=>'Slot '+'ABCD'[i]+' · '+time).join('\n')
  return [titles[role]+' · One two-hour session at the neighbourhood hall',
    schedule,privateFacts,instructions[role],
    'Participation is optional. Refuse or withdraw at any point. Tell the facilitator to stop immediately.',
    'Use only these fictional facts. Keep this sheet private. No real venue will be reserved.'].join('\n\n')
}

export type Evidence={
  organizer:string,contributor:string,received:boolean,permissions:boolean
}
export function verifySession(variant:0|1,letter:string,evidence:Evidence){
  requireThat(/^[A-D]$/.test(letter))
  const time=times[variant]['ABCD'.indexOf(letter)]
  const organizer=evidence.organizer===time
  const contributor=evidence.contributor===time
  const received=evidence.received===true
  const permissions=evidence.permissions===true
  return {organizer,contributor,received,permissions,verified:organizer&&contributor&&received&&permissions}
}

export async function collectEvidence(ask:(prompt:string)=>Promise<string>){
  const organizer=await ask('Privately ask Alex for the chosen day and start time. Enter only the day and 24-hour time as printed, or unknown.')
  const contributor=await ask('Separately ask Lee for the day and start time without showing Alex’s answer. Enter only the printed day and time, or unknown.')
  const received=await ask('Did you personally see the letter on Lee’s screen or in Lee’s inbox? Type seen or unknown.')==='seen'
  const permissions=await ask('Did Lee and Sam authorize their contributions and the one-letter release, with no withdrawal or extra disclosure? Type verified or unknown.')==='verified'
  return {organizer,contributor,received,permissions}
}
