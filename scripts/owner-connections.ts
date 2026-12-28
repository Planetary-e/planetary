import { canConsult } from '../src/objective/planning.ts'
import { randomUUID } from 'node:crypto'
import { unlinkSync } from 'node:fs'
import { consultation,type Connect } from '../src/objective/consultation.ts'
import type { ConnectionAction,ConnectionState } from '../src/objective/connections.ts'
import type { ObjectiveView } from '../src/objective/contract.ts'
import { requireThat } from '../src/policy.ts'
import { shape } from '../src/tools/contract.ts'
import { contributorPortal } from './contribution.ts'
import { localChannel } from './local-channel.ts'

type Companion=typeof import('./live-companion.ts').beginCompanion
type Workshop=typeof import('./live-workshop.ts').beginWorkshop
type Book=Parameters<Companion>[0]
type Trial={codes?:ConnectionState["codes"],until:number,begin:(book:Book,project:string)=>Promise<{active():boolean,close():Promise<void>}>}
export type Options={disableCompanion?:true,connect?:Connect,workshop?:Workshop,companion?:Companion,developmentRoot?:string,simulator?:Trial}

export function localOptions():Options{
  const {RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps}=process.env
  if(!checkout||!deps)return {}
  try{
    return {connect:localChannel(checkout,deps),workshop:process.platform==='darwin'?
      async(...args)=>(await import('./live-workshop.ts')).beginWorkshop(...args):undefined}
  }catch{return {}}
}

// A single, disposable grant per owner. The desktop credential never
// travels to a companion, a contributor or either workshop participant.
export function ownerConnections(options:Options,book:Book,route?:{
  available():boolean
  forProject(project:string,active:()=>boolean):NonNullable<Book['agent']>
}){
  let peer:{session:ReturnType<typeof consultation>,retire:()=>Promise<void>}|undefined
  let device:Awaited<ReturnType<Companion>>|undefined
  let simulator:Awaited<ReturnType<Trial['begin']>>|undefined
  let workshop:Awaited<ReturnType<Workshop>>|undefined
  let grant:string|undefined
  let paired=false
  let stopping:Promise<void>|undefined
  let generation=0
  function state():ConnectionState{
    const available={grant,...(options.disableCompanion&&{disableCompanion:true}),peer:!!options.connect,workshop:!!options.workshop,
      ...(options.simulator&&{codes:options.simulator.codes,simulatorUntil:options.simulator.until,...(route?.available()?{agentReady:true as const}:{})})}
    if(simulator?.active()&&Date.now()<options.simulator!.until)return {...available,mode:'companion'}
    if(peer)return {...available,mode:'contributor'}
    if(device?.active())return {...available,mode:paired?'companion':'pairing'}
    if(workshop?.active())return {...available,mode:'workshop',until:workshop.until}
    return {...available,mode:'off'}
  }
  async function close(){
    generation++
    if(stopping)return stopping
    const previous=peer,phone=device,room=workshop,trial=simulator
    peer=device=workshop=simulator=undefined
    grant=undefined
    paired=false
    previous?.session.end()
    stopping=Promise.all([previous?.session.close(),previous?.retire(),phone?.close(),room?.close(),trial?.close()]).then(()=>{})
    try{await stopping}finally{stopping=undefined}
  }
  async function apply(action:ConnectionAction,view:ObjectiveView,signal:AbortSignal){
    const current=view.current
    requireThat(current&&action.project===current.id)
    if(action.kind==='disconnect'){
      shape(action,'grant,kind,project')
      requireThat(grant&&action.grant===grant)
      return close()
    }
    requireThat(!current.closed&&action.approved===true&&!stopping)
    if(action.kind==='pair'){
      shape(action,'approved,code,kind,project')
      requireThat(device&&state().mode==='pairing'&&typeof action.code==='string')
      try{
        await device.approve(action.code)
        signal.throwIfAborted()
        requireThat(device?.active())
        paired=true
      }catch{await close();requireThat(false,'Pairing stopped. Open a new companion to try again.')}
      return
    }
    requireThat(action.kind==='connect'&&state().mode==='off')
    shape(action,action.via==='workshop'?'approved,goal,kind,project,via':
      action.via==='macAgent'?'approved,chatGPT,kind,project,via':'approved,kind,project,via')
    await close()
    const ticket=generation
    signal.throwIfAborted()
    try{
      if(action.via==='simulator'||action.via==='macAgent'){
        requireThat(options.disableCompanion&&options.simulator&&Date.now()<options.simulator.until)
        requireThat(!options.simulator.codes||action.via==='macAgent')
        const {until}=options.simulator
        const valid=()=>ticket===generation&&Date.now()<until
        let agent:Book['agent']
        if(action.via==='macAgent'){
          requireThat(action.chatGPT===true&&route&&route.available())
          agent=route.forProject(current.id,()=>valid()&&!!simulator?.active())
        }
        // A late worker must not inherit a later grant, even if the owner
        // reconnects to the very same project.
        const next=await options.simulator.begin({
          agent,
          workspace(){requireThat(valid());return book.workspace()},
          saveWorkspace(value){
            requireThat(!agent&&valid()&&simulator?.active()&&value.selected===current.id)
            book.saveWorkspace(value)
          }
        },current.id)
        if(ticket!==generation||signal.aborted||Date.now()>=options.simulator.until||!next.active()){
          await next.close()
          requireThat(false,'The iPhone trial ended.')
        }
        simulator=next
      }else if(action.via==='companion'){
        requireThat(!options.disableCompanion)
        const begin=options.companion??(await import('./live-companion.ts')).beginCompanion
        device=await begin(book,current.id)
        requireThat(device.active())
      }else{
        requireThat(current.dependency.owner!=='solo'&&canConsult(current.goal+' '+current.criterion))
        requireThat(current.confirmed&&!current.catchUp.conflicts.length&&!current.grounding?.blocked&&current.plan.mode!=='reconsider')
        if(action.via==='contributor'){
          requireThat(options.connect)
          let portal:Awaited<ReturnType<typeof contributorPortal>>|undefined
          let retired:Promise<void>|undefined
          function retire(){
            if(!portal)return Promise.resolve()
            if(!retired){
              try{unlinkSync(portal.launcher)}catch{/* The portal also rejects expired grants. */}
              retired=portal.close()
            }
            return retired
          }
          // Let the final withdrawal response reach the other browser.
          const session=consultation(options.connect,Date.now,()=>{
            setTimeout(()=>void retire(),1500).unref()
          })
          try{
            portal=await contributorPortal(session)
            peer={session,retire}
          }catch(error){await session.close();throw error}
        }else{
          requireThat(action.via==='workshop'&&options.workshop&&action.goal===current.goal)
          workshop=await options.workshop(current.id,current.goal)
          requireThat(workshop.active())
        }
      }
      signal.throwIfAborted()
      grant=randomUUID()
      requireThat(ticket===generation&&(!view.expires||Date.now()<view.expires))
    }catch(error){await close();throw error}
  }
  return {state,apply,close,session:()=>peer?.session}
}
