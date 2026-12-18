import assert from 'node:assert/strict'
import { projects } from '../intelligence/cases.ts'

type Pair=readonly [string,string,string,string,string]
export type Case={cohort:'original'|'paired'|'additional'|'infeasible',objective:string,criteria:string,
  records:{text:string,labels:string}[]}

// No expected choice in a record. Reverse orders, vary the topic, and balance
// the six possible directions of partial overlap. Each source alone is insufficient.
const pairs:Pair[]=[
  ['Choose a lighthouse lens.','Clear lenses','Lenses that fit the brass ring','CA','BA'],
  ['Pick an archival box.','Acid-free boxes','Boxes with reinforced corners','AB','CB'],
  ['Select a puppet design.','Designs operated by one person','Designs with movable eyes','CB','AC'],
  ['Pick a rowing shell.','Lightweight shells','Shells with adjustable shoes','BA','AC'],
  ['Choose a bread flour.','Stone-ground flours','Flours with high protein','BC','BA'],
  ['Choose a hiking shelter.','Shelters above the tree line','Shelters open in winter','AC','CB'],
  ['Select an orchestra rehearsal slot.','Times when the hall is free','Times the conductor can attend','BC','AC'],
  ['Pick a sensor enclosure.','Dustproof enclosures','Enclosures with cable glands','CA','AB'],
  ['Choose a font for the placard.','Fonts with small caps','Fonts with Greek letters','AB','BC'],
  ['Choose a replacement foot pedal.','Silent pedals','Pedals with a steel hinge','AC','BC'],
  ['Choose a fruit tree.','Self-fertile varieties','Dwarf varieties','CB','AB'],
  ['Pick a course section.','Sections with evening labs','Sections with fieldwork','AB','CA'],
  ['Select a microscope slide.','Stained slides','Slides with an intact cover','AC','BA'],
  ['Choose a railway carriage.','Quiet carriages','Carriages with bicycle racks','BC','AB'],
  ['Choose a wading pool.','Shaded pools','Pools with ramps','AC','CB'],
  ['Choose a sailcloth.','Ripstop materials','UV-resistant materials','BA','CB'],
  ['Select a library edition.','Annotated editions','Unabridged editions','CB','CA'],
  ['Choose a telescope mount.','Equatorial mounts','Mounts with a slow motion control','BA','CA'],
  ['Pick a subtitle track.','Spanish tracks','Tracks with sound cues','CB','BA'],
  ['Choose a spinning wheel.','Double-drive wheels','Wheels that fold','CA','BC'],
  ['Choose a rain gauge.','Gauges with a metric scale','Gauges with a debris screen','AB','AC'],
  ['Pick a ferry sailing.','Sailings that carry bikes','Sailings arriving before dusk','AC','AB'],
  ['Pick a kiln shelf.','Round shelves','Shelves approved for porcelain','BA','BC'],
  ['Select a stage curtain.','Blackout curtains','Curtains with a center opening','BC','CA']
]
const additional:Pair[]=[
  ['Choose a server rack.','Lockable racks','Racks with side panels','AB','AC'],
  ['Pick a weaving shuttle.','Wooden shuttles','Shuttles with rollers','BC','BA'],
  ['Choose a book press.','Cast iron presses','Presses with square plates','AC','BC'],
  ['Pick a bird hide.','Wheelchair accessible hides','Hides facing west','AB','BC'],
  ['Choose a climbing plant.','Evergreen plants','Shade tolerant plants','CB','AC'],
  ['Select a camping stove.','Folding stoves','Stoves with a wind shield','CA','AB']
]
const third=['Racks with casters','Shuttles under 20 cm','Presses with a stand','Hides near water',
  'Plants with yellow flowers','Stoves with adjustable feet']
const impossible:Pair[]=[
  ['Choose a print run.','Runs using soy ink','Runs on recycled paper','AB','BC'],
  ['Choose a visitor badge.','Reusable designs','Designs with large type','BC','AC'],
  ['Pick a weather station.','Solar stations','Stations with wind sensors','AC','AB'],
  ['Choose a violin case.','Cases with a lock','Cases with a shoulder strap','AC','BC'],
  ['Select a bench.','Benches with armrests','Benches fixed to the floor','AB','AC'],
  ['Pick a bus departure.','Express departures','Departures with seats left','BC','AB']
]
function task([goal,left,right,first,second]:Pair,cohort:Case['cohort'],index:number):Case{
  const extra=cohort==='additional'||cohort==='infeasible'
  const objective=goal+' Begin with the single passing label A, B or C.'+
    (extra?' If none pass, begin with X and say why.':'')
  const criteria=(extra?'All three checks':'Both checks')+' must pass. Each list is exhaustive.'
  const inputs=[[left,first],[right,second]]
  if(cohort==='additional')inputs.splice(index%3,0,[third[index],index%2?second:first])
  if(cohort==='infeasible'){
    const checks=['Small print runs','Badges with clips','Stations with data export','Rigid cases','Benches in shade','Departures before noon']
    // Every pair is feasible. A third check rules out the remaining option.
    const remaining=['AB','BC','AC'].find(pair=>pair!==first&&pair!==second)!
    inputs.splice(index%3,0,[checks[index],remaining])
  }
  const records=inputs.map(([description,labels])=>({text:description+' only — '+[...labels].join(', ')+'.',labels}))
  return {cohort,objective,criteria,records}
}
export const bank=[
  ...projects.map(([g,l,r,a,b],i)=>task([g,l,r,a,b],'original',i)),
  ...pairs.map((p,i)=>task(p,'paired',i)),
  ...additional.map((p,i)=>task(p,'additional',i)),
  ...impossible.map((p,i)=>task(p,'infeasible',i))
]
export function oracle(item:Case){
  const valid=[...'ABC'].filter(label=>item.records.every(row=>row.labels.includes(label)))
  assert.equal(valid.length,item.cohort==='infeasible'?0:1)
  return valid[0]??'X'
}
