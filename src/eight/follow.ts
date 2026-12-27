import {tested} from './reader-evidence.ts'
import {localReading,type PersonalRule} from './designed-reader.ts'
import {discover,dismiss,type Discovery,type Offer} from './discovery.ts'
import {learnWording,readWording,suggestion,type Frame,type Hint,type Reading} from './language.ts'
import {randomUUID} from 'node:crypto'
import {hour,line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {digest} from '../tools/runner.ts'
import {checked,signals} from '../tools/follow-program.ts'
import {pack,unpack,resolve,synthesize,validate,type Signal,type Label,type Method,type Example} from '../tools/follow.ts'
import type {Workspace} from '../objective/workspace.ts'

export type Action=
 | {kind:'add',person:string,item:string,direction:'me'|'them',signal:Signal,source?:string,sample?:string,rejectShortcut?:string}
 | {kind:'correct',id:string,signal:Signal,label:Label}
 | {kind:'forget',id:string}
 | {kind:'import',file:string}
 | {kind:'teach',text:string}
 | {kind:'activate',id:string}
 | {kind:'acceptShortcut'|'skipShortcut',id:string}
 | {kind:'observeMessages'|'stopObserving'|'undoShortcut'}
 | {kind:'testRecovered'|'discardRecovered'|'run'|'learn'|'disable'|'enable'|'rollback'|'retire'|'stopLearning'|'discard'|'clear'}
export type Version={wording?:Frame[],origin?:'copy'|'owner'|'observed',id:string,number:number,rules:Example[],checks:number}
type Row={id:string,person:string,item:string,direction:'me'|'them',signal:Signal,label:Label,
  source:string,at:number,manual:boolean,linked:boolean}
type Recovered=Pick<Version,'number'|'checks'|'rules'>
export type Panel={recovered?:Recovered,readers:PersonalRule[],observing?:true,shortcut?:Offer,usingShortcut?:true,withdrawn?:true,rows:Row[],sources:{id:string,title:string}[],active?:Version,pending?:Version,previous?:Version,
  enabled:boolean,learning:boolean,examples:number,runs:number,until?:number,paused:boolean}
type RecordRow=Row&{sample?:string,link?:string,fingerprint?:string,judged?:true}
export type Book={recovered?:Recovered,discovery?:Discovery,project:string,rows:RecordRow[],until:number,learning:boolean,enabled:boolean,
  serial:number,runs:number,active?:Version,pending?:Version,previous?:Version}
type Mail={id:string,project:string,until:number,phase:string,task:{kind:string,to?:string,subject?:string},
  receipt?:{ended?:string,reply?:{mid:string}}}
type Source={content?:string,hint?:Hint,id:string,title:string,until:number,fingerprint:string}
const lifetime=168*hour
export function references(state:Workspace,project:string,jobs:Mail[],time:number){
  const sources:Source[]=[]
  const goal=state.goals.find(g=>g.id===project&&!g.closed)
  if(!state.personal||!goal)return sources
  for(const d of goal.documents??[])sources.push({id:'doc-'+d.id,title:d.name,content:d.text,until:time+lifetime,fingerprint:digest(d)})
  for(const n of state.notes){
    const until=Math.min(n.until,n.validUntil??Infinity)
    if(n.project===project&&n.state==='confirmed'&&!n.claim&&time<until)
      sources.push({id:'note-'+n.id,content:n.text,title:n.source+' · '+n.text.slice(0,60),until,fingerprint:digest(n)})
  }
  for(const turn of goal.thread??[]){
    if(turn.at>time||turn.at+lifetime<=time||(turn.source==='chatgpt'&&!turn.route))continue
    const fingerprint=digest([turn.message,turn.at,turn.source])
    sources.push({id:'turn-'+fingerprint,content:turn.message,hint:turn.work?.followHint,
      title:'My message · '+new Date(turn.at).toISOString().slice(0,16).replace('T',' ')+' UTC',
      until:turn.at+lifetime,fingerprint})
  }
  for(const j of jobs){
    if(j.project!==project||j.phase!=='accepted'||j.task.kind!=='outreach'||!j.task.to||
      !j.receipt||j.receipt.ended||j.until<=time)continue
    sources.push({id:'mail-'+j.id,title:'Email · '+j.task.to+' · '+j.task.subject,until:j.until,
      fingerprint:digest([j.id,j.receipt.reply?.mid??null])})
  }
  return sources
}

// Keep source identity outside the method. On a superseding email the old
// judgment cannot apply to the new message. Its text never enters this tool.
export function refresh(book:Book,sources:Source[]){
  let changed=false
  const d=book.discovery
  if(d?.active&&!discover(sources,d)){
    dismiss(d,d.active.rule)
    d.withdrawn=true
    changed=true
  }
  book.rows=book.rows.filter(row=>{
    if(!row.link)return true
    const src=sources.find(s=>s.id===row.link)
    if(src&&row.fingerprint===src.fingerprint)return true
    changed=true
    if(!src||!row.link.startsWith('mail-'))return false
    row.fingerprint=src.fingerprint
    row.signal='unclear'
    row.label='review'
    row.manual=false
    return true
  })
  return changed
}
export type Candidate={shortcut?:string,quote:string,via:string,source?:string,title:string,result:Reading}
export type Scan={candidates:Candidate[],omitted:boolean,examined:number}
function readers(book?:Book,shortcut?:Offer):PersonalRule[]{
  const rules=book?.enabled&&book.learning?[...book.active?.wording??[]]:[]
  if(shortcut)rules.push(shortcut.rule)
  return rules.map(rule=>({rule,tested:tested(rule)}))
}
export function scan(book:Book|undefined,sources:Source[],target:string,draft?:string):Scan{
  const lines=target==='draft'?[{id:'',title:'Your words',content:text(draft!,480),hint:undefined}]:
    target==='messages'?sources.filter(s=>s.id.startsWith('turn-')).reverse():
      sources.filter(s=>s.id===target&&s.content)
  requireThat(target==='messages'||lines.length===1,'Select a current note or document.')
  const shortcut=book?.discovery?.active&&discover(sources,book.discovery)
  const rules=readers(book,shortcut)
  // Older owner-approved wording stays available during explicit private
  // review. It can never displace an interpretation in a background scan.
  const manual=target==='draft'?rules.filter(x=>!x.tested).map(x=>x.rule):[]
  const candidates:Candidate[]=[]
  let examined=0
  for(const src of lines){
    const excerpts=src.content!.split(/\r?\n|(?<=[.!?])\s+/u).map(x=>x.trim()).filter(Boolean)
    for(const quote of excerpts){
      if(examined>=120||candidates.length>=24)return {candidates,examined,omitted:true}
      examined++
      if(Buffer.byteLength(quote)>480)return {candidates,examined,omitted:true}
      const span=excerpts.length===1?src.hint:undefined
      const local=localReading(quote,rules)
      let {result,via}=suggestion(quote,manual,span,true)
      if(local){
        if((result&&result!=='review'&&(result.person!==local.result.person||result.item!==local.result.item||
          result.direction!==local.result.direction||result.signal!==local.result.signal))||via==='Disagreement'){
          result='review';via='Disagreement'
        }else{
          result=local.result
          via='Tested shortcut'
        }
      }
      const used=shortcut&&(via==='Tested shortcut'&&local?.matched===shortcut.rule||
        via==='Your wording'&&readWording(quote,[shortcut.rule]).used)
      if(result||target==='draft')candidates.push({quote,via,title:src.title,...(src.id&&{source:src.id}),
        ...(used&&{shortcut:shortcut.id}),result})
    }
  }
  return {candidates,examined,omitted:false}
}
function examples(b:Book){
  return b.rows.flatMap(r=>r.judged&&!r.linked?[{signal:r.signal,label:r.label}]:[])
}
export function panel(book:Book|undefined,sources:Source[],paused:boolean):Panel{
  const d=book?.discovery
  const shortcut=d&&!paused?discover(sources,d,book.active?.wording):undefined
  return structuredClone({recovered:paused?undefined:book?.recovered,readers:paused?[]:readers(book,d?.active?shortcut:undefined),
    ...(d&&{observing:true as const,withdrawn:d.withdrawn,
      ...(!paused&&{shortcut,usingShortcut:d.active?true as const:undefined})}),
    sources:paused?[]:sources.map(({id,title})=>({id,title})),
    rows:!book||paused?[]:book.rows.map(({link,fingerprint,judged,sample,...row})=>row),
    enabled:!!book?.enabled&&!paused,learning:!!book?.learning,examples:book?.learning?examples(book).length:0,
    runs:book?.runs??0,paused,active:book?.active,pending:book?.pending,previous:book?.previous,until:book?.until})
}
const method=(v:Version):Method=>({format:'planetary.case.1',rules:v.rules})
function stop(b:Book){
  b.enabled=b.learning=false
  delete b.discovery
  delete b.recovered
  delete b.active
  delete b.pending
  delete b.previous
  for(const row of b.rows){delete row.sample;if(!row.manual)row.label='review'}
}
function text(value:string,max:number){
  const clean=line(value,max)
  requireThat(Buffer.byteLength(clean)<=max&&!/[\p{Cf}\u2028\u2029]/u.test(clean))
  return clean
}
function instruction(value:string):Example{
  const words=text(value,160).toLowerCase().replace(/^please\s+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ')
  if(/^(?:keep|leave) (?:progress )?updates? open$/.test(words))return {signal:'update',label:'open'}
  if(/^(?:exclude|hide|defer) paused (?:requests|items)$/.test(words))return {signal:'paused',label:'defer'}
  if(/^review (?:progress )?updates?$/.test(words))return {signal:'update',label:'review'}
  if(/^review paused (?:requests|items)$/.test(words))return {signal:'paused',label:'review'}
  throw Error('Try “Keep progress updates open”, “Review progress updates”, “Exclude paused requests” or “Review paused requests”.')
}
const same=(v:Version|undefined,m:Method)=>v&&pack(method(v))===pack(m)
async function learnChoice(b:Book,signal:Signal,label:Label){
  const conflicts=(v?:Version)=>v?.rules.some(r=>r.signal===signal&&r.label!==label)
  if(conflicts(b.active)){b.enabled=false;delete b.active}
  if(conflicts(b.previous)||!b.active)delete b.previous
  await propose(b)
}
async function propose(b:Book,edit?:Example){
  const data=examples(b)
  const observed=synthesize(data)
  if(!observed){delete b.pending;return}
  const rules=edit?(b.pending??b.active)?.rules??observed.rules:observed.rules
  const proposed:Method=edit?{format:'planetary.case.1',rules:signals.flatMap(signal=>
    edit.signal===signal?[edit]:rules.filter(x=>x.signal===signal))}:observed
  const wording=learnWording(b.rows.flatMap(r=>r.sample&&r.judged&&!r.linked&&r.label==='open'?
    [{person:r.person,item:r.item,signal:r.signal,direction:r.direction,sentence:r.sample}]:[]))
  const matches=(v?:Version)=>same(v,proposed)&&JSON.stringify(v?.wording??[])===JSON.stringify(wording)
  if(matches(b.active)){delete b.pending;return}
  if(matches(b.pending))return
  // An owner revision changes future defaults only. Test the changed
  // class against that instruction. Earlier decisions remain on their rows.
  const checks=await validate(proposed,data,undefined,edit)
  const number=++b.serial
  b.pending={origin:edit?'owner':'observed',...(wording.length&&{wording}),id:digest([b.project,number,pack(proposed),wording]),number,rules:proposed.rules,checks}
}

// The personal agent and the owner view use the same headless execution.
// The host commits this isolated copy only after rechecking the live grant.
async function apply(b:Book,now:number){
  const active=b.enabled?b.active:undefined
  const events=b.rows.map(r=>({project:b.project,source:r.id,person:r.person,item:r.item,
    signal:r.signal,direction:r.direction,at:r.at,until:b.until}))
  const findings=await resolve(active&&method(active),events,b.project,now)
  requireThat(findings.length===b.rows.length)
  for(const [i,row] of b.rows.entries()){
    requireThat(findings[i].source===row.id)
    if(!row.manual)row.label=findings[i].label
  }
  if(active&&b.rows.some(r=>!r.manual))b.runs++
}

export async function revise(original:Book|undefined,project:string,now:number,sources:Source[],a:Action){
  const b:Book=original?structuredClone(original):{project,rows:[],until:now+lifetime,serial:0,
    enabled:false,learning:false,runs:0}
  requireThat(b.project===project&&now<b.until&&a&&typeof a==='object')
  switch(a.kind){
    case 'observeMessages':
      shape(a,'kind')
      requireThat(!b.discovery)
      b.discovery={skipped:[]}
      break
    case 'acceptShortcut':case 'skipShortcut':{
      shape(a,'id,kind')
      const d=b.discovery
      requireThat(d&&!d.active)
      const offer=discover(sources,d,b.active?.wording)
      requireThat(offer&&offer.id===a.id,'The examples changed. Check this shortcut again.')
      if(a.kind==='skipShortcut')dismiss(d,offer.rule)
      else{
        const {id,proof,rule}=offer
        d.active={id,proof,rule}
        delete d.withdrawn
      }
      break
    }
    case 'undoShortcut':
      shape(a,'kind')
      requireThat(b.discovery?.active)
      dismiss(b.discovery,b.discovery.active.rule)
      break
    case 'stopObserving':
      shape(a,'kind')
      requireThat(b.discovery)
      delete b.discovery
      break
    case 'add':{
      const fields=a.sample!==undefined?'direction,item,kind,person,sample,signal':a.source===undefined?
        'direction,item,kind,person,signal':'direction,item,kind,person,signal,source'
      shape(a,a.rejectShortcut===undefined?fields:fields.replace('person,','person,rejectShortcut,'))
      if(a.rejectShortcut!==undefined){
        const d=b.discovery
        requireThat(d?.active&&d.active.id===a.rejectShortcut)
        dismiss(d,d.active.rule)
        d.withdrawn=true
      }
      const person=text(a.person,80),item=text(a.item,240)
      requireThat(b.rows.length<128&&signals.includes(a.signal)&&(a.direction==='me'||a.direction==='them'))
      requireThat(!b.rows.some(r=>r.person===person&&r.item===item),'Review the existing item for this person first.')
      const src=sources.find(s=>s.id===a.source)
      requireThat(a.source===undefined||src,'This source is no longer available.')
      const sample=a.sample===undefined?undefined:text(a.sample,480)
      if(sample)requireThat(!src&&b.learning&&['request','promise','update'].includes(a.signal)&&
        sample.includes(person)&&sample.includes(item),'Use your own words, with the exact name and item.')
      const manual=!!sample||!src&&!b.enabled&&(a.signal==='request'||a.signal==='promise')
      b.rows.push({id:randomUUID(),person,item,direction:a.direction,signal:a.signal,at:now,manual,
        source:src?.title??'Owner note',linked:!!src,label:manual?'open':'review',
        ...(sample&&{sample,judged:true as const}),...(src&&{link:src.id,fingerprint:src.fingerprint})})
      if(sample)await learnChoice(b,a.signal,'open')
      break
    }
    case 'correct':{
      shape(a,'id,kind,label,signal')
      const row=b.rows.find(r=>r.id===a.id)
      requireThat(row)
      const choice=checked({signal:a.signal,label:a.label})
      // Reclassifying a training example removes its old support. Neither
      // rollback nor re-enabling can revive a version based on that evidence.
      if(row.judged&&(row.signal!==choice.signal||row.label!==choice.label)){
        const learning=b.learning
        stop(b)
        b.learning=learning
      }
      Object.assign(row,choice,{manual:true,at:now})
      if(!row.linked){
        row.judged=true
        if(b.learning)await learnChoice(b,a.signal,a.label)
      }
      break
    }
    case 'forget':{
      shape(a,'id,kind')
      const row=b.rows.find(r=>r.id===a.id)
      requireThat(row)
      b.rows=b.rows.filter(r=>r!==row)
      if(row.judged)stop(b)
      break
    }
    case 'activate':
      shape(a,'id,kind')
      requireThat(b.learning&&b.pending&&a.id===b.pending.id)
      b.previous=b.active
      b.active=b.pending
      delete b.pending
      b.enabled=true
      break
    case 'import':
      shape(a,'file,kind')
      return importTrial(b,a.file,now)
    case 'teach':
      shape(a,'kind,text')
      requireThat(b.learning&&(b.active||b.pending),'Review two similar items and enable learning first.')
      await propose(b,instruction(a.text))
      break
    default:
      shape(a,'kind')
      switch(a.kind){
        case 'run':if(!original)return undefined;break
        case 'testRecovered':{
          requireThat(b.recovered&&!b.active&&!b.pending&&!b.learning)
          const file=pack({format:'planetary.case.1',rules:b.recovered.rules})
          delete b.recovered
          b.learning=true
          // The same finite-vocabulary trial and owner evidence requirements
          // apply to a recovered rule and a copy from another node.
          return importTrial(b,file,now)
        }
        case 'discardRecovered':requireThat(b.recovered);delete b.recovered;break
        case 'learn':requireThat(!b.learning);delete b.recovered;b.learning=true;await propose(b);break
        case 'discard':requireThat(b.pending);delete b.pending;break
        case 'disable':requireThat(b.enabled);b.enabled=false;break
        case 'enable':requireThat(b.active&&!b.enabled);b.enabled=true;break
        case 'rollback':
          requireThat(b.active)
          if(b.previous)[b.active,b.previous]=[b.previous,b.active]
          else b.enabled=false
          break
        case 'retire':case 'stopLearning':stop(b);break
        case 'clear':return undefined
        default:requireThat(false)
      }
  }
  await apply(b,now)
  return b
}

// The caller authorizes release to one destination separately. There is
// no identity, grant, history, local version or feedback in these bytes.
export function approvedCopy(book:Book,now:number){
  requireThat(book.learning&&book.enabled&&book.active&&book.until>now)
  return pack(method(book.active))
}
export async function importTrial(original:Book,file:string,now:number){
  const b=structuredClone(original)
  requireThat(b.learning&&b.until>now&&!b.pending,'Enable learning and finish the current trial first.')
  const incoming=unpack(file),data=examples(b)
  requireThat(!same(b.active,incoming)&&data.length>=2&&incoming.rules.every(r=>{
    const sameSignal=data.filter(x=>x.signal===r.signal)
    return sameSignal.length&&sameSignal.every(x=>x.label===r.label)
  }),'Check every rule against your own decisions first.')
  const checks=await validate(incoming,data)
  const number=++b.serial
  b.pending={origin:'copy',id:digest([b.project,number,file]),number,rules:incoming.rules,checks}
  return b
}
