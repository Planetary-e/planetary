import { collectEffort } from '../scripts/workshop-observation.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFile } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Page } from 'playwright'
import { directory, pair, round, type Outcome } from '../scripts/workshop-pair.ts'

const card=(root:string,person:string)=>readFileSync(join(root,person,'role.txt'),'utf8')
function rows(sheet:string) {
  return sheet.split('\n').filter(line=>/^[A-D] · /.test(line))
}
function mail(root:string,person:string,...commands:string[]) {
  return new Promise<string>((resolve,reject)=>{
    const child=execFile('python3',['scripts/trial-mail.py',join(root,person)],{timeout:8000},
      (error,out)=>error?reject(Error('Mail client failed')):resolve(out))
    child.stdin!.end([...commands,'quit',''].join('\n'))
  })
}
async function submit(p:Page,name:string) {
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  const response=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  assert((await response).ok(),name)
}
async function check(p:Page,slots:string[]) {
  for(const slot of slots)await p.getByLabel('Slot '+slot,{exact:true}).check()
}
function solve(root:string) {
  const organizer=card(root,'organizer'),peer=card(root,'contributor'),venue=card(root,'venue')
  assert(!organizer.includes('confirmed')&&!organizer.includes('Available'))
  assert(!peer.includes('€')&&!peer.includes('Available'))
  assert(!venue.includes('€')&&!venue.includes('confirmed'))
  const checks=rows(organizer).filter(row=>{
    const [price,seats]=row.match(/\d+/g)!.map(Number)
    return price<=70&&seats>=15
  }).map(s=>s[0])
  const staff=rows(peer).filter(row=>row.endsWith('confirmed')).map(s=>s[0])
  const available=rows(venue).filter(row=>row.endsWith('Available')).map(s=>s[0])
  const possible=checks.filter(id=>staff.includes(id))
  assert.equal(possible.length,2)
  const valid=possible.filter(id=>available.includes(id))
  assert.equal(valid.length,1)
  return {checks,staff,answer:valid[0] as Outcome,reply:'Available '+available.join(', ')+'. You may share the choice.'}
}
async function send(root:string,person:string,action:string,body:string) {
  const out=await mail(root,person,action,body,'send')
  assert(out.includes('Sent.'),'Expected one approved message')
}
async function manual(root:string) {
  const {checks,staff,answer,reply}=solve(root)
  await send(root,'organizer','ask lee','Which slots have tools and a volunteer? Optional. No booking.')
  await send(root,'contributor','reply','Staffed '+staff.join(', ')+'. Only share the choice.')
  await send(root,'organizer','ask sam','Which repair workshop slots are free? Optional. Only the decision goes to Lee.')
  await send(root,'venue','reply',reply)
  const notes=await mail(root,'organizer','read')
  assert(notes.includes(reply)&&notes.includes('Staffed '+staff.join(', ')))
  const [picked]=checks.filter(id=>notes.split('Staffed ')[1].split('.')[0].includes(id)
    &&notes.split('Available ')[1].split('.')[0].includes(id))
  await send(root,'organizer','decision',picked)
  const delivered=await mail(root,'contributor','read')
  assert(delivered.includes('\n'+answer+'\n')&&!delivered.includes(reply))
  assert((await mail(root,'organizer','ask sam')).includes('Already attempted'))
  return answer
}
async function network(root:string) {
  const {checks,staff,answer,reply}=solve(root)
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try {
    async function open(who:string) {
      const page=await browser.newPage()
      page.setDefaultTimeout(95000)
      await page.goto(pathToFileURL(join(root,who,'open.html')).href)
      await page.getByText('Open my workshop').click()
      return page
    }
    const a=await open('organizer'),b=await open('contributor')
    await check(a,checks)
    await submit(a,'Save my checks')
    await submit(b,'Publish availability')
    await submit(a,'Find a contributor')
    await submit(a,'Request private channel')
    await submit(b,'Allow private channel')
    await submit(a,'Verify and read offer')
    await submit(a,'Invite Lee')
    await submit(b,'Accept invitation')
    await submit(a,'Send question')
    await check(b,staff)
    await submit(b,'Send my checks')
    await submit(a,'Send one email')
    await send(root,'venue','reply',reply)
    await submit(a,'Check test email')
    await submit(a,'Confirm and share '+answer)
    await b.getByText('Selected slot '+answer,{exact:true}).waitFor()
    assert(!(await b.locator('body').innerText()).includes(reply))
    return answer
  }finally{await browser.close()}
}
const community=process.env.PLANETARY_WORKSHOP_COMMUNITY==='1'
const checks=community&&process.env.PLANETARY_QUOTES_TEST==='1'
const rank=!community&&!!process.env.RESONANCE_MODELS
const orders=community?['planetary','email'] as const:[rank?'email':'planetary'] as const
for(const first of orders)test('workshop with ordinary mail · '+first+' first', {timeout:245000},async()=>{
  if(rank) {
    for(const variant of [0,1] as const) {
      const {offers,target}=round(variant)
      const {suggestion}=await directory(offers,true)
      console.log('Directory',variant,'top suggestion correct',suggestion===target)
    }
  }
  const roots:string[]=[]
  const optIns:string[]=[]
  let received:Outcome='unresolved'
  const results=await pair({first,variant:0,rank,community,checks},{
    async consent(arm,role){optIns.push(arm+' '+role);return true},
    async verify(_,root){
      function readTime(role:string){
        const line=card(root,role).split('\n').find(row=>row.startsWith('Slot '+received+' · '))
        assert(line)
        return line.split(' · ')[1]
      }
      return {organizer:readTime('organizer'),contributor:readTime('contributor'),received:true,permissions:true}
    },
    async choose(text){
      // A scripted reader chooses by responsibility, even if a suggestion is absent.
      const fit=text.split('\n').filter(line=>/coordinate tools and volunteer shifts|manage repair session staffing/.test(line))
      assert.equal(fit.length,1)
      return Number(fit[0][0])
    },
    async observe(arm,root){
      roots.push(root)
      if(checks){
        assert(card(root,'organizer').includes('fee on'))
        assert(card(root,'contributor').includes('separately'))
        assert(card(root,'venue').includes('missing information'))
      }
      received=await (arm==='email'?manual(root):network(root))
      return received
    }
  })
  if(community){
    assert.deepEqual(optIns,results.flatMap(r=>['organizer','contributor','venue'].map(role=>r.arm+' '+role)))
    assert(results.every(row=>row.verification?.verified))
    assert(results.every(row=>row.reportedMs>0&&row.reportedMs<=row.elapsedMs))
    // Fake observer input only. These values never enter the timing report.
    const empty=await collectEffort(results,async()=>'? ? ? ? ? ? ? ?')
    assert(empty?.every(total=>total.completed===1&&total.secondsPerCompletion===null))
    assert(!JSON.stringify(results).match(/Saturday|Sunday|[0-9]:00/))
  }
  assert.equal(roots.length,2)
  assert(roots.every(root=>!existsSync(root)))
  assert(results.every(row=>row.completed))
  for(const {arm,setupMs,elapsedMs,suggestedCorrect} of results)console.log({arm,setupMs,elapsedMs,suggestedCorrect})
})

test('withdrawal and an unexpected disclosure end the rehearsal without a second round',async()=>{
  let location=''
  const results=await pair({first:'email',variant:0,rank:false},{
    async consent(){return true},
    async choose(text){return Number(text.split('\n').find(line=>line.includes('coordinate tools and volunteer shifts'))![0])},
    async observe(_,root){
      location=root
      await send(root,'organizer','ask lee','Optional staffing check')
      await send(root,'organizer','ask sam','Optional venue check')
      await send(root,'contributor','reply','All slots have tools and volunteers.')
      await send(root,'venue','reply','Available A. You may share the choice.')
      assert((await mail(root,'venue','withdraw','send')).includes('Sent.'))
      const out=await mail(root,'organizer','decision','A','send')
      assert(out.includes('Missing or changed replies.')&&!out.includes('Sent.'))
      assert((await mail(root,'venue','reply')).includes('Withdrawal already attempted.'))
      // A facilitator's injected stop signal, no actual disclosure.
      return 'disclosure'
    }
  })
  assert.equal(results.length,1)
  assert(!results[0].completed&&!existsSync(location))
})

if(community)test('unverified or misunderstood reports cannot earn a workshop completion',async()=>{
  for(const failure of ['permission','receipt','time']){
    let calls=0
    const records=await pair({first:'email',community:true,rank:false,variant:0},{
      async consent(arm){calls++;return arm==='email'},
      async choose(text){return Number(text.split('\n').find(line=>line.includes('coordinate tools and volunteer shifts'))![0])},
      async observe(_,root){return solve(root).answer},
      async verify(_,root){
        const {answer}=solve(root)
        const time=card(root,'organizer').split('\n').find(line=>line.startsWith('Slot '+answer+' · '))!.split(' · ')[1]
        // Inject an incomplete report without sending a single invitation.
        return {organizer:time,contributor:failure==='time'?'unknown':time,
          received:failure!=='receipt',permissions:failure!=='permission'}
      }
    })
    assert.equal(records.length,1)
    assert.equal(calls,failure==='permission'?3:4)
    assert(!records[0].completed&&!records[0].verification?.verified)
    if(failure==='permission')assert.equal(records[0].outcome,'stopped')
  }
})
