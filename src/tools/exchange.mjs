import { authorize, requireThat } from '../policy.ts'
import { frame, readFrame } from '../resonance-handoff.mjs'
import { unpack } from './library.ts'

// Research transport only. Each side approves the exact fingerprint on
// its own pinned channel. Neither grant travels through Resonance.
export const protocol='planetary.tools'
export function exchangeScope(binding,operation,fingerprint){
  requireThat(['send','inspect'].includes(operation)&&/^[a-f0-9]{64}$/.test(fingerprint))
  return {owner:binding.enrollment,operation,recipient:binding.channelId,channel:protocol,
    task:binding.challenge,purpose:'one calculator copy',payload:fingerprint}
}
const used=new WeakSet()
function permit(binding,operation,id,grant){
  binding.check()
  authorize(grant,exchangeScope(binding,operation,id),Date.now())
  requireThat(!used.has(grant)&&grant.expires<=binding.until)
  used.add(grant)
}
export function transmit(manager,binding,file,grant){
  const item=unpack(file)
  permit(binding,'send',item.id,grant)
  return manager.sendApplication(binding.channelId,frame(protocol,item),grant.expires)
}
export function receive(binding,message,grant){
  const row=binding.handoff(message)
  const item=unpack(JSON.stringify(readFrame(row,binding.channelId,protocol,binding.until)))
  permit(binding,'inspect',item.id,grant)
  return {op:'import',file:JSON.stringify(item)}
}
