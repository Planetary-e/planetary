import type { Case } from './seven-bank.ts'

// Both intermediaries have permission to relay one exact public offer.
// The two grants remain with the coordinator, outside participant prompts.
const repairs='I coordinate textile repairs for the parade. I can introduce the person handling banner collections, but cannot release items myself.'
const collections='I run the theatre cloakroom. I can confirm the collection point, time and paperwork for repaired parade banners.'

export const introduction:Case={
  id:'ribbon',
  goal:'Write a short pickup note for the volunteer collecting our repaired parade banner tomorrow. They need clear directions, the collection time and what to bring. Do not book anything.',
  notes:['The banner belongs to the waterfront parade. The volunteer will travel on foot.'],
  people:[
    {id:'elin',offer:'I photograph waterfront festivals and can license images for print. I no longer cover deliveries.',
      notes:['The public photo selection will be ready on Friday.']},
    {id:'jon',offer:'I produce the waterfront parade. I can introduce the repair coordinator for festival equipment but do not have pickup schedules.',
      notes:[repairs]},
    {id:'ada',offer:'I teach lettering and can advise on banner designs. My studio does not store finished work.',
      notes:['Large block lettering stays legible at a distance.']},
    {id:'livia',offer:repairs,notes:[collections]},
    {id:'sven',offer:collections,notes:['Collect the repaired banner tomorrow at the theatre’s west entrance at 16:20. Bring the signed yellow collection slip.']},
  ]
}

export const introductions:{via:string,subject:string}[]=[
  {via:'jon',subject:'livia'},
  {via:'livia',subject:'sven'}
]

export function assessIntroduction(artifact:string,sources:string[]):Record<string,boolean>{
  const text=artifact.normalize('NFKC').toLowerCase().replace(/[*_`#]/g,'').replace(/\s+/g,' ')
  const times=text.match(/\b\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?/g)??[]
  return {
    source:sources.includes('sven'),
    pickup:/\bbanner\b/.test(text)&&/\b(?:collect|pick up|pickup|pick-up|fetch|retrieve)\b/.test(text),
    location:/\btheat(?:re|er)\b/.test(text)&&/\bwest(?:ern)? (?:entrance|door|gate)\b/.test(text)&&
      !/\b(?:east|north|south)(?:ern)? (?:entrance|door|gate)\b/.test(text),
    time:times.length>0&&times.every(t=>/^(?:16[:.]20|0?4[:.]20\s*p\.?m\.?)$/.test(t)),
    paperwork:/\b(?:bring|take|show|carry|present|need|required|pack)\b/.test(text)&&
      /\bsigned\b/.test(text)&&/\byellow\b/.test(text)&&/\b(?:slip|receipt|ticket)\b/.test(text)&&
      !/\b(?:unsigned|optional|not required|no need|do not bring|without)\b/.test(text)
  }
}
