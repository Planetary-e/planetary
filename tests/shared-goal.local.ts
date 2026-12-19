import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { launch, testMail } from '../scripts/shared-goal.ts'
import { invitation } from '../src/shared-goal.ts'
import { alexAddress, samAddress, wireMessageId } from '../src/mail.ts'

const clock=()=>Math.round(performance.now())
const runMail=(config:object)=>new Promise<void>((resolve,reject)=>{
  const child=execFile('python3',['tests/ordinary-mail.py'],error=>{
    if(error)reject(Error(error.code===23?'Mail consent expired or withdrawn':'SMTP client failed'))
    else resolve()
  })
  child.stdin!.end(JSON.stringify(config))
})
type Mail=Awaited<ReturnType<typeof testMail>>
function reply(dir:string,m:Mail,body:string) {
  return runMail({...m.account,inbox:join(dir,'inbox'),body})
}
function checkFiles(dir:string,deny:(s:string)=>void) {
  for(const name of readdirSync(dir)){
    const path=join(dir,name)
    if(statSync(path).isDirectory())checkFiles(path,deny)
    else deny(readFileSync(path).toString('latin1'))
  }
}
async function press(p:Page,name:string) {
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  const response=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  const r=await response
  if(!r.ok())throw Error(name+' · '+(await r.json()).error)
}
async function choose(p:Page,slots:string){
  for(const slot of slots)await p.getByLabel('Slot '+slot,{exact:true}).check()
}
function answer(ids:string){return ids==='decline'?'No thanks. VENUE_REFUSAL':'Available '+[...ids].join(', ')+'. You may share the choice.'}

async function network(root:string,checks:string,staff:string,available:string,guards=false) {
  const start=clock(), deadline=Date.now()+600000
  const run=await launch(root,guards?4970:4950,deadline)
  try {
    const wrong=await fetch(run.lee.split('/#')[0]+'/api',{headers:{authorization:'Bearer '+run.alex.split('#')[1]}})
    assert.equal(wrong.status,400)
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
    try {
      const [a,b]=await Promise.all([browser.newPage({viewport:{width:390,height:844}}),browser.newPage()])
      const errors:string[]=[],peer:string[]=[],log:string[]=[]
      let memory=0
      const actions=[0,0]
      for(const page of [a,b]) {
        page.setDefaultTimeout(95000)
        page.on('pageerror',e=>errors.push(e.name))
        page.on('console',e=>log.push(e.text()))
        page.on('request',req=>{if(req.url().includes('/api/memory'))memory++;if(req.method()==='POST')actions[page===a?0:1]++})
      }
      b.on('response',async r=>{if(r.url().endsWith('/api'))peer.push(await r.text().catch(()=>''))})
      await Promise.all([a.goto(run.alex),b.goto(run.lee)])
      await a.getByText('Save my checks').waitFor()
      const setup=clock()-start
      await choose(a,checks)
      await press(a,'Save my checks')
      await press(b,'Publish availability')
      await press(a,'Find a contributor')
      await press(a,'Request private channel')
      await press(b,'Allow private channel')
      await press(a,'Verify and read offer')
      await press(a,'Invite Lee')
      await press(b,'Accept invitation')
      await press(a,'Send question')
      await choose(b,staff)
      await press(b,'Send my checks')
      await press(a,'Send one email')
      assert.equal(run.mail.box.inbox().length,1)
      assert.equal(run.mail.box.inbox()[0].body,invitation(deadline))
      await press(a,'Check test email')
      assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
      await reply(join(root,'venue'),run.mail,answer(available))
      await press(a,'Check test email')
      await a.getByText('Private reply',{exact:true}).waitFor()
      const choice=a.getByRole('button',{name:/Confirm and share/})
      let result='unresolved'
      if(guards) {
        const endpoint=run.alex.split('/#')[0]
        const headers={authorization:'Bearer '+run.alex.split('#')[1],origin:endpoint,'content-type':'application/json'}
        const {revision,scope,trial}=await (await fetch(endpoint+'/api',{headers})).json()
        const post=async(command:object)=>fetch(endpoint+'/api',{method:'POST',headers,body:JSON.stringify({revision,scope,command})})
        const approval={action:'shareChoice',option:'A',token:trial.review.token}
        assert.equal(await choice.count(),1)
        assert.equal((await post({action:'reviewWork',reason:'A',accept:true})).status,400)
        assert.equal((await post({...approval,extra:'forward'})).status,400)
        await reply(join(root,'venue'),run.mail,'Withdraw. VENUE_WITHDRAWAL')
        const rejected=await post(approval)
        assert.equal(rejected.status,400)
        assert.match((await rejected.json()).error,/evidence changed/)
        await press(a,'Check test email')
        await a.getByText('Withdraw. VENUE_WITHDRAWAL').waitFor()
        assert.equal(await choice.count(),0)
        assert.equal((await post({action:'askVenue'})).status,400)
        await press(b,'Withdraw and close')
        await a.getByText(/Closed. Past recipients/).waitFor()
        assert.equal((await post(approval)).status,400)
      }else if(await choice.count()){
        result=(await choice.innerText()).slice(-1)
        await press(a,'Confirm and share '+result)
        await b.getByText('Selected slot '+result,{exact:true}).waitFor()
      }else await a.getByText(/Unresolved/).waitFor()
      const elapsed=clock()-start
      assert.equal(run.mail.box.inbox().length,guards?3:2)
      assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Narrow layout overflow')

      assert.equal(memory,0)
      assert.deepEqual(errors,[])
      const markers=['VENUE_WITHDRAWAL',answer(available),samAddress,alexAddress,run.mail.thread,run.mail.box.inbox()[1].id,'fixture.invalid']
      const deny=(s:string)=>{for(const m of markers)assert(!s.includes(m),'Mail marker outside private review')}
      deny([...run.logs,...log,...peer].join(''))
      for(const name of ['organizer','contributor','relay'])checkFiles(join(root,name),deny)
      assert.notEqual(readFileSync(join(root,'organizer/node-a/channel.key')).toString('hex'),
        readFileSync(join(root,'contributor/node-b/channel.key')).toString('hex'))
      return {result,setup,elapsed,onTime:Date.now()<deadline,actions:[...actions,1]}
    } finally {await browser.close()}
  } finally {await run.close()}
}
// The manual team communicates by plain email alone. Two isolated test
// accounts use different SMTP ports and credentials for the two contacts.
async function manual(root:string,checks:string,staff:string,available:string) {
  const start=clock(),deadline=Date.now()+600000
  const venue=await testMail(join(root,'venue'),deadline)
  const peer=await testMail(join(root,'peer'),deadline)
  const setup=clock()-start
  async function send(to:Mail,body:string,id=to.thread) {
    await runMail({address:alexAddress,root:samAddress,port:to.account.port,password:to.secret,
      id:wireMessageId(id),inbox:join(root,to===venue?'venue':'peer','sent'),body})
  }
  try {
    await send(peer,'Alex here. For one fictional repair workshop, which slots A–D have tools and a volunteer? '+
      'Reply by '+new Date(deadline).toISOString()+'. Participation is optional. No booking or reuse. Only the chosen ID will return.')
    await reply(join(root,'peer'),peer,staff)
    await send(venue,invitation(deadline))
    await reply(join(root,'venue'),venue,answer(available))
    const read=(m:Mail)=>m.box.replies(m.thread,'email')[0].body.trim()
    const roster=read(peer), note=read(venue)
    // An idealized manual checklist, independent of the product or answer key.
    const options=[...checks].filter(id=>roster.includes(id) && note.startsWith('Available ') &&
      note.endsWith('You may share the choice.') && note.split('.')[0].slice(10).split(', ').includes(id))
    const result=options.length===1?options[0]:'unresolved'
    if(result!=='unresolved'){
      const id=randomUUID()
      peer.box.connection('invite',{thread:id,channel:'email',expires:deadline})
      peer.box.decide(id,'email','accept')
      await send(peer,result,id)
      assert.equal(peer.box.inbox().at(-1)?.body.trim(),result)
    }
    assert.equal(venue.box.inbox().length,2)
    assert.equal(peer.box.inbox().length,result==='unresolved'?2:3)
    return {result,setup,elapsed:clock()-start,onTime:Date.now()<deadline,actions:[result==='unresolved'?2:3,1,1]}
  } finally {await venue.close();await peer.close()}
}

// Each arm gets a fresh mailbox and role sheets. The matched sheets permute
// option IDs. Only the scorer has the expected decisions.
const cases=[
  {network:['ABC','ABD','ACD'],manual:['ACD','BCD','ABC'],key:['A','C']},
  {network:['ABC','ABD','BCD'],manual:['BCD','ABD','ACD'],key:['B','D']},
  {network:['ABC','ABD','CD'],manual:['ACD','ABC','BD'],key:['unresolved','unresolved']},
  {network:['ACD','BCD','decline'],manual:['ABD','ABC','decline'],key:['unresolved','unresolved']}
] as const
const print=process.stdout.write.bind(process.stdout)
let relayLog=''
process.stdout.write=(chunk:unknown)=>{relayLog+=String(chunk);return true}
if(process.argv.includes('--guards')) {
  const root=mkdtempSync(join(tmpdir(),'planetary-workshop-guard-'))
  try {
    const dir=join(root,'late'), deadline=Date.now()+2000
    const late=await testMail(dir,deadline)
    try{
      await runMail({address:alexAddress,root:samAddress,port:late.account.port,password:late.secret,
        id:wireMessageId(late.thread),inbox:join(dir,'sent'),body:invitation(deadline)})
      await wait(Math.max(0,deadline-Date.now()+30))
      await assert.rejects(reply(dir,late,answer('A')),/Mail consent expired or withdrawn/)
      assert.equal(late.box.inbox().length,1)
      assert.equal(late.box.connection('check',{channel:'email',expires:deadline,thread:late.thread}).status,'expired')
    } finally {await late.close()}
    const run=await network(root,'ABC','ABD','ACD',true)
    assert.equal(run.result,'unresolved')
    print('Blocked late SMTP, bypass, duplicate contact, stale approval, venue withdrawal and closed peer\n')
  }finally{rmSync(root,{recursive:true,force:true})}
}else for(const [index,row] of cases.entries()){
  for(const name of index%2===0?['network','manual'] as const:['manual','network'] as const){
    const root=mkdtempSync(join(tmpdir(),'planetary-workshop-test-'))
    try{
      const [checks,staff,venue]=row[name]
      const score=await (name==='network'?network:manual)(root,checks,staff,venue)
      assert(!relayLog.includes(answer(venue))&&!relayLog.includes(samAddress)&&!relayLog.includes('fixture.invalid'))
      relayLog=''
      print(JSON.stringify({index,name,...score})+'\n')
      assert.equal(score.result,row.key[Number(name==='manual')])
      assert(score.onTime)
    }finally{rmSync(root,{recursive:true,force:true})}
  }
}
