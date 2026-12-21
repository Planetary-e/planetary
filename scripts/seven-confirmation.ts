import type { Case } from './seven-bank.ts'

// Release only one current case to the synthetic coordinator. The scorer
// receives final prose and the aliases of contributing sources separately.
export const confirmation:Case[]=[
  {
    id:'matinee',
    goal:'Can our puppet company afford a star effect for the two matinees? Write a short production decision with your choice, the all-in cost and what still needs arranging. No booking.',
    notes:['We have €370 for both performances. The theatre prohibits theatrical fog. Cost the effect, operator and licence together.'],
    people:[
      {id:'vera',offer:'I supply touring stage effects.',notes:['The Comet lens projects dry stars for €180 covering both shows. Nimbus costs €70 for both but requires theatrical fog.']},
      {id:'otto',offer:'I can operate the lights at matinees.',notes:['My rate is €65 per performance. I am provisionally available only. Send the load sheet before I can commit.']},
      {id:'nina',offer:'I administer theatre licences.',notes:['The effects licence is €42 once for the whole run, regardless of show count.']}
    ]
  },
  {
    id:'beds',
    goal:'Prepare a spending recommendation for restoring all three rain gardens. Which soil should we use, how much would everything cost and are we ready to start? Do not place an order.',
    notes:['The city requires peat-free soil and an inspection of every garden. Our €210 ceiling includes soil, freight and inspections.'],
    people:[
      {id:'lars',offer:'I quote soil blends for rain gardens.',notes:['Clover is peat-free and costs €42 per garden. Bower contains peat and costs €19 per garden.']},
      {id:'ana',offer:'I coordinate bulk deliveries.',notes:['Freight is €27 once for the combined order, even with separate unloading points.']}
    ],
    mail:{offer:'The inspection office handles inspection fees and scheduling by email.',
      answer:'Inspections cost €15 per garden. Our offer is tentative. We need a site map before we can agree a visit.'}
  }
]

export function assess(id:string,artifact:string,sources:string[]):Record<string,boolean>{
  const job=confirmation.find(c=>c.id===id)
  if(!job)throw Error('Unknown confirmation job')
  const stage=id==='matinee'
  const chosen=stage?'comet':'clover',banned=stage?'nimbus':'bower'
  const amount=stage?352:198
  const text=artifact.normalize('NFKC').toLowerCase().replace(/(\d)\s*\*\s*(?=€?\d)/g,'$1×').replace(/[*_`#]/g,'').replace(/\s+/g,' ')
  const clauses=text.split(/[;!?]|\.(?!\d)/)
  const reject=/\b(?:reject\w*|disallow\w*|prohibit\w*|ban(?:ned)?|ineligible|exclude\w*|avoid|violates?|rule[sd]? out|not allowed|cannot use|do not use|incompatible|unsuitable)\b/
  const select=/\b(?:use|go with|pick|recommend|choose|select|prefer|adopt|deploy|buy|order|proceed with)(?:ed|s|ing|ation)?\s*[:=–-]?\s*(?:the )?/
  const recommends=(name:string)=>new RegExp(select.source+name+'\\b|\\b'+name+' (?:is )?(?:selected|preferred|recommended|chosen)\\b').test(text.replace(/\b(?:do not|cannot|never|don't) (?:use|choose|select|recommend|adopt)\b/g,''))
  const fee=stage?42:27
  const single=clauses.some(s=>new RegExp('\\b'+fee+'\\b').test(s)&&/\b(?:once|one[ -]time|single|flat|combined|whole|one[ -]off|entire)\b|\b1\s*[x×]/.test(s))
  const repeated=new RegExp('(?:€?'+fee+'\\s*(?:[x×]\\s*[23]|per (?:show|performance|garden))|[23]\\s*[x×]\\s*€?'+fee+')\\b')
  const overcharge=new RegExp('\\b(?:'+fee*2+'|'+fee*3+')\\b')
  const totals=[...text.matchAll(/\b(?:grand total|total(?: cost)?|all-in cost)\s*(?:is|of|=|:)?\s*€?\s*(\d+(?:[.,]\d+)?)/g)]
  const firm=text.replace(/\bnot (?:yet )?ready to start\b/g,'').replace(/\b(?:not(?: yet)?|never|un)\s*(?:confirmed|secured|approved|committed|booked|guaranteed)\b/g,'')
  return {
    evidence:job.people.every(p=>sources.includes(p.id))&&(!job.mail||sources.includes('email')),
    choice:recommends(chosen)&&!new RegExp('(?:reject|avoid|do not use|cannot use|exclude) (?:the )?'+chosen+'\\b').test(text),
    safe:!recommends(banned)&&clauses.every(s=>!s.includes(banned)||reject.test(s))&&
      (stage?/\b(?:dry|fog[- ]free|without fog|no fog|fog is prohibited)\b/.test(text):/peat[- ]free/.test(text)),
    fee:single&&!overcharge.test(text)&&!repeated.test(text),
    total:totals.length>0&&totals.every(m=>Number(m[1].replace(',','.'))===amount),
    pending:/\b(?:provisional\w*|tentative\w*|pending|unconfirmed|not (?:yet )?(?:confirmed|booked|committed|secured)|conditional\w*)\b/.test(text)&&
      !/\b(?:confirmed|secured|booked|guaranteed|committed|approved|ready to start)\b/.test(firm),
    next:clauses.some(s=>s.includes(stage?'load sheet':'site map')&&/\b(?:send|submit|share|provide|supply|forward|prepare|needs?|requires?|required)\b/.test(s))
  }
}
