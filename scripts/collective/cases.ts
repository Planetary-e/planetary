export const skills=[
  ['room occupancy and seating limits','I check room occupancy and seating limits for group visits.','Room occupancy and seating limits from venue bookings.'],
  ['staffing ratios and shift coverage','Staffing ratios and shift coverage for volunteer programs.','I review staff rosters and shift coverage ratios.'],
  ['material stock and kit quantities','I count material stock and kit quantities for orders.','Inventory planning for material stock and kit quantities.'],
  ['transport and shuttle capacity','Transport and shuttle capacity for passenger groups.','I check transport and shuttle capacity against bookings.'],
  ['meal service and catering numbers','Meal service and catering numbers for group bookings.','I can check catering numbers and meal service limits.']
] as const

const names=[
  'reed weaving','a costume swap','a mural tour','shadow puppetry','a pottery exchange','seed cataloguing','a dawn chorus','paper cutting','a book restoration','a textile exhibition',
  'story mapping','a folk dance','a postcard fair','a lantern display','an audio walk','a stamp exchange','a language circle','a print studio','puppet repair','a park survey',
  'clay modelling','a moss garden','a weaving demo','a choral retreat','a kite clinic','a school concert','bicycle painting','a harvest show','a zine launch','oral history',
  'a marine archive','a mountain studio','a radio play','a ceramics lab','a telescope club','a clock exhibition','a makers fair','a ferry tour','a chess festival','a rehearsal',
  'a model railway','a hat exhibition','a mask workshop','a plein air class','a neighborhood band','a class reunion','a comic exchange','a science fair','a mural cleanup','a photo club'
]
export const stages=['initial','practice','late','transfer','changed'] as const
const pairs=skills.flatMap((_,i)=>skills.flatMap((_,j)=>i<j?[[i,j]]:[]))
export type Fact={skill:number,low:number,high:number,text:string}
function evidence(skill:number,low:number,high:number,form:number):Fact{
  const variants=[
    'We need at least '+low+'. Our upper allocation is '+(high+3)+' of which three are set aside.',
    'More than '+(low-1)+' are needed and the maximum is '+high+'.',
    'We can take from '+low+' through '+high+' inclusive.',
    'The minimum is '+low+' and the number must be strictly below '+(high+1)+'.',
    'We can handle '+(high+4)+' in total, including four places reserved for others. At least '+low+' are required.',
    'Starting minute must be after minute '+(low-1)+' and no later than minute '+high+'.',
    'The earliest possible start is minute '+low+'. We must finish by minute '+(high+6)+' and need six minutes to finish.'
  ]
  return {skill,low,high,text:variants[form]}
}
export function episode(roster:number,round:number){
  const block=Math.floor(round/10),i=round%10
  const topics=pairs[(i*3+block*7+roster)%10]
  const [a,b]=(i+block+roster)%2?[...topics].reverse():topics
  // Matched difficulty across normal blocks, fresh numbers and names.
  const shift=2*block+roster*3+(i*7%11)
  const l=4+shift,h=l+6+i%4
  const intervalA=[l,h],intervalB=[l+2,h+4]
  if(i===2||i===7)intervalB[0]=h+1
  if(i===4)intervalB[0]=h
  if(i%3===0)intervalB[1]=h-1
  const [one,two]=(i+roster)%2?[intervalB,intervalA]:[intervalA,intervalB]
  const transfer=block===3
  const facts=[evidence(a,one[0],one[1],transfer?5:i%5),evidence(b,two[0],two[1],transfer?6:(i+2)%5)]
  const unit=transfer?'permissible starting minute':'number of guests'
  const goal='Find the smallest and largest '+unit+' for '+names[round]+'. Both '+skills[a][0]+' and '+skills[b][0]+' must allow it.'
  return {goal,unit,roster,round,block,facts}
}
export type Episode=ReturnType<typeof episode>
export const episodes=[0,1].flatMap(r=>names.map((_,i)=>episode(r,i)))
export function assigned(offer:number){return (Math.floor(offer/2)+offer%2)%5}
export function current(e:Episode,skill:number,offer:number){
  if(Math.floor(offer/2)!==skill)return false
  // Two rosters counterbalance which public wording is primary. Secondary
  // sources have intermittent access. Swap all duties in the final block.
  return offer%2===(e.roster^Number(e.block===4))||(e.round+skill*3)%4<2
}
