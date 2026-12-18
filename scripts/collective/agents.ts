import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import {join} from 'node:path'
import {notebook} from '../../src/memory.ts'
import {experience,selectLessons} from '../../src/experience.ts'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand,type Work} from '../../src/collaboration.ts'
import {strongMatch} from '../../src/match-priority.ts'
import {assigned,skills} from './cases.ts'

export type Hits=[number,number][][]
export function candidates(hits:Hits,skill:number){
  const pool=hits[skill].filter(([,n])=>strongMatch(n/512)).slice(0,2)
  assert.equal(pool.length,2)
  return pool
}
export function invite(goal:string,offer:number,history:boolean){
  const now=Date.now(),nonce=randomUUID()
  const a=begin('a',{action:'objective',objective:goal,criteria:'The full inclusive range that works for both sources, or report no common range.'},now)
  const b=begin('b',{action:'offerWork',text:skills[Math.floor(offer/2)][1+offer%2],model:false},now)
  let bytes=0
  function send(side:'a'|'b',cmd?:WorkCommand){
    const time=Date.now()
    const [from,to]=side==='a'?[a,b]:[b,a]
    const kind=cmd?decide(from,side,cmd,time)!:'offer'
    const message=projectMessage(from,side,kind,nonce,time)
    const serialized=JSON.stringify(message)
    assert(!serialized.includes('PRIVATE_CANARY'))
    bytes+=Buffer.byteLength(serialized)
    applyMessage(to,side==='a'?'b':'a',message,time)
  }
  send('b')
  send('a',{action:'inviteWork',history})
  send('b',{action:'decideWork',accept:true,history})
  return {a,b,offer,send,bytes:()=>bytes}
}
export type Link=ReturnType<typeof invite>
function mutual(link:Link){
  liveWork(link.a,Date.now())
  liveWork(link.b,Date.now())
  return !!(link.a.mutual&&link.b.mutual&&link.a.decision==='accepted'&&link.b.decision==='accepted')
}

// Each simulated owner has an independent vault. Only that owner's functions
// can read the key. Close and reopen SQLite on every episode.
export function assistant(root:string,id:number){
  const key=randomBytes(32)
  const name='person-'+id
  const path=join(root,name+'.sqlite')
  return ()=>{
    const db=new DatabaseSync(path)
    const book=notebook(db,{key:()=>key,name,role:id===5?'a':'b'})
    const history=(peer:string)=>experience(db,()=>key,peer)
    const now=()=>Date.now()
    const read=()=>book.current(now())
    function remember(text:string){
      return book.change({action:'remember',kind:'knowledge',text,hours:24,approved:true},read().revision,now()).notes.at(-1)!
    }
    if(!read().revision){
      remember('PRIVATE_CANARY_'+randomUUID())
      remember(id===5?'Coordinate two approved contributions.':skills.flatMap((s,i)=>[0,1].flatMap(k=>assigned(2*i+k)===id?[s[1+k]]:[])).join(' '))
    }
    const method=()=>history('').list(now()).find(v=>v.type==='method')
    const pair=(l:Link)=>history('organizer-'+assigned(l.offer))
    const record=(skill:number)=>'Reviewed coverage for '+skills[skill][0]
    return {
      close:()=>db.close(),
      approvedObservation(text:string){
        const note=remember(text)
        const opened=read().notes.find(n=>n.id===note.id&&!n.paused)!
        assert(opened&&opened.expires>now()&&!opened.text.includes('PRIVATE_CANARY'))
        book.change({action:'forget',id:note.id},read().revision,now())
        return opened.text
      },
      // The scripted owner supplies the same convention whenever it is
      // unavailable. Learning saves another consultation, never extra evidence.
      convention(unit:string,retain:boolean){
        const note=unit==='number of guests'?'Places held for others are excluded from guest totals.':'Only start times leaving the entire activity before closing are allowed.'
        const found=read().notes.find(n=>n.text===note&&!n.paused)
        if(!found&&retain)remember(note)
        return {text:found?.text??note,recalled:!!found}
      },
      procedure(){
        const previous=method()
        if(previous)return selectLessons([previous],[previous.id],false,now()).method
      },
      reflect(ok:boolean){
        if(method())return false
        const lesson=id===5?
          'Compare lower ends first and keep the greater one. Keep the smaller upper end. If the ends cross there is no shared interval.':
          'Express strict limits as the next allowed integer. Subtract any protected amount once. Return only my own range.'
        history('').learn({type:'method',approved:true,text:lesson,outcome:ok?'accepted':'rejected',
          reason:ok?'Preserve the checked procedure.':'The owner corrected the procedure after this attempt.'},false,now())
        return true
      },
      preference(link:Link,skill:number){
        if(!mutual(link))return 0
        const past=pair(link).list(now()).filter(l=>l.type==='relationship'&&l.text===record(skill)).slice(0,4)
        return past.reduce((s,l)=>s+(l.outcome==='accepted'?1:-1),0)/(past.length+2)
      },
      feedback(link:Link,skill:number,accept:boolean,retain:boolean){
        const mutualNow=mutual(link)
        const reason=accept?'Provided a current source.':'No current source available.'
        decide(link.a,'a',{action:'reviewWork',reason,accept},now())
        if(!retain)return
        assert(mutualNow)
        const store=pair(link),old=store.list(now()).filter(l=>l.type==='relationship')
        // Simulated owners approve a rolling six-event window per peer.
        if(old.length>=6)store.forget(old.at(-1)!.id)
        store.learn({type:'relationship',text:record(skill),outcome:link.a.outcome!,approved:true,reason},mutualNow,now())
      }
    }
  }
}

export function select(pools:Link[][],score:(link:Link,slot:number)=>number){
  const pairs=pools[0].flatMap(a=>pools[1].filter(b=>assigned(a.offer)!==assigned(b.offer)).map(b=>[a,b]))
  assert(pairs.length)
  const total=(p:Link[])=>score(p[0],0)+score(p[1],1)
  return pairs.sort((a,b)=>total(b)-total(a))[0]
}
export function projected(work:Work){
  liveWork(work,Date.now())
  assert(work.decision==='accepted'&&work.request?.model&&work.response?.model&&work.response.team&&!work.outcome&&!work.clarification)
  return work.response.text
}
