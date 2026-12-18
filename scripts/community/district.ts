import {projects,services} from './wording.ts'

export const population=5400,days=21,side=6
export const seeds=[1243,3067,4973,5323,7481,9857]
export const phase=(day:number)=>day<7?'ordinary':day<14?'festival':'recovery'
export const district=(block:number)=>Number(block%side>=3)+2*Number(block>=18)
export function distance(a:number,b:number){
  return Math.abs(a%side-b%side)+Math.abs(Math.floor(a/side)-Math.floor(b/side))
}
// Address randomness by event, never by order of traversal or by strategy.
export function draw(...keys:number[]){
  let h=0x9e3779b9
  for(const k of keys){
    h=Math.imul(h^k,0x85ebca6b)
    h=Math.imul(h^(h>>>16),0xc2b2ae35)
    h^=h>>>13
  }
  return (h>>>0)/4294967296
}
export type Listing={id:number,block:number,kind:number,wording:number,mail:boolean}
export type Goal={id:number,owner:number,block:number,project:number,roles:readonly number[],opens:number[],
  day:number,start:number,deadline:number,mail:boolean,known:Set<number>,cancel:number}
export function generate(seed:number){
  const people=Array.from({length:population},(_,id)=>{
    const u=(n:number)=>draw(seed,id,n)
    const block=id%36,area=district(block)
    const kind=Math.floor(u(1)*services.length)
    const wording=kind*3+(u(2)<[.1,.25,.35,.55][area]?2:u(3)<.5?0:1)
    const listing:Listing={id,block,kind,wording,mail:u(4)<.18}
    return {listing,volunteer:u(5)<[.24,.19,.16,.12][area],shift:Math.floor(u(6)*3),
      attention:1+Math.floor(u(7)*3),history:u(8)<.65,spanish:u(9)<[.12,.22,.38,.55][area]}
  })
  const volunteers=people.filter(p=>p.volunteer).map(p=>p.listing)
  const neighbors=Array.from({length:36},(_,b)=>volunteers.filter(p=>distance(b,p.block)<=3))
  const circles=new Map<number,Set<number>>()
  const goals:Goal[]=[]
  for(let day=0;day<days;day++){
    const surge=phase(day)==='festival'
    const count=surge?420:210
    for(let i=0;i<count;i++){
      const id=day*1000+i
      const u=(k:number)=>draw(seed,id,777,k)
      // Recurring organizers post one request per day at a similar hour.
      const recurring=i<60
      const owner=recurring?i*79%population:Math.floor(u(1)*population)
      const person=people[owner],block=person.listing.block
      const project=surge&&i>=210?[6,7,9,10,11][Math.floor(u(2)*5)]:
        recurring?i%projects.length:Math.floor(u(2)*projects.length)
      const roles=projects[project][1]
      const opens=roles.map((_,j)=>person.spanish?2:u(10+j)<.25?3:u(20+j)<.4?1:0)
      if(!circles.has(owner)){
        const pool=neighbors[block].filter(p=>p.id!==owner&&!p.mail)
        const known=new Set<number>()
        if(pool.length>=3)for(let k=0;known.size<3;k++)known.add(pool[Math.floor(draw(seed,owner,k,88)*pool.length)].id)
        circles.set(owner,known)
      }
      const start=day*1440+480+(surge&&i>=210?540:240*(recurring?i%3:Math.floor(u(3)*3)))+Math.floor(u(4)*100)
      goals.push({id,owner,block,project,roles,opens,start,deadline:start+(u(5)<.2?30:58),day,
        mail:u(6)<.12,known:circles.get(owner)!,cancel:u(7)<.045?start+Math.floor(4+u(8)*18):Infinity})
    }
  }
  return {seed,people,volunteers,neighbors,goals}
}
export type City=ReturnType<typeof generate>

// Simulated resident decisions stay separate from the public listing.
export function resident(city:City,id:number,day:number){
  const p=city.people[id],u=(k:number)=>draw(city.seed,id,day,k,555)
  const changed=day>=14&&draw(city.seed,id,330)<.26
  return {published:u(1)<.82,shift:changed?(p.shift+1)%3:p.shift,
    attention:p.attention,acceptsHistory:p.history&&u(2)<.9,
    stale:u(3)<(changed?.30:.06),offline:u(4)<.06}
}
export function blackout(block:number,t:number){
  const day=Math.floor(t/1440),minute=t%1440
  return day>=7&&day<14&&district(block)===3&&minute>=1010&&minute<1085
}
