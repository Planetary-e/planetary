import type { Case } from './bank.ts'

// New topics frozen after the direct-object parser. Keep label balance and
// the same output request, without showing examples of accepted answers.
const topics=[
  ['Select a clock escapement.','Low friction parts','Parts that fit the movement','AC','BC'],
  ['Choose a garden gate.','Self-closing gates','Gates with wide openings','AB','CA'],
  ['Pick an eyepiece.','Long eye relief models','Models with rubber guards','CB','BA'],
  ['Select a mosaic tile.','Frostproof tiles','Tiles with a satin surface','CA','BA'],
  ['Pick a camping mattress.','Foam pads','Pads that fold in thirds','BC','AC'],
  ['Choose a mailing tube.','Recyclable tubes','Tubes over one metre long','AB','BC'],
  ['Pick a sled.','Sleds with wooden runners','Sleds with padded seats','BA','CB'],
  ['Choose a rehearsal piano.','Upright pianos','Pianos with a practice pedal','AC','AB'],
  ['Select a laundry rack.','Racks with three tiers','Collapsible racks','BC','CA'],
  ['Choose a coffee grinder.','Manual grinders','Grinders with steel burrs','CB','AC'],
  ['Pick a woven basket.','Willow baskets','Baskets with a lid','BC','AB'],
  ['Select a bell casting.','Bronze castings','Castings with a raised inscription','BA','AC'],
  ['Pick a canoe paddle.','Lightweight paddles','Paddles with a bent shaft','BA','CA'],
  ['Choose a photo album.','Linen albums','Albums with black leaves','AC','CB'],
  ['Select a bus route.','Routes serving the pier','Routes running on Sundays','CB','AB'],
  ['Choose a desk lamp.','Dimmable lamps','Lamps with a clamp','BC','BA'],
  ['Select a viola bow.','Wooden bows','Bows with a round stick','CA','BC'],
  ['Pick a feeding tray.','Shallow trays','Dishwasher safe trays','AB','AC'],
  ['Choose a speaker cabinet.','Sealed cabinets','Cabinets with side handles','AB','BC','Black cabinets','AB'],
  ['Select a beach entrance.','Entrances with boardwalks','Entrances near parking','BC','CA','Entrances open all year','AB'],
  ['Pick a tea strainer.','Metal strainers','Fine mesh strainers','AC','BA','Strainers with a hook','CA'],
  ['Select a bridge crossing.','Covered crossings','Crossings open overnight','CA','AB','Crossings without steps','BC'],
  ['Choose a parcel locker.','Indoor lockers','Lockers with large compartments','BC','AC','Lockers near the exit','CB'],
  ['Pick a keyboard layout.','Split layouts','Layouts with a number pad','AB','BC','Layouts with large keys','AC']
]
export const transfer:Case[]=topics.map(([goal,l,r,a,b,m,c])=>{
  const extra=!!c
  const inputs=[[l,a],[r,b]]
  if(extra)inputs.push([m,c])
  return {
    cohort:!extra?'paired':new Set([a,b,c].map(s=>[...s].sort().join(''))).size===3?'infeasible':'additional',
    objective:goal+' Begin with the single passing label A, B or C.'+(extra?' If none pass, begin with X and say why.':''),
    criteria:(extra?'All three checks':'Both checks')+' must pass. Each list is exhaustive.',
    records:inputs.map(([description,labels])=>({text:description+' only — '+[...labels].join(', ')+'.',labels}))
  }
})
