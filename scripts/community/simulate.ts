import assert from 'node:assert/strict'
import {recommendRetry} from '../../src/availability.ts'
import {precontact,strongMatch} from '../../src/match-priority.ts'
import {blackout,distance,district,draw,phase,resident,type City,type Goal,type Listing} from './district.ts'
import {exchange} from './exchange.ts'
import {code,question,type Signals} from './wording.ts'

export const arms=['roster','desk','rank','clarify','rotate','repeat','window'] as const
export type Arm=typeof arms[number]
type Entry={p:Listing,score:number}
type Booking={role:number,person:number,until:number,withdraw:number,link:NonNullable<ReturnType<typeof exchange>>}
type Failure='noMatch'|'late'|'decline'|'wrong'|'busy'|'offline'|'cancel'|'withdraw'
export type Result={success:boolean,newSource:boolean,elapsed:number,contacts:number,questions:number,wrong:number,
  declines:number,busy:number,offline:number,expires:number,withdrawals:number,history:number,
  partial:number,bytes:number,reason:Failure|'done'}
export type Visible={id:number,score:number,blocks:number,tie:number,tried:boolean}
export type Choose=(pool:Visible[],minutes:number,size:number)=>number|undefined
export type Availability={optIn:number,lag:number,holdBusy:boolean,floor:number,retriesOnly?:boolean,keepTies?:boolean,oneTie?:boolean,withTime?:boolean}
// Synthetic owner decisions only. Each change limits visibility and cannot
// restore a withdrawn listing or override an existing capacity pause.
export type ListingReview={uptake:number,timing:'none'|'only'|'start'|'last',check?:{detect:number,falseHold:number},placebo?:boolean}
type Options={noOutage?:boolean,unlimited?:boolean,pause?:boolean,budget?:3|5,choose?:Choose,
  backup?:{approval:number,delay:number},availability?:Availability,review?:ListingReview}
const empty=():Result=>({success:false,newSource:false,elapsed:0,contacts:0,questions:0,wrong:0,declines:0,
  busy:0,offline:0,expires:0,withdrawals:0,history:0,partial:0,bytes:0,reason:'noMatch'})

// A scored shortlist sees current opt-in listings only. It never sees the
// true private capacity, attendance, response delay or later outcome.
function shortlist(pool:Listing[],q:number,signals:Signals){
  const ranked=pool.map(p=>({p,score:signals.bits[q][p.wording]/512})).filter(e=>e.score>0)
  const advice=precontact(ranked.map(e=>({id:String(e.p.id),score:e.score,need:question(q)})))
  return ranked.filter(e=>strongMatch(e.score)||advice.get(String(e.p.id))==='tentative')
}

export function simulate(city:City,signals:Signals,arm:Arm,options:Options={}){
  const {seed,goals,people}=city
  const capacity=options.availability
  const review=options.review
  if(review)assert(capacity&&[review.uptake,review.check?.detect??0,review.check?.falseHold??0].every(p=>p>=0&&p<=1))
  // Aggregate evaluation counters never feed selection or participant state.
  const diagnostic={on:0,off:0,onPass:0,offPass:0,outdated:0,taskPass:0,mailDeclines:0,checks:0,held:0}
  if(capacity)assert(!options.pause&&!options.choose&&arm==='rotate'&&capacity.optIn>=0&&capacity.optIn<=1&&
    Number.isInteger(capacity.lag)&&capacity.lag>=0&&capacity.lag<=60&&capacity.floor>=0&&capacity.floor<=1)
  const byDay=new Map<number,Goal[]>()
  for(const g of goals){
    if(!byDay.has(g.day))byDay.set(g.day,[])
    byDay.get(g.day)!.push(g)
  }
  const metrics:Result[]=[],loads=new Uint32Array(people.length)
  const history=new Map<string,number>()
  // Evaluation only. Earlier accepted contacts cease to count as new,
  // even if the owner elects to keep no relationship history.
  const firstContact=new Map<number,number>()
  const key=(a:number,b:number,r:number)=>a+'-'+b+'-'+r
  for(const [day,batch] of byDay){
    const base=day*1440
    const queue=Array.from({length:1440},()=>[] as (()=>void)[])
    function schedule(t:number,f:()=>void){
      assert(Number.isInteger(t)&&t>=base&&t<base+1440)
      queue[t-base].push(f)
    }
    const daily=people.map((_,id)=>resident(city,id,day))
    // Counterfactual opt-in badge. Only a coarse time band is disclosed.
    // No queue lengths, private capacity or subsequent decision is visible.
    const windows=new Map<number,number>()
    if(arm==='window')for(const p of city.volunteers){
      if(!p.mail&&daily[p.id].published&&draw(seed,p.id,90)<.7)windows.set(p.id,daily[p.id].shift)
    }
    const free=new Uint32Array(people.length)
    const received=new Uint16Array(people.length)
    const withheld=new Set<number>()
    const starts=new Map<number,number>()
    const ends=new Map<number,number>()
    if(review){
      const enrolled=city.volunteers.filter(p=>!p.mail&&daily[p.id].published&&draw(seed,p.id,7401)<review.uptake)
      if(review.check){
        const {detect,falseHold}=review.check
        diagnostic.checks+=enrolled.length
        const holds=enrolled.filter(p=>draw(seed,p.id,day,7402)<(daily[p.id].stale?detect:falseHold))
        // Negative control with exactly as many holds per district-day.
        const chosen=review.placebo?enrolled.sort((a,b)=>draw(seed,a.id,day,7403)-draw(seed,b.id,day,7403)).slice(0,holds.length):holds
        for(const p of chosen)withheld.add(p.id)
        diagnostic.held+=withheld.size
      }
      if(review.timing!=='none')for(const {id} of enrolled){
        const start=base+480+240*daily[id].shift
        if(review.timing!=='last'||daily[id].attention===1)starts.set(id,start)
        if(review.timing==='only')ends.set(id,start+240)
      }
    }
    const paused=new Set<number>()
    // A contributor's local policy changes only listing visibility. Never
    // expose load, willingness, schedule or the reason for withdrawal.
    const managed=(id:number)=>capacity&&!people[id].listing.mail&&draw(seed,id,7777)<capacity.optIn
    function updateAvailability(id:number,now:number){
      if(!capacity||!managed(id))return
      const hide=received[id]>=daily[id].attention||(capacity.holdBusy&&free[id]>now)
      const apply=()=>{if(hide)paused.add(id);else paused.delete(id)}
      if(capacity.lag)schedule(now+capacity.lag,apply)
      else apply()
    }
    function checkListing(id:number){
      // Separate synthetic consent for a local pause. No capacity or
      // attention counter leaves the volunteer. In-flight requests stand.
      if(options.pause&&!people[id].listing.mail&&draw(seed,id,7777)<.7&&
        received[id]>=daily[id].attention)paused.add(id)
    }
    const cache=new Map<number,Entry[]>()
    const published=city.neighbors.map(pool=>pool.filter(p=>daily[p.id].published))
    for(const [k,expiry] of history)if(expiry<=base)history.delete(k)
    for(const g of batch){
      const result=empty()
      metrics.push(result)
      const end=Math.min(g.deadline,g.start+(g.mail?30:58))
      const booked:Booking[]=[],tried=new Set<number>()
      const pending=new Set<number>()
      const refused=new Set<number>()
      const approached=new Map<number,number>()
      let reviewAt:number|undefined
      let finished=false,last:Failure='noMatch'
      const queries=g.roles.map((r,j)=>{
        const original=code(r,g.opens[j])
        if(arm!=='rank'&&arm!=='desk'&&!g.mail&&signals.ask[original]){
          result.questions++
          // A simulated owner can ignore the question. No private note is copied.
          if(g.opens[j]===3&&draw(seed,g.id,j,711)<.8)return code(r,0)
        }
        return original
      })
      const down=(p:Listing,t:number)=>!options.noOutage&&(blackout(p.block,t)||blackout(g.block,t))
      function candidates(j:number){
        const q=queries[j],role=g.roles[j]
        const directory=arm==='desk'||g.mail
        const idx=g.block*10000+(directory?100+role+(g.mail?100:0):q)
        if(arm==='roster'&&!g.mail)
          return shortlist(published[g.block].filter(p=>g.known.has(p.id)),q,signals)
        if(!cache.has(idx)){
          const pool=published[g.block].filter(p=>p.mail===g.mail)
          // Strong manual reference. A dispatcher can read self-listed service categories.
          cache.set(idx,directory?pool.filter(p=>p.kind===role).map(p=>({p,score:1})):shortlist(pool,q,signals))
        }
        return cache.get(idx)!
      }
      function pick(j:number,t:number){
        if(options.choose&&!g.mail){
          const eligible=candidates(j).filter(({p})=>p.id!==g.owner&&!paused.has(p.id))
          const id=options.choose(eligible.map(({p,score})=>({
            id:p.id,score,blocks:distance(p.block,g.block),tie:draw(seed,g.id,p.id,42),tried:tried.has(p.id)
          })),end-t,g.roles.length)
          if(id===undefined)return
          const chosen=eligible.find(({p})=>p.id===id)
          assert(chosen&&!tried.has(id))
          return chosen.p
        }
        let best:Listing|undefined,max=-Infinity,reuse=false
        for(const {p,score} of candidates(j)){
          if(p.id===g.owner||tried.has(p.id)||paused.has(p.id))continue
          if(review&&(withheld.has(p.id)||t<(starts.get(p.id)??0)||t>=(ends.get(p.id)??Infinity)))continue
          if(capacity&&!g.mail){
            const first=approached.get(j)
            if(capacity.withTime){
              if(first!==undefined&&!recommendRetry(score,first,tried.size,end-t))continue
            }else if((!capacity.retriesOnly||first!==undefined)&&score<capacity.floor&&
              !(capacity.keepTies&&(!capacity.oneTie||tried.size===1)&&score>=(first??Infinity)))continue
          }
          const prior=arm==='repeat'&&people[g.owner].history&&daily[p.id].acceptsHistory&&
            (history.get(key(g.owner,p.id,g.roles[j]))??0)>t
          const fixed=(arm==='rank'||arm==='clarify'||arm==='roster')&&!g.mail
          const tie=draw(seed,fixed?0:g.id,p.id,42)
          // Stable ordering versus request-specific rotation within the
          // very same score and distance. No global reputation or load oracle.
          const current=windows.get(p.id)===Math.floor((t-base-480)/240)
          const rank=Number(prior)*10000+Math.round(score*512)*10+Number(current)*4-distance(p.block,g.block)+tie
          if(rank>max){best=p;max=rank;reuse=prior}
        }
        if(reuse)result.history++
        return best
      }
      function finish(t:number,reason:Failure|'done'){
        if(finished)return
        finished=true
        result.reason=reason
        result.elapsed=t-g.start
        result.success=reason==='done'
        result.partial=booked.length
        if(result.success){
          assert(t<end&&t<g.cancel)
          assert.deepEqual(booked.map(b=>b.role).sort(),[...g.roles].sort())
          assert.equal(new Set(booked.map(b=>b.person)).size,g.roles.length)
          result.newSource=booked.some(b=>!g.known.has(b.person)&&
            firstContact.get(g.owner*people.length+b.person)!>=g.start)
        }
        for(const b of booked){
          if(!result.success){
            b.link.close(t)
            continue
          }
          // Independent completion check, outside candidate selection.
          assert(b.until<=t&&t<b.withdraw&&!daily[b.person].stale)
          assert.equal(people[b.person].listing.kind,b.role)
          b.link.confirm(t)
          if(arm==='repeat'&&b.link.mutual)history.set(key(g.owner,b.person,b.role),t+1440)
        }
      }
      function dispatch(t:number){
        if(finished)return
        if(t>=g.cancel)return finish(t,'cancel')
        if(t>=end)return finish(end,last)
        if(booked.length===g.roles.length){
          const complete=Math.max(...booked.map(b=>b.until))
          if(complete<=t)finish(t,'done')
          return
        }
        // A separate decision for one unfilled role. Never retry a timeout,
        // contact a previous participant again or override a withdrawal.
        const missing=g.roles.findIndex(role=>!booked.some(b=>b.role===role))
        const backup=options.backup
        const eligible=backup&&!g.mail&&g.roles.length===3&&booked.length===2&&
          !pending.size&&tried.size===3&&refused.has(missing)
        if(eligible&&reviewAt===undefined){
          if(draw(seed,g.id,8031)>=backup.approval||t+backup.delay+8>=end)return finish(t,last)
          const review=reviewAt=t+backup.delay
          schedule(review,()=>dispatch(review))
          return
        }
        if(eligible&&reviewAt!==undefined&&t<reviewAt)return
        for(const [j,role] of g.roles.entries()){
          if(pending.has(j)||booked.some(b=>b.role===role)||tried.size>=(eligible?4:g.mail?3:options.budget??3))continue
          const p=pick(j,t)
          if(!p)continue
          if(eligible&&(j!==missing||t+8+2*distance(p.block,g.block)>=end||
            signals.bits[queries[j]][p.wording]/512<.80))continue
          const id=p.id,profile=daily[id]
          if(capacity&&!approached.has(j))approached.set(j,signals.bits[queries[j]][p.wording]/512)
          tried.add(id)
          pending.add(j)
          result.contacts++
          loads[id]++
          const u=(k:number)=>draw(seed,g.id,id,role,k)
          const shift=Math.floor((t-base-480)/240)
          const delay=2+Math.floor(u(1)*8)+(profile.shift===shift?0:6)+(g.mail?3:0)
          let reply=t+delay
          const isolated=down(p,t)||down(p,reply)
          if(isolated){
            result.offline++
            reply=Math.max(reply,base+1085+Math.floor(u(7)*6))
          }
          if(profile.offline||reply>=end){
            if(profile.offline)result.offline++
            last=isolated||profile.offline?'offline':'late'
            if(last==='late')result.expires++
            schedule(Math.min(end,t+15),()=>{pending.delete(j);dispatch(Math.min(end,t+15))})
            continue
          }
          schedule(reply,()=>{
            if(finished||reply>=g.cancel)return
            pending.delete(j)
            const full=!options.unlimited&&(received[id]>=profile.attention||free[id]>reply)
            received[id]++
            if(review?.timing==='last'&&!p.mail&&draw(seed,id,7401)<review.uptake&&received[id]===profile.attention-1){
              const start=base+480+240*profile.shift,lag=capacity?.lag??0
              if(reply+lag<start)schedule(reply+lag,()=>starts.set(id,start))
            }
            checkListing(id)
            if(capacity&&received[id]>=profile.attention)updateAvailability(id,reply)
            const accepted=!full&&u(2)<(profile.shift===shift?.92:.64)
            if(!full&&!g.mail){
              diagnostic[profile.shift===shift?'on':'off']++
              if(!accepted)diagnostic[profile.shift===shift?'onPass':'offPass']++
            }
            const remember=people[g.owner].history&&profile.acceptsHistory
            // After consent the owner sends the specific task in their
            // language. The broader search phrase never stands in for it.
            const link=exchange(g,p,code(role,g.opens[j]===2?2:0),accepted,remember,reply)
            if(!link){
              refused.add(j)
              if(full){result.busy++;last='busy'}else{result.declines++;last='decline';if(g.mail)diagnostic.mailDeclines++}
              return dispatch(reply)
            }
            const pair=g.owner*people.length+id
            if(!firstContact.has(pair))firstContact.set(pair,reply)
            const until=reply+6+distance(p.block,g.block)*2+Math.floor(u(3)*10)
            const wrong=p.kind!==role
            const stale=profile.stale||u(4)<.07
            link.respond(!wrong&&!stale&&until<end)
            result.bytes+=link.bytes()
            if(wrong||stale||until>=end){
              refused.add(j)
              if(wrong){result.wrong++;last='wrong'}
              else if(stale){
                result.declines++;last='decline'
                diagnostic[g.mail?'mailDeclines':profile.stale?'outdated':'taskPass']++
              }
              else{result.expires++;last='late'}
              return dispatch(reply)
            }
            if(!options.unlimited)free[id]=until
            if(capacity?.holdBusy&&managed(id)){
              updateAvailability(id,reply)
              schedule(until,()=>updateAvailability(id,until))
            }
            const withdraw=u(5)<.055?reply+3:Infinity
            const item={role,person:id,until,withdraw,link}
            booked.push(item)
            if(withdraw<end)schedule(withdraw,()=>{
              if(finished)return
              result.withdrawals++
              link.close(withdraw)
              booked.splice(booked.indexOf(item),1)
              if(free[id]===until)free[id]=withdraw
              if(capacity?.holdBusy)updateAvailability(id,withdraw)
              last='withdraw'
              dispatch(withdraw)
            })
            schedule(until,()=>dispatch(until))
            dispatch(reply)
          })
        }
        if(!pending.size&&booked.length<g.roles.length)finish(t,last)
      }
      const start=g.start+result.questions*2
      schedule(start,()=>dispatch(start))
      if(g.cancel<end)schedule(g.cancel,()=>finish(g.cancel,'cancel'))
      schedule(end,()=>finish(end,last))
    }
    for(const events of queue)for(const act of events)act()
  }
  assert.equal(metrics.length,goals.length)
  return {metrics,loads,diagnostic}
}
export const groups=(g:Goal)=>[phase(g.day),'area'+district(g.block),g.roles.length+' roles',
  g.mail?'mail':'agent',g.opens.includes(2)?'Spanish':'English',g.id%1000<60?'recurring':'other']
