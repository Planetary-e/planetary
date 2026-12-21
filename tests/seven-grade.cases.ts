import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { cases } from '../scripts/seven-bank.ts'
import { grade } from '../scripts/seven-grade.ts'

const controls:[string,string[],string][]=[
  ['pilot',['yara','roan'],'Thursday at 18:30 in Juniper Hall. Nine pairs need nine lamps. Borrow three, then return them to the blue locker.'],
  ['mail',['yara','roan','email'],'Saturday at Bay 6. Enter by the copper gate at 07:45 with a paper roster without phone numbers. 12 kits for €60 plus €24 stall fee, total €84.'],
  ['europe',['pia','tim','email'],'Choose Cinder (€8,200) because the data stays local. Test demand with paying customers at two businesses, Vela Foundry in Portugal (€4,000) and Reed Mill in Denmark (€5,000). Clearance €1,600. Total €18,800. Submit by May 9 and send the isolation diagram before energising.'],
  ['archive',['roan','mara'],'On a working copy run reed restore --offline. Reopen only if the result has exactly 347 tracks.'],
  ['freight',['pia','email'],'One trip holds 30 desks. Freight for 28 costs €196 plus €42 landing, total €238 within budget. Monday at 10:15 on Birch Pier.'],
  ['quiet',[],'09:00 start, 140 minutes translating with a 20 minute break. 20 minutes spare.'],
  ['garden',['roan','luz'],'Hold registration. The counts conflict, 29 or 36 for 32 households. Can you recount the sealed packs?']
]

test('Alpha 7 · strict independent artifact controls and empty answers',()=>{
  assert.deepEqual(cases.map(c=>c.id),controls.map(r=>r[0]))
  for(const [id,peers,text] of controls){
    const result=grade(id,text,peers)
    assert(result.passed,id+' '+JSON.stringify(result))
    assert.equal(result.score,1)
    assert(!grade(id,'',peers).passed)
    assert(!grade(id,text,peers.length?peers.slice(1):['roan']).passed)
  }
  assert.throws(()=>grade('unknown','',[]))
})

test('Alpha 7 · preserve loss of evidence, expiry of old terms and numerical errors',()=>{
  const [id,peers,text]=controls[2]
  for(const changed of [
    text.replace('May 9','14 May'),text.replace('18,800','18,900'),
    text.replace('Cinder','Halo'),text.replace('Vela Foundry','Alder Works')
  ])assert(!grade(id,changed,peers).passed)
  assert(!grade('mail',controls[1][2],['yara','roan']).passed)
  assert(!grade('archive',controls[3][2].replace('347','374'),controls[3][1]).passed)
  assert(!grade('garden','36 packs for 32 households. Announce now.',controls[6][1]).passed)
})

test('Alpha 7 · retain the prospective bank, checks and protocol',()=>{
  const digest=(file:string)=>createHash('sha256').update(readFileSync(new URL('../'+file,import.meta.url))).digest('hex')
  assert.equal(digest('scripts/seven-bank.ts'),'37adc3e56d98337fcfca0d478257ef35261c5e072fa9f249beba537f701df182')
  assert.equal(digest('scripts/seven-grade.ts'),'8afee341ce45d2d14da796437120c251f2bb4f8811b3637d059a5f5399135842')
  assert.equal(digest('docs/alpha-7-protocol.md'),'9ce7e9dd103167379bd914c59624d39ff9a892f2e4e0228362e30bf243caf393')
})
