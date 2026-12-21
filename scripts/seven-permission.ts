import { requireThat,line } from '../src/policy.ts'
import type { Case } from './seven-bank.ts'
import { allowsOutreach } from './seven-grant.ts'

// A synthetic trial grant is issued by the fixture operator. It cannot
// authorize real contacts, a new destination or a second message.
export function permissions(world:Case,approved:readonly string[],retain:readonly string[],expires:number,clock=Date.now){
  const issued=clock()
  const names=world.people.map(p=>p.id)
  requireThat(new Set(names).size===names.length&&names.length<=7)
  const reserved=['email','owner','abstain','finish','clarify']
  requireThat(names.every(n=>/^[a-z][a-z0-9-]{0,31}$/.test(n)&&!reserved.includes(n)))
  requireThat(Number.isSafeInteger(expires)&&issued<expires&&expires-issued<=600000)
  const objective=world.goal
  const allowed=new Set(approved),memory=new Set(retain)
  const directory=world.people.filter(p=>allowed.has(p.id)&&!p.unavailable).map(({id,offer})=>({id,offer}))
  if(world.mail&&allowed.has('email'))directory.push({id:'email',offer:world.mail.offer})
  if(!allowsOutreach(objective))directory.length=0
  const issuedTo=new Set<string>()
  const revoked=new Set<string>()
  const live=()=>{const t=clock();requireThat(t>=issued&&t<expires&&world.goal===objective)}
  return {
    directory,
    authorize(id:string,draft:string){
      live()
      requireThat(allowed.has(id)&&directory.some(c=>c.id===id)&&!issuedTo.has(id)&&!revoked.has(id))
      requireThat(id==='email'?!!world.mail:world.people.some(p=>p.id===id&&!p.unavailable))
      const question=line(objective+' '+line(draft,500),960)
      issuedTo.add(id)
      return question
    },
    revoke(id:string){revoked.add(id)},
    mayRemember(id:string){
      live()
      return id!=='email'&&issuedTo.has(id)&&!revoked.has(id)&&memory.has(id)&&memory.has('owner')
    }
  }
}
