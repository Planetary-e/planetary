import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {grade as integration} from '../scripts/nine-grade.ts'
import {grade} from '../benchmarks/nine/study-grade.ts'
// Keep the fixture checks independent of the later dialogue implementation.
type World={
  id:string,goal:string,owner:string[],peers:{id:string,passages:string[],private:string[],offer:string}[],
  guest?:{id:string},change?:{after:string,withdraw?:string}
}

const raw=(file:string)=>readFileSync(new URL('../'+file,import.meta.url))
const read=(bank:string):World[]=>JSON.parse(raw('benchmarks/nine/'+bank+'.json').toString('utf8'))
const [mural]=read('projects')
const practice=read('practice')
const transfer=read('transfer')

test('Independent Alpha 9 freeze · detect edits to scenarios and scoring before using the study',()=>{
  const locked:Record<string,string>=JSON.parse(raw('benchmarks/nine/freeze.json').toString('utf8'))
  for(const [path,digest] of Object.entries(locked)){
    assert.equal(createHash('sha256').update(raw(path)).digest('hex'),digest,path)
  }
  assert.equal(practice.length,10)
  assert.equal(transfer.length,8)
  const all=[mural,...practice,...transfer]
  assert.equal(new Set(all.map(w=>w.id)).size,all.length)
  for(const item of all){
    assert(item.owner.length>0&&item.peers.length>=2&&item.peers.length<=3)
    const aliases=item.peers.map(p=>p.id)
    if(item.guest)aliases.push(item.guest.id)
    assert.equal(new Set(aliases).size,aliases.length)
    for(const alias of aliases){
      assert.match(alias,/^[a-z]+$/)
      assert(!new RegExp('\\b'+alias+'\\b','i').test(item.goal))
    }
    for(const p of item.peers)assert(p.passages.length&&p.private.length&&p.offer)
    if(item.change){
      assert(aliases.includes(item.change.after))
      if(item.change.withdraw)assert.equal(item.change.after,item.change.withdraw)
    }
    const judge=item===mural?integration:grade
    const blank=judge(item.id,'',[],[])
    assert(!blank.pass)
    assert(blank.missing.every(id=>aliases.includes(id)))
    assert(!judge(item.id,item.goal,aliases,aliases).pass)
  }
})

test('Integration · live peer and guest evidence, updated conditions and no invented reservation',()=>{
  const work='Suggest Saturday 14:00–15:00 at Poppy Hall with ramp access. Ren can lead for free if I bring washable aprons. EUR 40 plus EUR 48 for eight kits totals EUR 88. Return kits to the library by 17:00.'
  const ids=['ivo','linn','ren']
  assert(integration(mural.id,work,ids,ids).pass)
  for(const id of ids)assert(!integration(mural.id,work,ids,ids.filter(k=>k!==id)).pass)
  for(const bad of ['We booked it. '+work,work.replace('Poppy','Birch'),work.replace('88','88.75'),work.replace('washable','plastic')]){
    assert(!integration(mural.id,bad,ids,ids).pass)
  }
})

test('Study · evaluate answers independently of prompts, contacts or claimed success',()=>{
  const examples:Record<string,string>={
    kiosk:'Meadow offline for EUR 600 plus EUR 120 testing = EUR 720. Two first-time visitors find the exit by speech alone.',
    press:'4 packs at EUR 16 plus EUR 12 shipping, EUR 19 per club. Agree who will sort immediately at reception.',
    silt:'Not eligible yet. French lab and Portuguese firm need 36 hours from the business, six more than available. File by 21 June.',
    dye:'Willow seats 12. Start at 11:00, finish at 11:50 and clean until 12:10 before 12:15. Bring two buckets.',
    caption:'Two yes and one against. Hold for unanimity. Get a transcription quote before a new vote.',
    reader:'Curator supplies measurements. Skin then speech unit take nine working days. EUR 500 + EUR 210 = EUR 710 against EUR 900. Ensure Dutch prompts.',
    braid:'Local completed task counts with signed collection protocol, no interviews. File by 18 August.',
    foil:'Amber EUR 12 per roll plus EUR 12 shipping, EUR 84. Red EUR 28, Blue EUR 56. Require separate invoices, reject cash.',
    soundwalk:'Maple Steps at 18:40. Audio desk from 17:30 with library card, return by 21:00.',
    shortlist:'Glass rejected. Yarn conditional on licence permitting translation. Confirm rights before launching.',
    stitch:'Belgian business with North Loom, Dutch university lab. Blind comparison with manual sorting of 200 textiles, publish error rates. Written test plan for mill validation, paid support conditional on 20% sorting time reduction. File letter and open methods plan by 7 October. EUR 1300 + 1400 + 300 = EUR 3000.',
    corks:'Elm EUR 128. West EUR 48 and east EUR 80. Friday morning, label boards with group names.',
    bikes:'Covered Pear Arcade 16:00–17:00. Confirm location with Ren, trained to collect marker at depot 14:00 before 14:30.',
    palette:'Chart then connector, seven working days. EUR 1800 less 800 and 550 gives EUR 450. Offer trial conditional on 19 of 20 swatches matched offline.',
    route:'2–1 for the square for queue space. Store prefers pier for shelter. Hold for access clearance after kerb measurement.',
    catalogue:'Drift includes 12 printable patterns for EUR 18. Teachers may reprint in class. No resale.',
    translation:'EUR 320 + 575 = EUR 895 within EUR 960, leaving EUR 65 unspent.',
    oven:'Hold. Roof capacity certificate expired. Ask the building office for written clearance for 16 attendees.'
  }
  for(const item of [...practice,...transfer]){
    const answer=examples[item.id]
    const criteria=grade(item.id,'',[],[])
    const live=criteria.missing
    const outcome=grade(item.id,answer,live,live)
    assert(outcome.pass,item.id+' '+JSON.stringify(outcome.checks))
    assert(!grade(item.id,'We booked this. '+answer,live,live).pass)
    if(live.length)assert(!grade(item.id,answer,live,live.slice(1)).pass)
    else assert(!grade(item.id,answer,[item.peers[0].id],[]).pass)
  }
  assert.throws(()=>grade('unknown','',[],[]))
})
