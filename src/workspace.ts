import { privatePreparation, reviewerNote, reviewOffer } from './alpha-two.ts'
import { goalMemory } from './goal-memory.ts'
import { contactWindow, displayName, type workshopRouting } from './workshop-routing.ts'
import { catalogue } from './capabilities.ts'
import {backupObjective,reserveOnce,type BackupMember} from './backup.ts'
import { mailbox as agentMailbox } from './dispatch.ts'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import type { IncomingMessage } from 'node:http'
import type { Role } from './contracts.ts'
import { mailbox } from './mailbox.ts'
import { isMailOperation, isMailRef, mailClient, type Message } from './mail.ts'
import { requireThat } from './policy.ts'
import { notebook } from './memory.ts'
import { store, databasePath } from './storage.ts'
import { DatabaseSync } from 'node:sqlite'
import { workshopLearning } from './workshop-learning.ts'
import { exact, expire, identifier } from './connection.ts'
import { memoryKey } from './memory-key.ts'
import { loopback } from './peer-route.ts'
import { analysisMs, priorityWaitMs } from './effort.ts'
import { localComparison, privatePlan } from './personal-reasoning.ts'
import { localProtection, type Identity } from './identity.ts'
import { authenticated } from './peer-tls.ts'
import { incoming, collaboration } from './transport.ts'
import { advise, expireProject, organize } from './workflow.ts'

export function inferenceAction(action: unknown) {
  return action === 'reviewSkills' || action === 'delegate' || action === 'privatePlan' || action === 'compare' || action === 'reason' || action === 'workRelevance'
}

// One local owner, one independently consented relationship. Nothing here
// routes on identifiers supplied by another peer. Mail has its own process.
export async function workspace(role: Role, name: string, scoped: boolean, base: number,
  peerPort: number, identity: Identity | undefined, pairing: Pick<Identity, 'active' | 'binding' | 'address'> | undefined = identity,
  member?:(name:string)=>BackupMember|undefined, routing?:ReturnType<typeof workshopRouting>) {
  const { MAIL, PLANETARY_CHANNEL: settings, PLANETARY_TEAM } = process.env
  const PLANETARY_CHANNEL = PLANETARY_TEAM ? JSON.parse(PLANETARY_TEAM)[name] : settings
  requireThat(!PLANETARY_TEAM || typeof PLANETARY_CHANNEL==='string')
  const scope = randomUUID()
  const discovery = !PLANETARY_CHANNEL && role === 'b' && process.env.RESONANCE_CHECKOUT
    ? await (await import('./resonance.mjs')).resonanceDiscovery(
        process.env.RESONANCE_CHECKOUT, process.env.RESONANCE_DEPENDENCIES)
    : undefined
  const local = store(role, name, !!PLANETARY_CHANNEL && JSON.parse(PLANETARY_CHANNEL).general === true)
  if (role !== 'c') {
    // Refuse route changes even when someone manually points the native
    // launcher at a channel profile or a previously consented workspace.
    const exists = (table: string) => !!local.db.prepare("SELECT 1 FROM sqlite_master WHERE name=?").get(table)
    requireThat(PLANETARY_CHANNEL ? exists('browser_route') || local.load().revision === 0 :
      !exists('browser_route') && !exists('resonance_session'), 'Choose a separate workspace for this route.')
  }
  const edition=process.env.PLANETARY_ALPHA_TWO
  const deadline=Number(process.env.PLANETARY_SHARED_UNTIL)
  requireThat(edition===undefined||((edition==='first'||edition==='return')&&role!=='c'&&
    identity&&!identity.address&&name==='default'&&!PLANETARY_TEAM&&!!PLANETARY_CHANNEL&&
    process.env.PLANETARY_PROPOSAL==='1'&&!process.env.PLANETARY_LEARNING_ROUND&&deadline>Date.now()))
  const personal=edition?new DatabaseSync(databasePath(role,name,'assistant.sqlite')):local.db
  let book: ReturnType<typeof notebook> | undefined
  let unlockedWith: ReturnType<typeof localProtection> | undefined
  const tasks=agentMailbox()
  let pending: AbortController | undefined
  let planningReads = 0
  let teamReads = 0
  const memory = role === 'c' ? undefined : () => {
    const protection = localProtection(role, name)
    requireThat(protection !== 'software' || ((!pairing?.address || pairing.address === loopback) &&
      process.env.PLANETARY_PRIVATE_NETWORK !== '1'), 'Software notebooks are for synthetic loopback use only.')
    requireThat(!book || unlockedWith === protection, 'Restart after a local key policy change.')
    unlockedWith = protection
    return book ??= notebook(personal, { role, name, key: existing => memoryKey(role, name, protection, existing) })
  }
  const skills = role === 'c' ? undefined : catalogue(personal, existing => {
    memory!() // Enforce the same device and software-key policy as notebook access.
    return memoryKey(role,name,unlockedWith!,existing)
  }, JSON.stringify([role,name]))
  let retryAfter=0
  async function consolidate(revision:number,scheduled:boolean,signal?:AbortSignal) {
    requireThat(skills&&!pending&&(scheduled||signal))
    const control=pending=new AbortController()
    try {
      return await skills.review(revision,signal?AbortSignal.any([control.signal,signal]):control.signal,scheduled)
    } finally { pending=undefined }
  }
  if(skills&&!edition){
    const sweepSkills=()=>{
      try{
        const {next,revision}=skills.current()
        if(!pending&&next&&Date.now()>=Math.max(next,retryAfter)){
          retryAfter=Date.now()+3600000
          void consolidate(revision,true).catch(()=>{ /* retain inputs until the next eligible review */ })
        }
      }catch{ /* keep a locked catalogue inaccessible */ }
    }
    sweepSkills()
    setInterval(sweepSkills,60000).unref()
  }
  if (memory) {
    // Cleanup is independent of task delivery and cancellation. The next
    // authenticated notebook access also checks every deadline before use.
    const sweep = () => {
      try { memory().current(Date.now()) } catch { /* isolate unavailable private notes */ }
    }
    sweep()
    setInterval(sweep, 60_000).unref()
  }
  const box = role === 'c' ? await mailbox(local.db, base + 3, MAIL!) : undefined
  function syncPairing() {
    if (role !== 'c' && local.bind(pairing?.active() ? pairing.binding : '')) {
      discovery?.withdrawCapability(Date.now())
    }
  }
  syncPairing()
  const channel = role !== 'c' && PLANETARY_CHANNEL
    ? await (await import('./resonance-browser.mjs')).browserRoute(local, identity, name, PLANETARY_CHANNEL) : undefined
  const peer = role === 'a' ? channel?.peer ?? collaboration(peerPort, identity) : undefined
  const mail = role === 'a' ? mailClient(base + 3, base + 2, MAIL!) : undefined

  const round=process.env.PLANETARY_LEARNING_ROUND
  requireThat(round===undefined || ((round==='workshop'||round==='pickup') && !PLANETARY_TEAM &&
    process.env.PLANETARY_SHARED_UNTIL && identity && !identity.address && name==='default' && memory))
  const learning=round && role==='a' ? workshopLearning(
    new DatabaseSync(databasePath(role,name,'workshop.sqlite')),
    new DatabaseSync(databasePath(role,name,'roles.sqlite')),
    existing=>{memory!();return memoryKey(role,name,unlockedWith!,existing)},
    identity!.binding,round,Number(process.env.PLANETARY_SHARED_UNTIL)) : undefined
  const trial = process.env.PLANETARY_SHARED_UNTIL && role!=='c'
    ? (await import('./shared-goal.ts')).sharedGoal(role,Number(process.env.PLANETARY_SHARED_UNTIL),
        process.env.TRIAL_THREAD,mail,name,round,process.env.PLANETARY_PROPOSAL==='1',!!edition,process.env.PLANETARY_PROJECT_TRIAL==='1') : undefined
  const reviewer=edition&&role==='a'?reviewerNote(new DatabaseSync(databasePath(role,name,'roles.sqlite')),
    existing=>{memory!();return memoryKey(role,name,unlockedWith!,existing)},identity!.binding,edition,deadline):undefined
  const connected=()=>{
    const c=channel?.view()
    return !!(c?.verified&&!c.unavailable&&!c.paused&&!c.pending&&!c.queued&&!c.closing)
  }
  let checks:ReturnType<typeof notebook>|undefined
  const requirements=trial&&process.env.PLANETARY_PROPOSAL==='1'&&role!=='c'&&memory
    ? goalMemory(()=>{
        requireThat(identity&&!identity.address&&name==='default'&&!PLANETARY_TEAM&&!round)
        memory() // Same local key policy. The general notebook remains out of scope.
        return checks??=notebook(new DatabaseSync(databasePath(role,name,'checks.sqlite')),
          {role,name:'proposal checks',key:existing=>memoryKey(role,name,unlockedWith!,existing)})
      },Number(process.env.PLANETARY_SHARED_UNTIL))
    : undefined
  const routed=!!(trial && PLANETARY_TEAM)
  requireThat(!trial || (channel?.view().general && (routed ? scoped && (role==='b'||routing) : !scoped)))
  if(routed){
    // No resuming a partial trial with a new in-memory contact allowance.
    const initial=local.load().view
    requireThat(initial.role!=='c' && !initial.work,'Use a fresh routing rehearsal.')
    routing?.add(name,()=>{
      const view=local.load().view
      requireThat(view.role==='a')
      return {work:view.work,channel:channel!.view()}
    })
  }
  const saved=local.load().view
  if(saved.role!=='c' && saved.work && !saved.work.closed)
    requireThat(!!saved.work.shared===!!trial,'Restart with the original collaboration mode.')
  const general = channel?.view().general ? await import('./work-api.ts') : undefined
  const agent = general && role !== 'c' && memory ? general.workAgent(role, local.db,
    identity?.binding ?? '', existing => memoryKey(role, name, localProtection(role, name), existing),
    () => {
      const { view, revision } = local.load()
      requireThat(view.role !== 'c')
      return { work: view.work, revision }
    }, () => memory().current(Date.now()), () => !!identity?.active() && !!channel?.view().verified && !channel?.view().paused)
    : undefined
  // Human inbox previews live only in this process. Never serialize them into
  // the organizer's persistent objective or pass them to a planner.
  let preview: Message[] | undefined
  function load() {
    const state = local.load()
    if (state.view.role === 'a' && state.view.project && preview) {
      state.view.project.replies = preview
    }
    return state
  }

  function save(state: ReturnType<typeof load>) {
    if (state.view.role === 'a') {
      const project = state.view.project
      preview = project?.replies
      if (project) delete project.replies
    }
    local.save(state)
    state.revision++
  }

  const projectRoot=process.env.PLANETARY_FIRST_ROOT
  const projectMode=!!projectRoot&&role==='a'&&!!edition&&!!trial&&!!requirements&&!!channel&&name==='default'
  requireThat(!projectRoot||projectMode)
  const project:ReturnType<typeof import('./project-link.ts').projectLink>|undefined=projectMode?(await import('./project-link.ts')).projectLink(
    (await import('./first-store.ts')).openProjectBook(projectRoot!),{
      work:()=>{
        const {view}=load()
        requireThat(view.role==='a')
        return view.work
      },
      prepare:async(proposal,options)=>{
        const state=load()
        const stamp=requirements!.view(undefined)
        requireThat(!stamp.using,'Finish the private requirement check before starting another goal.')
        await route('/api','POST',{revision:state.revision,scope,command:{
          ...proposal,action:'propose',checked:true,options,stamp:stamp.version}},undefined,undefined,true)
      },
      stop:async()=>{await route('/api','POST',{revision:load().revision,scope,command:{action:'closeWork'}})},
      available:connected,
      verify:async()=>{
        requireThat(connected())
        await channel!.checkWork()
        const {view}=load()
        requireThat(connected()&&view.role==='a'&&view.work)
        return trial!.verifyChoice(view.work)
      }
    },deadline):undefined

  function snapshot() {
    syncPairing()
    const state = load()
    if (general && state.view.role !== 'c') {
      const { role, work } = state.view
      if (work && !work.closed && work.expires <= Date.now() && channel?.stopped()) {
        state.view.work = { id: work.id, closed: 'expired', expires: work.expires }
        save(state)
        return snapshot()
      }
      return { trial:trial && {...trial.view(work,state.revision),...(edition&&{alpha:{edition,project:projectMode,canKeep:process.env.PLANETARY_PROJECT_TRIAL==='1',reviewer:reviewer?.view(work,connected())}}),memory:requirements?.view(work),...(round && {round,learning:learning?.view(work,!!channel?.view().verified&&!channel.view().paused&&!channel.view().unavailable)}),
        ...(routed && {recipient:displayName(name),routes:routing?.view()})}, revision: state.revision, view: { role, work }, peerReady: !!pairing?.active(), channel: channel?.view() }
    }
    if (state.view.role !== 'c') {
      const before = JSON.stringify(state.view)
      if (state.view.role === 'b') expire(state.view, Date.now())
      else if (state.view.project) expireProject(state.view.project, Date.now())
      if (JSON.stringify(state.view) !== before) {
        save(state)
        return { ...load(), peerReady: pairing?.active() ?? false, channel: channel?.view() }
      }
    }
    if (box && state.view.role === 'c') {
      const messages = box.inbox()
      // The mailbox may have committed the previous reply before a process crash.
      // Advance the wire ID and revision together before accepting another write.
      const next = state.view.next
      if (next && messages.some(m => m.id === next && m.from === 'sam@example.test')) {
        state.view.next = randomUUID()
        save(state)
      }
      return { revision: state.revision, view: { role, messages, connections: box.connections(), general: process.env.PLANETARY_GENERAL === '1' } }
    }
    return { ...state, peerReady: pairing?.active() ?? false, channel: channel?.view() }
  }

  async function route(path: string, method: string, data: any, remote?: IncomingMessage, disconnected?: AbortSignal,fromProject=false) {
    syncPairing()
    if (remote) {
      requireThat(!channel && identity && authenticated(remote.socket, identity))
      const caller = remote.headers['planetary-enrollment']
      requireThat(typeof caller === 'string')
      identifier(caller)
      local.bind(identity.binding, caller, advisor => incoming(advisor, data, Date.now()))
    }
    if(path==='/api/first'){
      requireThat(project&&!remote)
      if(method==='POST')exact(data,'command,index,revision')
      return project(method==='POST'?data:undefined)
    }
    if (path === '/api/memory') {
      if(trial){
        const owner=local.load().view
        requireThat(edition&&owner.role!=='c'&&privatePreparation(data.command.action,owner.work,deadline,Date.now()),
          'Private preparation ends when this goal starts.')
        if(disconnected)disconnected=AbortSignal.any([disconnected,AbortSignal.timeout(Math.max(0,deadline-Date.now()))])
      }
      requireThat(!remote && memory && method === 'POST' && data.scope === scope)
      exact(data, data.command.action === 'read' ? 'command,scope' : 'command,revision,scope')
      if(skills){
        const cmd=data.command
        if(cmd.action==='capabilities'){
          exact(cmd,'action')
          return skills.current()
        }
        if(cmd.action==='reviewSkills'){
          exact(cmd,'action,approved')
          requireThat(cmd.approved===true)
          return consolidate(data.revision,false,disconnected)
        }
        if(cmd.action==='copySkill'){
          exact(cmd,'action,id')
          return skills.copy(cmd.id,data.revision)
        }
        if(['observe','overnight','confirmSkill','suspendSkill','resumeSkill','forgetSkill'].includes(cmd.action)){
          return skills.edit(cmd,data.revision)
        }
      }
      if(data.command.action==='taskStatus'){
        exact(data.command,'action,task')
        requireThat(data.revision===memory().current(Date.now()).revision)
        return {progress:tasks.status(data.command.task)}
      }
      if(data.command.action==='delegate'){
        requireThat(!pending&&disconnected,'Wait for the current review to finish or cancel it.')
        const controller=pending=new AbortController()
        const signal=AbortSignal.any([controller.signal,disconnected,AbortSignal.timeout(210000)])
        try{return await tasks.run(data.command,data.revision,()=>memory().current(Date.now()),signal)}
        finally{pending=undefined}
      }
      if (agent && ['history', 'coverage', 'learnLesson', 'replaceLesson', 'withdrawLesson', 'forgetLesson', 'checkLessons', 'reason', 'workRelevance'].includes(data.command.action)) {
        const cmd = data.command
        if (cmd.action !== 'reason' && cmd.action !== 'workRelevance') {
          if (!['history','checkLessons'].includes(cmd.action)) pending?.abort()
          if (cmd.action === 'coverage' || (['learnLesson','replaceLesson'].includes(cmd.action) && cmd.type === 'relationship')) await channel!.checkWork()
          return agent(cmd, data.revision, AbortSignal.timeout(12000))
        }
        requireThat(disconnected && !pending)
        const joint = role==='a' && cmd.action==='reason' &&
          ['combine','limits','synthesize','reconcilePeer','reconcileLocal','challenge','challengeFollowup'].includes(cmd.task)
        const controller = pending = new AbortController()
        const priority = joint && cmd.task==='combine' && cmd.judgment!==undefined
        const reads = priority && cmd.judgment ? 7 : 5
        const limit = analysisMs(cmd.reasoning,cmd.privateBrief,reads===7)
        let signal = AbortSignal.any([controller.signal, disconnected, AbortSignal.timeout(limit+(priority?priorityWaitMs:0))])
        try {
          if (joint) {
            // Reserve before polling can take the last available read. A poll
            // already in flight can outlast the browser's last snapshot.
            planningReads = reads
            await queue
            signal.throwIfAborted()
            const available = reads===7 ? channel!.view().priorityAt : channel!.view().synthesisAt
            if (available) {
              const ms = Math.max(0,available-Date.now()+10)
              requireThat(ms<=(priority?priorityWaitMs:8000),'Wait for the relay allowance before starting a joint review.')
              // Outside the queue so edits and cancellations remain immediate.
              // The collaboration and note deadlines stay unchanged.
              await wait(ms,undefined,{signal})
            }
          }
          if(priority)signal=AbortSignal.any([signal,AbortSignal.timeout(limit)])
          const refresh = async () => {
            // Extra rounds use ordinary relay capacity. Wait outside the
            // command queue so a local stop or edit can still interrupt.
            if (cmd.reasoning?.loop) {
              signal.throwIfAborted()
              const resume = channel!.view().resumeAt
              if (resume) await wait(Math.max(0,resume-Date.now()+10),undefined,{signal})
            }
            const check = queue.then(() => {
              signal.throwIfAborted()
              if (joint) {
                if (planningReads===reads) requireThat(!(reads===7?channel!.view().priorityAt:channel!.view().synthesisAt),
                  'Wait for the relay allowance before starting a joint review.')
                planningReads = Math.max(0,planningReads-1)
              }
              return channel!.checkWork()
            })
            queue = check.catch(() => undefined)
            await check
          }
          if (cmd.task !== 'plan' || (cmd.lessons?.length && channel!.view().verified)) await refresh()
          return await agent(cmd, data.revision, signal, refresh)
        } finally { planningReads = 0; pending = undefined }
      }
      if (data.command.action === 'compare' || data.command.action === 'privatePlan') {
        requireThat(!pending && disconnected, 'A comparison is already in progress.')
        pending = new AbortController()
        const signal = AbortSignal.any([pending.signal, disconnected, AbortSignal.timeout(analysisMs(data.command.reasoning,data.command.text))])
        const current = () => memory().current(Date.now())
        try {
          const run = data.command.action === 'compare' ? localComparison : privatePlan
          const result = await run(data.command, data.revision, current, signal)
          signal.throwIfAborted()
          requireThat(current().revision === result.revision)
          return result
        } finally { pending = undefined }
      }
      const result = memory().change(data.command, data.revision, Date.now())
      if (data.command.action !== 'read') pending?.abort()
      return result
    }
    if (path === '/api') {
      if (method === 'GET') return snapshot()
      // A revision is local to one workspace. Never authorize a write to
      // another workspace with the same revision, including after a restart.
      if (role !== 'c' && (scoped || channel || data.scope !== undefined)) requireThat(data.scope === scope)
      const { revision, command } = data
      const state = load()
      requireThat(revision === state.revision, 'This view has changed. Check the latest details and try again.')
      if(trial) {
        requireThat(!remote && channel && state.view.role!=='c')
        exact(data,'command,revision,scope')
        if(project&&command.action==='propose')requireThat(fromProject,'Start this question from the project shortlist.')
        if(edition&&command.action==='reviewerNote'){
          requireThat(reviewer&&(command.choice==='forget'||connected()))
          await reviewer.change(command,state.view.work,async()=>{await channel.checkWork();requireThat(connected())})
          return snapshot()
        }
        if(edition&&command.action==='offerReview'){
          requireThat(role==='b'&&!state.view.work&&!pending)
          const {until,wording}=reviewOffer(command,deadline,Date.now())
          requireThat(await channel.command({action:'offerWork',text:wording,model:false},until))
          return snapshot()
        }
        if(edition)requireThat(command.action!=='publishHelp'&&(command.action!=='propose'||!pending),
          'Finish private preparation before starting this task.')
        if(command.action==='sendResult'){
          const route=channel.view()
          requireThat(requirements&&route.verified&&!route.pending&&!route.queued&&!route.paused&&!route.unavailable)
        }
        if(command.action==='goalMemory'){
          requireThat(requirements)
          requirements.change(command,state.view.work)
          return snapshot()
        }
        let localCommand=command
        if(requirements&&['propose','contribute','allowRevision','supportRevision','acceptRevision'].includes(command.action)){
          const {stamp,...submission}=command
          requirements.verify(stamp,state.view.work)
          localCommand=submission
        }
        if(command.action==='workshopLesson'){
          requireThat(learning)
          await learning.change(command,state.view.work,()=>channel.checkWork())
          save(state)
          return snapshot()
        }
        if(command.action==='askVenue' && learning)
          requireThat(learning.view(state.view.work,false)?.overlap!=='','No common slot. Stop before contacting Sam.')
        let until:number|undefined
        if(command.action==='openWindow'){
          requireThat(routed && role==='b')
          until=contactWindow(command,Number(process.env.PLANETARY_SHARED_UNTIL),Date.now())
        }
        requireThat(!routed || command.action!=='publishHelp')
        if(['askVenue','readVenue','shareChoice'].includes(command.action))routing?.authorize(name,command)
        const step=await trial.act(until?{action:'publishHelp'}:localCommand,state.view.work,revision,()=>channel.checkWork())
        if(localCommand!==command)requirements!.verify(command.stamp,state.view.work)
        if(step){
          routing?.authorize(name,step)
          requireThat(await channel.command(step,until))
        }
        return snapshot()
      }
      // Dependencies of a copied suggestion stay on this node. Recheck
      // in the workspace queue before accepting the owner's release.
      if (data.lessonIds !== undefined) {
        requireThat(!remote && agent && ['replyWork','answerWork'].includes(command.action))
        await agent({action:'checkLessons',lessons:data.lessonIds},revision,AbortSignal.timeout(12000))
      }
      if (general) {
        pending?.abort()
        if(command.action==='prepareBackup'){
          requireThat(!remote&&method==='POST'&&member&&channel?.view().reserve&&channel.stopped()&&
            identity?.active()&&state.view.role==='a'&&!state.view.work)
          const now=Date.now()
          const prepared=backupObjective(command,name,member,now)
          state.view.work=prepared.work
          reserveOnce(local.db,prepared,now,()=>save(state))
          return snapshot()
        }
        if (['inviteHuman', 'sendHuman', 'checkHuman', 'receiptHuman', 'closeHuman'].includes(command.action)) {
          requireThat(channel?.stopped() && state.view.role === 'a' && state.view.work && mail)
          const replies = await general.human(state.view.work, command, mail, () => save(state))
          return { ...snapshot(), humanReplies: replies }
        }
      }
      if (channel && await channel.command(command)) return snapshot()
      if (state.view.role === 'a') {
        await organize(state.view, command, peer!, mail!, Date.now, () => save(state))
        if (channel && ['cancel', 'end', 'retryClose', 'clear'].includes(command.action) && !channel.stopped()) {
          // A listing or transport invitation can predate the task link.
          // Preserve the local stop even when the relay is unreachable.
          save(state)
          // closeLinks already attempted any live connection. Leave an
          // uncertain result visible until the owner explicitly retries.
          if (!channel.view().closing) {
            try { await channel.stop() }
            catch (error) { if (!channel.view().closing) throw error }
          }
          return snapshot()
        }
      } else if (state.view.role === 'b') {
        if (['publish', 'acceptConnection', 'share'].includes(command.action)) {
          requireThat(identity?.active(), 'Restore peer access before granting permission.')
        }
        advise(state.view, command, Date.now())
        if (command.action === 'publish' || command.action === 'withdraw') {
          discovery?.publishCapability(state.view.offer, Date.now())
        }
      }
      else if (command.action === 'acceptMail' || command.action === 'declineMail' || command.action === 'disconnectMail') {
        exact(command, 'action,channel,thread')
        box!.decide(command.thread, command.channel, command.action === 'acceptMail' ? 'accept' :
          command.action === 'declineMail' ? 'decline' : 'disconnect')
      } else {
        requireThat(command.action === 'reply')
        // Persist the next wire ID before any SMTP effect, even for an older profile.
        if (!state.view.next) {
          state.view.next = randomUUID()
          local.save(state)
          state.revision++
        }
        await box!.reply(command.thread, command.channel, command.body, state.view.next)
        state.view.next = randomUUID()
      }
      save(state)
      return snapshot()
    }
    if (box) {
      if (path === '/peer/connection') {
        exact(data, 'operation,ref')
        requireThat(isMailOperation(data.operation) && isMailRef(data.ref))
        const before = JSON.stringify(box.connections())
        const result = box.connection(data.operation, data.ref)
        if (before !== JSON.stringify(box.connections())) local.save(local.load())
        return result
      }
      if (path === '/peer/send') {
        box.receiveSimulated(data)
        return null
      }
      if (path === '/peer/status') return box.delivered(data.id, data.channel)
      requireThat(path === '/peer')
      return box.replies(data.thread, data.channel)
    }
    const state = local.load()
    requireThat(remote && state.view.role === 'b' && path === '/peer')
    const before = JSON.stringify(state.view)
    const previousOffer = state.view.offer
    const result = incoming(state.view, data, Date.now())
    // A reserved or expired listing leaves discovery. Never route a connection
    // packet, task, decision or result through the index.
    if (previousOffer && !state.view.offer) discovery?.withdrawCapability(Date.now())
    if (JSON.stringify(state.view) !== before) local.save(state)
    if (discovery && data.operation === 'discover' && result) {
      discovery.publishCapability(state.view.offer, Date.now())
      return discovery.discoverCollaborators(Date.now())
    }
    return result
  }

  // A slow or unreachable peer cannot stall another workspace's queue.
  let queue = Promise.resolve<unknown>(null)
  function dispatch(path: string, method: string, data: unknown, remote?: IncomingMessage, disconnected?: AbortSignal) {
    // Never queue a pause, correction or deletion behind model inference.
    if (!remote && path === '/api/memory' && inferenceAction((data as {command?: {action?: string}})?.command?.action)) {
      return route(path, method, data, remote, disconnected)
    }
    const run = queue.then(() => route(path, method, data, remote))
    queue = run.then(() => undefined, () => undefined)
    return run
  }
  if (channel) {
    // Serialize background receipt processing with this owner's decisions.
    // Avoid a timer backlog when either the owner or the relay is slow.
    const schedule = () => setTimeout(() => {
      // During a joint review the explicit checks pull for withdrawals
      // between calls. Do not spend their remaining quota on duplicate polls.
      queue = queue.then(() => channel.tick(planningReads + teamReads)).catch(() => undefined).finally(schedule)
    }, 240).unref()
    schedule()
  }
  function evidence(){
    const {revision,view}=local.load()
    const c=channel?.view()
    return {revision,work:view.role==='a'?view.work:undefined,available:!!(c?.team&&c.verified&&
      !c.paused&&!c.unavailable&&!c.closing&&!c.pending&&!c.queued&&identity?.active())}
  }
  async function refresh(signal:AbortSignal){
    // Leave room for a fetch and its acknowledgement. Check inside the
    // serialized operation, then wait outside it so the owner can still stop.
    teamReads+=2
    try{
      while(true){
        const run=queue.then(async()=>{
          signal.throwIfAborted()
          requireThat(channel&&evidence().available)
          const resume=channel.view().resumeAt
          if(resume)return resume
          await channel.checkWork()
          return 0
        })
        queue=run.catch(()=>undefined)
        const resume=await run
        if(!resume)return
        await wait(Math.max(100,Math.min(61000,resume-Date.now()+10)),undefined,{signal})
      }
    }finally{teamReads-=2}
  }
  return { name, scope, dispatch, evidence, refresh }
}
