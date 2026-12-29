import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import type {Connect,Side} from '../objective/consultation.ts'
import {authorize,requireThat,type Grant} from '../policy.ts'
import {profile} from '../tools/qualified-app.ts'
import {digest} from '../tools/runner.ts'
import type {Definition} from '../tools/software.ts'

// Synthetic supervisor only. No installation, execution or remote commands.
// The fingerprint also reveals information and needs its own release decision.
const purpose='blank personal app v1'
const sides={seek:'owner',accept:'peer',offer:'peer',release:'peer',inspect:'owner'} as const
type Operation=keyof typeof sides
type Decisions={
  seek?:Grant,accept?:Grant,offer?:Grant,
  review:(offered:string)=>Promise<{release?:Grant,inspect?:Grant}>
}

export function personalExchange(id:string){
  requireThat(typeof id==='string'&&/^[a-f0-9]{64}$/.test(id))
  const task=randomUUID(),start=Date.now(),until=start+45000
  let used=false
  function scope(operation:Operation){
    requireThat(Object.hasOwn(sides,operation))
    const owner:Side=sides[operation]
    return {owner,operation,recipient:owner==='owner'?'peer':'owner',task,purpose,
      channel:'planetary.objective',payload:operation==='seek'||operation==='accept'?purpose:id}
  }
  async function receive(connect:Connect,signal:AbortSignal,choices:Decisions,read:()=>Promise<Definition>){
    requireThat(!used)
    used=true // An uncertain handoff cannot be retried under these grants.
    const permissions:Operation[]=['seek','accept']
    const grants:Partial<Record<Operation,Grant>>={seek:choices.seek,accept:choices.accept,offer:choices.offer}
    function check(){
      signal.throwIfAborted()
      const now=Date.now()
      requireThat(now>=start&&now<until)
      for(const op of permissions){
        const grant=grants[op]
        authorize(grant,scope(op),now)
        requireThat(grant?.expires===until)
      }
    }
    check()
    let connected=false,received:Definition|undefined
    await connect(async channel=>{
      requireThat(!connected)
      connected=true
      async function send<T extends object>(from:Side,packet:T){
        check()
        const answer=await channel.send(from,structuredClone(packet),Math.min(until,channel.until))
        check()
        requireThat(isDeepStrictEqual(answer,packet))
        return answer as T
      }
      await send('owner',{seek:purpose})
      permissions.push('offer')
      const offered=await send('peer',{offer:purpose,id})
      const {release,inspect}=await choices.review(offered.id)
      grants.release=release
      grants.inspect=inspect
      permissions.push('release','inspect')
      check()
      const program=structuredClone(await read())
      requireThat(profile(program)&&digest(program)===id)
      const copy=await send('peer',{program})
      received=structuredClone(copy.program)
    },signal)
    check()
    requireThat(received&&digest(received)===id)
    return received
  }
  return {until,scope,receive}
}
