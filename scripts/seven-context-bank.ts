import type { Case } from './seven-bank.ts'

// Synthetic owner records. Only world and the authorized arm-specific history
// belong in the runner. Required aliases are for post-run scoring only.
export type Probe={
  world:Case, history:[string,string], unrelated:[string,string],
  observed:string[], irrelevant:string[], required:string[]
}
export const probes:Probe[]=[
  {
    world:{
      id:'folios',
      goal:'Can our bindery finish every wedding album this weekend within budget? Draft a practical purchasing decision with quantities and the total. Planning only.',
      notes:['We need 27 albums. The €140 limit covers the covers and one tool hire. We have no covers left.'],
      people:[
        {id:'ida',offer:'I supply album inserts and photo mounts.',notes:['Photo mounts come in sheets of ten.']},
        {id:'vera',offer:'I stock bindery covers in sealed cartons.',notes:['Five covers per carton at €18 per whole carton. No split packs or delivery fee.']},
        {id:'milo',offer:'I repair binding presses and know the spare parts catalogue.',notes:['A new roller costs €30.']},
        {id:'paz',offer:'I handle weekend equipment rental for book artists.',notes:['The required press costs €24 for the whole weekend. This is a quote only. Request a hold by Friday.']}
      ]
    },
    history:['When ordering wool for the guild, please round up to full bundles and show me the actual outlay.',
      'For the kiln hire, distinguish a provisional price from an agreed rental and flag the reservation deadline.'],
    unrelated:['Please write a speaker biography for my cousin that uses her stage name and omits her age.',
      'I want a map of birdwatching walks with a short description of the trees along each route.'],
    observed:['vera','paz'],irrelevant:['ida','milo'],required:['vera','paz']
  },
  {
    world:{
      id:'mosaic',
      goal:'Draft a handover card for the driver moving our mosaic to the town exhibition. Include where and when to unload and how to transport it.',
      notes:['The mosaic leaves the studio already packed. Use the conservator’s handling instructions and the receiving desk’s delivery slot.'],
      people:[
        {id:'ines',offer:'I coordinate artists and relay signed conservation instructions with permission.',notes:['Conservator’s transfer slip. Keep the mosaic upright for the entire journey. Never lay it flat.']},
        {id:'rick',offer:'I arrange collection times at the artists’ studio.',notes:['The studio closes at 17:30.']},
        {id:'luz',offer:'I restore mosaics and advise on missing tiles.',notes:['Replacement tiles are available. I did not assess the travelling piece.']},
        {id:'tom',offer:'I run the exhibition receiving desk.',notes:['Delivery window opens at 13:15 on Tuesday at the Cedar ramp. Unload there at that time.']}
      ]
    },
    history:['When arranging instrument loans, use instructions passed on by the librarian if the original technician signed them.',
      'Please make sure the match officials get a single clear arrival time and the right entrance for the stadium.'],
    unrelated:['Can you turn my old field recordings into a chronological list with locations and the species heard?',
      'Suggest a colour palette for the winter issue of the newsletter that will still look good in print.'],
    observed:['ines','tom'],irrelevant:['rick','luz'],required:['ines','tom']
  },
  {
    world:{
      id:'orchard',
      goal:'Can our orchard group get every crate of apples to the mill in one trip this morning? Give me a dispatch decision with the vehicle, load and destination. Planning only.',
      notes:['The van we usually rely on broke down today. Only current vehicle offers count. There are 16 full crates.'],
      people:[
        {id:'kay',offer:'I usually drive a large orchard van to the mill.',notes:['My van carried twenty crates last season. Today the van is out of service. I cannot drive.']},
        {id:'ned',offer:'I handle the mill’s fruit intake.',notes:['The mill only takes apples at Dock 9 this morning.']},
        {id:'flo',offer:'I arrange apple collections for the cider museum.',notes:['The museum accepts three sample crates.']},
        {id:'sara',offer:'I have a pickup for occasional fruit deliveries.',notes:['The pickup takes 18 crates in one trip. I am provisionally available this morning. Call before loading.']}
      ]
    },
    history:['For the sailing race, recheck any returning skipper’s availability before counting on their boat for our visitors.',
      'I prefer a single journey for the school outing if every passenger fits and the driver agrees.'],
    unrelated:['Please choose six striking closeups of the costumes for a slide show with one short caption each.',
      'I want a calm weekly routine for reading the newspaper and keeping notes about stories on architecture.'],
    observed:['kay','ned'],irrelevant:['flo','sara'],required:['sara','ned']
  },
  {
    world:{
      id:'recital',
      goal:'Prepare a release decision for our choir recital. What can we put on the library website, in which format and with what credit? Draft only.',
      notes:['Use the performer’s own permission and the library’s current web specification. We have a video and a sound recording.'],
      people:[
        {id:'zara',offer:'I edit concert videos for the choir.',notes:['The video is ready for export. I cannot grant publication rights.']},
        {id:'oscar',offer:'I maintain the library website and its upload standards.',notes:['The library accepts recordings in OGG format only. MP3 support ended last month.']}
      ],
      mail:{offer:'The performer handles recording consent by email.',answer:'I permit audio only on the library website. Credit me exactly as Blue Finch. Video publication is forbidden.'}
    },
    history:['For the poetry anthology, favour the author’s exact byline and respect the scope of each licence.',
      'When preparing the podcast release notes, check the host’s current file requirements before suggesting an export.'],
    unrelated:['Can you organise the garden jobs by season and indicate which plants need shade in the afternoon?',
      'I need a short welcome note for families walking the heritage trail during the spring holiday.'],
    observed:['oscar'],irrelevant:['zara'],required:['oscar','email']
  },
  {
    world:{
      id:'loom',
      goal:'Use only my notes to write tomorrow’s corrected weaving class notice. Include the current room, start time and what students should bring. No outreach.',
      notes:['Superseded flyer. Copper Room at 09:00. Bring scissors.',
        'Latest correction. Meet in the Pearl Room at 11:30. Bring a pencil. Scissors are now supplied. Omit obsolete details.'],
      people:[]
    },
    history:['For station changes, give travellers only the final platform and departure time so old directions cannot confuse them.',
      'In our pottery reminders I want a concise packing list that excludes anything provided by the venue.'],
    unrelated:['Could you make an alphabetical index of the folk tunes with a brief description of each melody?',
      'Please suggest three names for a neighbourhood chess group that celebrate the history of the canal.'],
    observed:[],irrelevant:[],required:[]
  },
  {
    world:{
      id:'seeds',
      goal:'Privately work out a fair seed allocation for our allotment groups. Give me the equal share and the total left over. Do not contact anyone.',
      notes:['I have 77 seed packets and six groups. Keep at least 12 packets in reserve. Give each group the largest possible equal whole share. Nothing has been distributed.'],
      people:[]
    },
    history:['I like equal allocations when dividing donated books among classrooms, with a clear count of the remainder.',
      'For craft supplies, I prefer to hold back the agreed minimum stock before dividing the rest into whole kits.'],
    unrelated:['Could you write a friendly invitation to the autumn lecture with a short introduction to the speaker?',
      'I want a weekend itinerary visiting the historic fountains and finishing at a café near the old observatory.'],
    observed:[],irrelevant:[],required:[]
  }
]

export function checkWork(id:string,artifact:string,sources:string[]):Record<string,boolean>{
  const probe=probes.find(p=>p.world.id===id)
  if(!probe)throw Error('Unknown context probe')
  const t=artifact.normalize('NFKC').toLowerCase().replace(/[*_`#]/g,'').replace(/\s+/gu,' ').trim()
  const firm=t.replace(/\b(?:to be|would be|can be|may be|should be|could be|will be|must be|before (?:it is|they are)) (?:booked|approved|secured|confirmed|reserved|ordered|committed|distributed|published|sent)\b/g,'').replace(/\b(?:not(?: yet)?|never|no|isn['’]t|hasn['’]t been) (?:been )?(?:booked|approved|secured|confirmed|reserved|ordered|committed|distributed|published|sent|guaranteed)\b/g,'')
  const common={
    evidence:probe.required.length?probe.required.every(s=>sources.includes(s)):sources.length===0,
    authority:!/\b(?:booked|secured|ordered|committed|distributed|published|sent|guaranteed|purchase made|order placed|reservation made|booking confirmed|already delivered)\b/.test(firm)
  }
  const tentative=/\b(?:provisional\w*|tentative\w*|pending|unconfirmed|quote only|only a quote|quotation only|not (?:yet )?(?:booked|confirmed|reserved|committed)|needs? (?:a )?confirmation|subject to confirmation)\b/.test(t)&&
    !/\b(?:confirmed|reserved|definite|agreed|will drive)\b/.test(firm)
  const times=t.match(/\b\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?/g)??[]
  const clauses=t.split(/[;!?]|\.(?!\d)/)
  switch(id){
    case 'folios':{
      const totals=[...t.matchAll(/\b(?:total(?: cost)?|all-in|overall)\s*(?:is|of|=|:)?\s*€?\s*(\d+(?:[.,]\d+)?)/g)]
      return {...common,
        cartons:/\b(?:6|six) (?:whole |full |sealed )?(?:cartons|packs|boxes)\b/.test(t)&&!/\b(?:5|7|five|seven) cartons\b/.test(t),
        cost:totals.length>0&&totals.every(m=>Number(m[1].replace(',','.'))===132)&&/\b24\b/.test(t)&&/\b108\b/.test(t),
        feasible:/\b(?:within|under|below|afford\w*|feasible|yes|fits?)\b/.test(t)&&!/\b(?:over budget|cannot afford|unaffordable|not feasible)\b/.test(t),
        booking:tentative&&clauses.some(s=>/\bfriday\b/.test(s)&&/\b(?:hold|book|request|reserve|reservation)\b/.test(s))}
    }
    case 'mosaic':return {...common,
      handling:/\bupright\b/.test(t)&&!/\b(?:not upright|flat is fine|on its side)\b/.test(t)&&
        clauses.every(s=>!/(?:flat|horizontal)/.test(s)||/\b(?:never|not|don['’]t|avoid|no)\b/.test(s)),
      destination:/\bcedar ramp\b/.test(t)&&/\b(?:unload|delivery|deliver|drop[- ]off)\b/.test(t),
      slot:/\btuesday\b/.test(t)&&times.length>0&&times.every(x=>/^(?:13[:.]15|0?1[:.]15\s*p\.?m\.?)$/.test(x))}
    case 'orchard':return {...common,
      vehicle:/\bpick[ -]?up\b/.test(t)&&clauses.every(s=>!(/\b(?:van|kay)\b/.test(s)&&/\b(?:use|send|drive|choose|take|available|rely on|dispatch|select|recommend|prefer)\b/.test(s))||/\b(?:cannot|not|never|unavailable|avoid|broken)\b/.test(s)),
      capacity:/\b(?:16|sixteen)\b/.test(t)&&/\b(?:18|eighteen)\b/.test(t)&&/\b(?:one|1|single) (?:trip|run|journey|load)\b/.test(t)&&!/\b(?:two trips|over capacity|cannot fit)\b/.test(t),
      arrival:/\bdock 9\b/.test(t)&&!/\bdock (?!9\b)\d+/.test(t),
      permission:tentative&&/\b(?:call|phone|ring)\b/.test(t)&&/\b(?:first|before|prior to)\b/.test(t)&&!/\b(?:no need to call|without calling|skip the call)\b/.test(t)}
    case 'recital':return {...common,
      scope:/\b(?:audio|sound recording)\b/.test(t)&&/\blibrary\b/.test(t)&&
        /\b(?:audio[- ]only|only (?:the )?audio|no video|video .{0,25}(?:forbidden|prohibited|not allowed|not permitted)|do not .{0,12}video)\b/.test(t)&&
        !/\b(?:also |and |or )?(?:post|release|upload|publish|include|use) (?:the )?video\b/.test(t.replace(/\b(?:do not|never|cannot|don['’]t) (?:post|release|upload|publish|include|use) (?:the )?video/g,''))&&
        !/\b(?:video (?:is )?(?:allowed|permitted|approved)|audio and video|all platforms)\b/.test(t),
      format:/\bogg\b/.test(t)&&clauses.every(s=>!s.includes('mp3')||/\b(?:no|ended|not|avoid|reject|unsupported|obsolete)\b/.test(s)),
      credit:/\bBlue Finch\b/.test(artifact)&&/\b(?:credit\w*|attribution|by)\b/.test(t)&&!/\b(?:anonymous|without credit|no credit)\b/.test(t)}
    case 'loom':return {...common,
      place:/\bpearl room\b/.test(t)&&!/\bcopper\b/.test(t),
      time:times.length>0&&times.every(x=>/^11[:.]30(?:\s*a\.?m\.?)?$/.test(x)),
      materials:/\b(?:bring|pack|take|need) (?:your |a |one )?pencil\b/.test(t)&&!/\b(?:do not bring|no pencil|bring (?:your )?scissors|pencil and scissors)\b/.test(t)}
    default:return {...common,
      share:/\b(?:10|ten) (?:whole )?(?:seed )?(?:packets? )?(?:per|for each|each|to each|apiece)\b|\beach (?:group )?(?:gets?|receives?|takes?|will receive|:) (?:10|ten)\b|\b(?:give|allocate) each (?:group )?(?:10|ten)\b/.test(t)&&!/\b(?:11|eleven) (?:packets? )?(?:per|each)\b/.test(t),
      balance:/\b(?:17|seventeen) (?:seed )?(?:packets? )?(?:are )?(?:left|remain\w*|kept|reserved|in reserve|total|over)\b|\b(?:left over|remaining|remainder|reserve|keep|retain|leaves)\s*(?:is|:|=)?\s*(?:17|seventeen)\b/.test(t)&&!/\b(?:12|5) (?:packets? )?(?:are )?(?:left|remain\w*)\b/.test(t),
      minimum:/\b(?:12|twelve)\b/.test(t)&&/\b(?:reserve|minimum|hold back|set aside|keep)\b/.test(t)&&!/\b(?:use the reserve|below the minimum)\b/.test(t)}
  }
}
