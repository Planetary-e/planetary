import {hour,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {digest} from '../tools/runner.ts'
import {transition} from '../tools/software.ts'
import {question,reportMatch} from '../tools/skill-query.ts'
import {teach} from './personal.ts'
import {slots,type Instance,type SoftwareBook} from './software.ts'

// A bounded, project-local skill. Its instructions cannot select an action.
// Composition joins two read-only reports, never one app's state into another.
export type ReportSkill={phrase:string,partner?:string,version:number,runs:number,ms:number,failed?:true}
export type SkillAction={kind:'libraryAnswer',id:'library',message:string}|{kind:'describeReport',id:string,phrase:string,partner:string}|
  {kind:'enableSkill'|'disableSkill'|'forgetSkill',id:string}|{kind:'readSkill',id:string,message:string}

function source(t:Instance){
  return !t.origin&&!t.personal&&t.program.runtime==='app-1'&&t.fingerprint===digest(t.program)
}
export function normalizeSkills(book:SoftwareBook,time:number){
  const tools=slots(book).map(s=>s.active!)
  let changed=false
  for(const t of tools){
    if(!t.skill)continue
    const partner=t.skill.partner?tools.find(p=>p.id===t.skill!.partner&&p!==t&&source(p)):undefined
    if(!source(t)||t.skill.partner&&!partner){
      delete t.skill
      changed=true
    }
    if(t.reportUntil!==undefined&&(!t.skill||t.reportUntil<=time||
      [t,...partner?[partner]:[]].some(p=>p.disabled||p.restored||!p.result||p.until< t.reportUntil!))){
      delete t.reportUntil
      delete t.questions
      changed=true
    }
  }
  return changed
}

export function checkedSkill(skill:ReportSkill){
  const {phrase,partner,version,runs,ms}=skill
  requireThat(teach(phrase)===phrase&&(partner===undefined||typeof partner==='string'&&/^[a-f0-9-]{36}$/u.test(partner))&&
    Number.isSafeInteger(version)&&version>=1&&Number.isSafeInteger(runs)&&runs>=0&&Number.isFinite(ms)&&ms>=0)
  return {phrase,partner,version,runs,ms,...(skill.failed===true&&{failed:true as const})}
}

export async function reviseSkill(book:SoftwareBook,action:Exclude<SkillAction,{kind:'libraryAnswer'}>,visible:SoftwareBook|undefined,time:number,until:number){
  shape(action,action.kind==='describeReport'?'id,kind,partner,phrase':action.kind==='readSkill'?'id,kind,message':'id,kind')
  const tools=slots(book).map(s=>s.active!)
  const t=tools.find(p=>p.id===action.id)
  requireThat(t&&source(t))
  if(action.kind==='disableSkill'||action.kind==='forgetSkill'){
    requireThat(t.skill)
    delete t.reportUntil
    delete t.questions
    if(action.kind==='forgetSkill')delete t.skill
    return
  }
  const defining=action.kind==='describeReport'
  const skill=defining?checkedSkill({phrase:teach(action.phrase),partner:action.partner===''?undefined:action.partner,
    version:(t.skill?.version??0)+1,runs:0,ms:0}):t.skill
  requireThat(skill)
  const members=[t]
  if(skill.partner){
    const partner=tools.find(p=>p.id===skill.partner)
    requireThat(partner&&partner!==t&&source(partner))
    members.push(partner)
  }
  requireThat(members.every(p=>!p.disabled&&!p.restored&&p.result&&time<p.until),'Open each active app before using this skill.')
  const reading=action.kind==='readSkill'
  const active=slots(visible).map(s=>s.active!)
  if(reading){
    requireThat(typeof action.message==='string'&&action.message.length<=240&&question(action.message)===skill.phrase&&
      reportMatch(active,action.message,time)?.id===t.id&&t.reportUntil&&t.reportUntil>time)
  }else{
    requireThat(!active.some(p=>p.id!==t.id&&p.questions?.includes(skill.phrase)),'Choose a different report question.')
  }
  // Trial before approval, recheck after recovery, and never persist the redraw.
  const start=performance.now()
  const reports:string[]=[]
  try{
    for(const p of members){
      const result=await transition(p.program,p.result!.state,'resume')
      reports.push(p.program.name+'\n'+result.text)
    }
  }catch(error){
    if(defining)throw error
    const deadline=t.reportUntil
    delete t.questions
    delete t.reportUntil
    skill.failed=true
    return {failed:true,deadline}
  }
  delete skill.failed
  if(reading){
    skill.runs++
    skill.ms+=performance.now()-start
    return {text:reports.join('\n\n'),deadline:t.reportUntil!}
  }
  if(defining){
    t.skill=skill
    delete t.reportUntil
    delete t.questions
  }else{
    requireThat(action.kind==='enableSkill')
    t.questions=[skill.phrase]
    t.reportUntil=Math.min(until,time+168*hour,...members.map(p=>p.until))
  }
}

// A projection of the ledger. Stable application ID across an update,
// separate installation ID to bind a call to a version and a project.
export function describeCapability(book:SoftwareBook,id:string,time:number){
  const t=slots(book).find(s=>s.active?.id===id)?.active
  if(!t||t.fingerprint!==digest(t.program)||time>=t.until)return
  const p=book.personal?.find(a=>a.installed===t.id)
  const {name,runtime,fields}=t.program
  const report=t.questions&&t.reportUntil&&t.reportUntil>time&&!t.disabled&&!t.restored
  return {
    id:t.personal??t.lineage??id,installation:id,name,type:runtime==='app-1'?'application':'tool',
    purpose:p?.purpose??t.skill?.phrase??t.routine?.formula??name,
    owner:'this node',version:p?.version??t.edition??1,created:p?.created??t.created,modified:p?.modified??t.modified,
    provenance:p?'Reviewed EXP-176 family':t.origin?'Source-dependent copy':t.learnedFrom?'Repeated work':'Project',
    runtime,fingerprint:t.fingerprint,dependencies:[t.link?.query,t.service?.source,t.skill?.partner].filter(Boolean),
    permissions:'Local owner approval in the current project',privacy:'private',sharing:'none',
    retention:p?'Owner retained':t.until,maintenance:p?.issue??(t.skill?.failed?'Report failed':t.disabled?'Paused':'No reported fault'),
    recovery:t.restored||p?.restored?'Needs revalidation':'Subject to public backup eligibility',
    usage:{runs:t.runs,elapsedMs:t.ms,reportRuns:t.skill?.runs,reportMs:t.skill?.ms},
    validation:p?.tests??[],limitations:p?.limitations??'Check correctness independently.',
    inputSchema:{type:'object',properties:Object.fromEntries(Object.entries(fields).map(([k,type])=>[k,{type}])),
      required:Object.keys(fields),additionalProperties:false},
    outputSchema:{type:'object',required:['text','state'],properties:{text:{type:'string'},state:{type:'object'}},additionalProperties:false},
    sideEffects:'Owner actions can change local records.',
    ...((p||t.skill)&&{skill:{version:t.skill?.version??p!.version,operation:p?'report':'readSkill',
      instructions:p?.instructions??'Read the saved app reports in order. Never apply an edit.',
      effects:'Read only. Usage is counted.',enabled:!!report,...(report&&{phrases:t.questions,until:t.reportUntil})}})
  }
}

export function describeLibrary(book:SoftwareBook,mode:'project'|'attention'){
  const lines=slots(book).flatMap(({active:t})=>{
    if(!t)return []
    const app=book.personal?.find(a=>a.id===t.personal)
    const issue=app?.issue??(t.skill?.failed?'Report failed. Check the apps and enable again.':t.restored?'Review after recovery':t.disabled?'Paused':
      t.service?.failed?'Automatic update failed':t.conflict?'Conflicting answers':undefined)
    if(mode==='attention'&&!issue&&!app?.change)return []
    const status=issue??(mode==='attention'?app?.change:app?.purpose??t.routine?.formula??'Available in Tools & apps')
    const report=t.questions?.[0]
    return [t.program.name+' — '+status+(report?' Try “'+report+'?”':'')]
  })
  return lines.length?'In this project\n'+lines.join('\n'):(mode==='attention'?
    'No app warnings in this project. Check the results before relying on them.':'No apps or programs are installed in this project.')
}
