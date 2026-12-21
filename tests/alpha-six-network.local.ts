import { firstOwner } from '../scripts/first-owner.ts'
import { localOptions } from '../scripts/owner-connections.ts'
import assert from 'node:assert/strict'
import { execFile,execFileSync } from 'node:child_process'
import { realpathSync,mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { alexAddress,samAddress,sendLoopbackEmail } from '../src/mail.ts'
import { testMail } from '../scripts/shared-goal.ts'
import { join } from 'node:path'
import { test } from 'node:test'
import { chromium, type Page } from 'playwright'
import { rehearse } from '../scripts/workshop-learning.ts'
import { resultRequest } from '../src/result-mail.ts'
import { inferenceAction } from '../src/workspace.ts'

// These are synthetic browser and mail operators. Only the guest has the
// revised room name until they explicitly allow Alex to relay it to Lee.
const budget=65,quote=60,required=2,crew=2
const notes=['I can spend at most €'+budget+'. AX201', 'I have an installation crew of '+crew+'. LE504']
const guestOption='Library studio Thursday'
const workshop='Find a staffed room for a community repair session'
const rooms=['Port hall Monday','Depot lab Tuesday']
const live=process.env.PLANETARY_SIX_LIVE==='1'
function absent(text:string,markers:string[]){
  assert(!markers.some(x=>text.includes(x)),'Private marker found outside intended scope')
}
function scan(dir:string,markers:string[]){
  for(const file of readdirSync(dir,{withFileTypes:true})){
    const path=join(dir,file.name)
    if(file.isDirectory())scan(path,markers)
    if(file.isFile())absent(readFileSync(path).toString('utf8'),markers)
  }
}
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
async function submit(p:Page,name:string) {
  const b=button(p,name)
  await b.waitFor()
  const pending=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api'))
  await b.click()
  if(!(await pending).ok())throw Error('Rejected step · '+name)
}
async function guest(root:string,message:string,role='venue'){
  // Standard Maildir reader + SMTP submission. No node token or API.
  await new Promise<void>((done,fail)=>{
    const client=execFile('python3',['scripts/trial-mail.py',join(root,role)],{timeout:8000},
      (err,out)=>!err&&out.includes('Sent.')?done():fail(Error('Test guest could not reply')))
    const checks=message.startsWith('I checked and support ')?['checked']:[]
    client.stdin!.end(['reply',message,...checks,'send','quit',''].join('\n'))
  })
}
async function access(url:string){
  const [origin,token]=url.split('/#')
  const headers={authorization:'Bearer '+token,origin,'Planetary-Peer':'default','Content-Type':'application/json'}
  const result=await fetch(origin+'/api',{headers})
  assert(result.ok)
  const {revision,scope,trial,view}=await result.json()
  async function post(command:object,endpoint='/api'){
    return fetch(origin+endpoint,{method:'POST',headers,body:JSON.stringify({...(endpoint==='/api'?{revision}:{}),scope,command})})
  }
  return {trial,view,post}
}
async function approve(page:Page){
  await page.getByRole('checkbox',{name:/I checked that every selected/}).check()
}
async function confirmBoth(page:Page){
  for(const id of ['A','B'])await page.getByRole('checkbox',{name:new RegExp('^'+id+' · ')}).check()
  await approve(page)
}
async function privateDraft(page:Page){
  await page.locator('#private-thought').fill('Prepare a repair workshop for a small team. What should I verify with the host and volunteers before recommending a room?')
  await button(page,'Think it through').click()
  await page.getByText('Plan privately with Gemma').click()
  const response=page.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.action==='privatePlan')
  const start=performance.now()
  await button(page,'Draft a private plan').click()
  const result=await response
  assert(result.ok(),'The optional local model failed')
  const data=await result.json()
  await page.getByText('Private Gemma suggestion').waitFor()
  assert(data.advice.proposal.trim())
  return {elapsedMs:Math.round(performance.now()-start),promptTokens:data.promptTokens}
}

type Participants={alex:string,lee:string,thread?:string}

async function startRoom(a:Page,b:Page,goal:string,choices:string[],network:Participants,first:boolean,count:()=>number){
  await a.getByLabel('Shared goal',{exact:true}).fill(goal)
  for(const [i,v] of choices.entries())await a.getByLabel('Alternative '+'AB'[i],{exact:true}).fill(v)
  await confirmBoth(a)
  await submit(a,'Save privately')
  await b.getByLabel('Offer for Alex').fill('I can check crew coverage for workshops and briefings.')
  await submit(b,'Publish availability')
  assert.equal(count(),0)
  for(const [page,name] of [[a,'Find a contributor'],[a,'Request private channel'],[b,'Allow private channel'],
    [a,'Verify and read offer'],[a,'Invite and ask about role history'],[b,'Accept and allow role history']] as const)await submit(page,name)
  if(!first){
    await submit(a,'Check earlier reviewer note')
    await a.getByText(/Lee previously reviewed/).waitFor()
  }
  await submit(a,'Send question')
  await b.getByText(goal,{exact:true}).waitFor()
  await confirmBoth(b)
  await submit(b,first?'Send choices and allow one revision':'Send my choices')
  await submit(a,'Send one email')
  assert.equal(count(),1)
  await submit(a,'Check test email')
  assert(!(await access(network.alex)).trial.review)
  assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
}

async function reviseRoom(a:Page,b:Page,network:Participants,root:string,count:()=>number,readGuest:()=>string){
  // Neither of the originally viable rooms remains available.
  const suggestion='I suggest "'+guestOption+'". Share this name with Lee and ask me once about the revision.'
  await guest(root,suggestion)
  await submit(a,'Check test email')
  const pending=await access(network.alex)
  assert(!pending.trial.review.option&&pending.trial.review.suggestion===guestOption)
  assert(!JSON.stringify(await access(network.lee)).includes(guestOption))
  assert(await button(a,'Support and ask Lee').isDisabled())
  await a.getByLabel('How will you check?').selectOption('max')
  await a.getByLabel('Private requirement').fill('Room cost')
  await a.getByLabel('My limit').fill(String(budget))
  await a.getByLabel('Verified for '+guestOption).fill(String(quote))
  await approve(a)
  await submit(a,'Support and ask Lee')
  await b.getByText(guestOption,{exact:true}).waitFor()
  assert.equal(count(),2)
  await b.getByLabel('How will you check?').selectOption('min')
  await b.getByLabel('Private requirement').fill('Crew needed')
  await b.getByLabel('My limit').fill(String(required))
  await b.getByLabel('Verified for '+guestOption).fill(String(crew))
  await b.getByLabel(/Let Alex email Sam the revision/).check()
  await approve(b)
  await submit(b,'Support this revision')
  await submit(a,'Send one email')
  const updated=readGuest()
  assert(updated.includes(guestOption)&&updated.includes(resultRequest))
  assert(!updated.includes(suggestion))
  const pattern=/I checked and support revision ([0-9a-f]{8})\. You may share the decision\./
  const consent=updated.match(pattern)
  assert(consent)
  await guest(root,consent[0]+resultRequest)
  await submit(a,'Check test email')
  assert(!(await access(network.lee)).view.work.selection)
  await submit(a,'Confirm and share '+guestOption)
  await b.getByText('Supported proposal '+guestOption,{exact:true}).waitFor()
  const other=await access(network.lee)
  assert.equal(other.view.work.selection,'revision')
  for(const marker of [...(network.thread?[network.thread]:[]),suggestion,consent[0]])assert(!JSON.stringify(other).includes(marker))
  await submit(a,'Email result to Sam')
  assert.equal(count(),5)
  assert(readGuest().includes('revision '+consent[1]))
  await submit(a,'Remember Lee reviewed alternatives')
  await a.getByText(/Lee previously reviewed/).waitFor()
}

test('Two private nodes, one guest revision, re-consent and withdrawal after restart',{timeout:440000},async()=>{
  assert.equal(process.platform,'darwin','This rehearsal requires macOS owner isolation.')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  // Keep the relay's ephemeral IDs and private filesystem paths off the report.
  const relay:string[]=[]
  const write=process.stdout.write
  process.stdout.write=function(chunk,...args){
    if(typeof chunk==='string'&&chunk.startsWith('{"timestamp":')&&chunk.includes('"event":')){
      relay.push(chunk)
      return true
    }
    return Reflect.apply(write,process.stdout,[chunk,...args])
  } as typeof process.stdout.write
  try{
    await rehearse(15880,async(round,root,network)=>{
      const start=performance.now(),first=round==='workshop'
      const mail=network.mail.box
      const goal=first?workshop:'Choose a room for the volunteer briefing'
      const choices=first?rooms:['Studio Friday','Hall Sunday']
      const actions=[0,0],calls=[0,0],problems:string[]=[]
      const consoleText:string[]=[]
      let inference
      const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,i)=>{
        const page=await browser.newPage({viewport:{width:390,height:844}})
        page.setDefaultTimeout(95000)
        page.on('console',message=>consoleText.push(message.text()))
        page.on('pageerror',()=>problems.push('browser'))
        page.on('request',req=>{
          if(new URL(req.url()).origin!==new URL(url).origin)problems.push('unexpected origin')
          if(req.method()!=='POST')return
          const cmd=req.postDataJSON().command
          if(!['read','capabilities'].includes(cmd?.action))actions[i]++
          if(inferenceAction(cmd?.action))calls[i]++
        })
        await page.goto(url)
        await button(page,'My assistant').waitFor()
        return page
      }))
      try{
        for(const [i,page] of [a,b].entries()){
          if(first){
            await button(page,'My assistant').click()
            await button(page,'Your private agent').click()
            if(i===0&&live)inference=await privateDraft(page)
            await button(page,'Write my own note').click()
            await page.getByLabel('What to remember').fill(notes[i])
            await button(page,'Remember this').click()
            await page.getByText('What I remember · 1').waitFor()
            await button(page,'Close private agent').click()
          }else{
            const restored=await access(i?network.lee:network.alex)
            const read=await restored.post({action:'read'},'/api/memory')
            assert(read.ok)
            const saved=await read.json()
            assert.equal(saved.notes.length,1)
            assert(saved.notes[0].text===notes[i])
            assert(!JSON.stringify(saved).includes(guestOption))
            assert(!restored.view.work&&!restored.trial.alpha.reviewer&&!restored.trial.receipt)
          }
          await button(page,'Shared goal').click()
        }
        const count=()=>mail.inbox().length
        await startRoom(a,b,goal,choices,network,first,count)
        if(first){
          await reviseRoom(a,b,{alex:network.alex,lee:network.lee,thread:network.mail.thread},root,count,()=>mail.inbox().at(-1)!.body)
        }else{
          await guest(root,'I checked and support B. You may share the choice.')
          await submit(a,'Check test email')
          const pending=await access(network.alex)
          assert.equal(pending.trial.review.option,'B')
          await submit(b,'Withdraw and close')
          await a.getByText(/This goal has ended/).waitFor()
          const stale=await pending.post({action:'shareChoice',option:'B',token:pending.trial.review.token})
          assert(!stale.ok)
          const current=await access(network.alex)
          assert(!current.trial.review&&!current.trial.receipt&&!current.view.work?.selection)
          assert.equal(mail.inbox().length,2)
        }
        // Positive controls above prove the notes and replies really existed.
        // Look for both plaintext and escaped log forms without printing them.
        const sentinels=['AX201','LE504']
        const credentials=[network.alex.split('#')[1],network.lee.split('#')[1],network.mail.secret,network.mail.account.password]
        const privateMail=[network.mail.thread,samAddress,alexAddress,'You may share the decision.',
          'Share this name with Lee and ask me once','You may share the choice.']
        absent(JSON.stringify(mail.inbox()),[...sentinels,...credentials])
        absent([...network.logs,...consoleText,...relay].join(''),[...sentinels,...credentials,...privateMail,guestOption])
        scan(join(root,'relay'),[...sentinels,...credentials,...privateMail,guestOption])
        for(const dir of ['organizer','contributor'])scan(join(root,dir),[...sentinels,...privateMail])
        for(const url of [network.alex,network.lee]){
          const actor=await access(url)
          absent(JSON.stringify(actor),sentinels)
          assert(!(await actor.post({action:'read'},'/api/memory')).ok)
        }
        assert.deepEqual(calls,[Number(first&&live),0])
        assert.deepEqual(problems,[])
        console.log(JSON.stringify({round,elapsedMs:Math.round(performance.now()-start),calls,inference,
          postedCommands:actions,mailMessages:mail.inbox().length,outcome:first?'replanned and delivered':'withdrawn before release'}))
        return first
      }finally{await Promise.all([a.close(),b.close()])}
    },true,true)
  }finally{process.stdout.write=write;await browser.close()}
})

// Same fictional room change. A careful scripted operator reads the messages,
// checks the same private facts and waits for two new decisions. Browser
// approval clicks, private planning, role history and restart are excluded.
// Do not compare machine timings as human effort.
test('Checklist control · two independent mail threads and the same revised recommendation',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-checklist-'))
  const start=performance.now(),until=Date.now()+600000
  try{
    const staff=await testMail(join(root,'crew'),until)
    const venue=await testMail(join(root,'venue'),until).catch(async e=>{await staff.close();throw e})
    const replies=(to:typeof staff)=>to.box.replies(to.thread,'email')
    async function send(to:typeof staff,body:string){
      const last=replies(to).at(-1)
      await sendLoopbackEmail(to.account.port,to.secret,{channel:'email',thread:to.thread,id:last?randomUUID():to.thread,
        from:alexAddress,to:samAddress,body,...(last&&{reviewedReply:last.id})})
    }
    try{
      const terms='Fictional, optional. No commitments. You may withdraw before confirmation. Reply by '+new Date(until).toISOString()
      const initial=[workshop,...rooms,terms].join('\n')
      const offer='Both rooms staffed. Ask once about a revision.'
      const suggestion='Suggest '+guestOption+'. Share this name with Lee and ask me once.'
      await send(staff,initial)
      await guest(root,offer,'crew')
      assert.equal(replies(staff)[0].body.trim(),offer)
      await send(venue,initial)
      await guest(root,suggestion)
      assert.equal(replies(venue)[0].body.trim(),suggestion)
      const revision=[workshop,'Instead consider '+guestOption,terms].join('\n')
      const yesStaff='Staffing confirmed. Return only the decision. Sam may receive it once.'
      const yesVenue='I support this revision. Send Lee the decision and send me the result once.'
      assert(quote<=budget)
      await send(staff,revision)
      assert(crew>=required)
      await guest(root,yesStaff,'crew')
      assert.equal(replies(staff)[1].body.trim(),yesStaff)
      await send(venue,revision)
      await guest(root,yesVenue)
      assert.equal(replies(venue)[1].body.trim(),yesVenue)
      assert(Date.now()<until&&replies(staff).length===2&&replies(venue).length===2)
      const outcome='Nonbinding recommendation · approve the revision.'
      for(const participant of [staff,venue]){
        await send(participant,outcome)
        assert.equal(participant.box.inbox().at(-1)?.body.trim(),outcome)
      }
      console.log(JSON.stringify({control:'scripted email',elapsedMs:Math.round(performance.now()-start),
        messages:staff.box.inbox().length+venue.box.inbox().length,outcome:'replanned and delivered'}))
    }finally{await staff.close();await venue.close()}
  }finally{rmSync(root,{recursive:true,force:true})}
})

// Exercise the same plan and guest decisions from a saved Alpha 6 goal.
// Inspect only ordinary role launchers and the guest's own test mailbox.
test('Unified service · guest changes the team decision without donating the thread to the personal vault',{timeout:260000},async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const home=realpathSync(mkdtempSync(join(tmpdir(),'planetary-workshop-service-')))
  process.env.PLANETARY_RUNTIME=home
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const owner=await firstOwner(undefined,true,{},undefined,localOptions())
  try{
    const desktop=await browser.newPage({viewport:{width:375,height:812}})
    await desktop.goto(owner.url)
    await desktop.getByLabel('What would you like to accomplish?').fill(workshop)
    await desktop.getByLabel('How will you know it worked?').fill('A revised venue with a confirmed crew')
    await button(desktop,'Start objective').click()
    await desktop.getByText('Connect to this project',{exact:true}).click()
    await desktop.getByText('Plan a workshop with a team and an email guest',{exact:true}).click()
    await button(desktop,'Copy goal and open workshop').click()
    await desktop.getByText('Workshop in progress',{exact:true}).waitFor()
    const root=join(home,'workshop'),venue=join(root,'venue')
    const launcher=(name:string)=>readFileSync(join(root,name,'open.html'),'utf8').match(/href="([^"]+)"/)![1]
    const network={alex:launcher('organizer'),lee:launcher('contributor')}
    const [a,b]=await Promise.all([network.alex,network.lee].map(async url=>{
      const page=await browser.newPage({viewport:{width:390,height:844}})
      page.setDefaultTimeout(95000)
      await page.goto(url)
      await button(page,'Shared goal').click()
      return page
    }))
    const count=()=>['inbox','sent'].reduce((sum,dir)=>sum+readdirSync(join(venue,dir,'new')).length,0)
    const readGuest=()=>execFileSync('python3',['scripts/trial-mail.py',venue],{input:'read\nquit\n',encoding:'utf8',timeout:8000})
    await startRoom(a,b,workshop,rooms,network,true,count)
    await reviseRoom(a,b,network,root,count,readGuest)
    await button(desktop,'End session').click()
    await desktop.getByText('Connect to this project',{exact:true}).waitFor()
    const {origin,hash}=new URL(owner.url)
    const state=await (await fetch(origin+'/api/objectives',{headers:{authorization:'Bearer '+hash.slice(1)}})).json()
    assert.equal(state.view.current.goal,workshop)
    assert.equal(state.connections.mode,'off')
    absent(JSON.stringify(state),[guestOption,'You may share the decision.',samAddress])
  }finally{
    await browser.close()
    await owner.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(home,{force:true,recursive:true})
  }
})
