import {inspectFile} from './guardian.ts'
import {parseBlank} from './sheet.ts'
import {randomUUID} from 'node:crypto'
import {authorize,requireThat} from '../policy.ts'
import {shape} from './contract.ts'
import {pack,unpack} from './follow.ts'
import {digest} from './runner.ts'

// One reviewed synthetic pair. The owner seeks a blank operation. The peer
// may reveal its availability without releasing the definition. A fingerprint
// of a small program can itself disclose choices, so approve it separately.
export function followExchange(channel){
  return exchange(channel,'blank follow-up method v1',file=>pack(unpack(file)))
}
export function sheetExchange(channel){
  return exchange(channel,'blank table program v1',file=>JSON.stringify(parseBlank(file)))
}
function exchange(channel,purpose,canonicalize){
  const task=randomUUID(),started=Date.now(),until=Math.min(channel.until,started+45000)
  let stage='seek',version
  function scope(operation,id){
    const from=operation==='seek'||operation==='inspect'?'owner':'peer'
    requireThat(['seek','offer','release','inspect'].includes(operation))
    requireThat(operation==='seek'?id===undefined:typeof id==='string'&&/^[a-f0-9]{64}$/.test(id))
    return {owner:from,operation,recipient:from==='owner'?'peer':'owner',
      task,purpose,channel:'planetary.objective',payload:id??purpose}
  }
  async function send(operation,expected,grant,packet,inspect){
    requireThat(stage===operation)
    const expires=grant?.expires
    const check=()=>{
      const now=Date.now()
      requireThat(now>=started&&Number.isSafeInteger(expires)&&expires<=until&&grant?.expires===expires)
      authorize(grant,expected,now)
      if(inspect)authorize(inspect,scope('inspect',version),now)
    }
    check()
    // Never auto-retry a handoff, even if delivery was uncertain.
    stage='closed'
    const received=await channel.send(expected.owner,packet,expires)
    check()
    return received
  }
  return {until,scope,
    async seek(grant){
      const answer=await send('seek',scope('seek'),grant,{seek:purpose})
      shape(answer,'seek')
      requireThat(answer.seek===purpose)
      stage='offer'
    },
    async offer(id,grant){
      const answer=await send('offer',scope('offer',id),grant,{offer:purpose,id})
      shape(answer,'id,offer')
      requireThat(answer.offer===purpose&&answer.id===id)
      version=id
      stage='release'
      return answer.id
    },
    async release(file,grant,inspect){
      const canonical=canonicalize(file)
      requireThat(file===canonical&&digest(canonical)===version&&inspect?.expires===grant?.expires)
      const answer=await send('release',scope('release',version),grant,{file:canonical},inspect)
      shape(answer,'file')
      requireThat(answer.file===canonical)
      return answer.file
    }}
}

// Inspect the signature and the independently supplied publisher code
// before release. Local validation and adoption are separate decisions.
export function signedSheetExchange(channel,pin){
  requireThat(typeof pin==='string'&&pin.length===43)
  return exchange(channel,'signed blank table v1',file=>{
    inspectFile(file,Date.now(),pin)
    requireThat(Buffer.byteLength(JSON.stringify({file}))<=8192)
    return file
  })
}
