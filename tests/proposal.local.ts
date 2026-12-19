import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { launch, testMail } from '../scripts/shared-goal.ts'
import { randomUUID } from 'node:crypto'
import { alexAddress, samAddress, sendLoopbackEmail } from '../src/mail.ts'
import { manual, reply } from './workshop-mail.ts'
import { cases } from './proposal-fixtures.ts'

async function press(p:Page,name:string,local=false) {
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  if(local)return button.click()
  const response=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  const r=await response
  if(!r.ok())throw Error(name+' · '+(await r.json()).error)
}
async function inspect(url:string){
  const [origin,token]=url.split('/#')
  const headers={authorization:'Bearer '+token,origin}
  const r=await fetch(origin+'/api',{headers})
  assert(r.ok)
  return r.json()
}
async function verify(p:Page){
  await p.getByRole('checkbox',{name:/I checked that every selected/}).check()
}
async function support(p:Page,ids:string){
  for(const id of ids)await p.getByRole('checkbox',{name:new RegExp('^'+id+' ·')}).check()
  await verify(p)
}
const stops=[
  {domain:'no overlap',goal:'Choose a donation collection point',labels:['Dock','Lobby'],alex:'A',lee:'B',sam:'',key:''},
  {domain:'tie',goal:'Recommend a volunteer training format',labels:['Talk','Workshop','Video'],alex:'ABC',lee:'BC',sam:'BC',key:''}
]
const returning=process.env.PLANETARY_RESULT==='1'
const requestResult=' Email me the result once.'
const checking=process.env.PLANETARY_FEASIBILITY==='1'
const negotiating=checking||process.env.PLANETARY_NEGOTIATE==='1'
const scenarios=negotiating?cases:process.env.PLANETARY_CHOICE_STOPS==='1'?stops:cases

async function sendMail(dir:string,command:'reply'|'withdraw',body?:string,review=['checked'],blocked=false){
  await new Promise<void>((ok,fail)=>{
    const child=execFile('python3',['scripts/trial-mail.py',dir],{timeout:8000},(err,out)=>
      !err&&(blocked?out.includes('Approval cancelled.')&&!out.includes('Sent.'):out.includes('Sent.'))?ok():fail(Error('Plain mail client did not send.')))
    child.stdin!.end([command,...(body?[body]:[]),...(body?.startsWith('I checked and support ')?review:[]),'send','quit',''].join('\n'))
  })
}

const alternatives=checking?
  ['Offline audio guide','Courtyard, access unknown','Folding table, €80 delivered','Reading aloud without storage']:
  ['Reflowable EPUB','Step-free covered courtyard','Folding table, €50 delivered','Repair café']

// Same facts and decisions with ordinary mail only. Alex explicitly reviews
// each reply and asks at most once about the new name. No proposal engine.
async function checklist(root:string,i:number){
  const start=Date.now(),deadline=start+600000
  const contact=(person:string)=>testMail(join(root,person),deadline)
  const lee=await contact('lee')
  const sam=await contact('sam').catch(async e=>{await lee.close();throw e})
  const read=(to:typeof lee)=>to.box.replies(to.thread,'email')
  async function send(to:typeof lee,body:string){
    const last=read(to).at(-1)
    await sendLoopbackEmail(to.account.port,to.secret,{channel:'email',thread:to.thread,id:last?randomUUID():to.thread,
      from:alexAddress,to:samAddress,body,...(last&&{reviewedReply:last.id})})
  }
  const {goal,labels,domain}=cases[i]
  const name=alternatives[i],byMail=i===1||i===3
  const note='Fictional, optional. Reply by '+new Date(deadline).toISOString()+'. No commitment. You may withdraw.'
  const question=[goal,...labels.map((v,k)=>'ABCD'[k]+'. '+v),note].join('\n')
  const approval='I support '+name+'. Share only the decision with Lee.'
  const revise=goal+' · Replace the list with '+name+'? '+note
  const suggestion='Suggest '+name+'. Share the name and ask me once for approval.'
  const ok='I support '+name+'. Return only the decision.'
  try{
    await send(lee,question)
    await sendMail(join(root,'lee'),'reply',byMail?'I support '+cases[i].lee+'. Ask once about a revision.':suggestion)
    if(byMail){
      await send(sam,question)
      await sendMail(join(root,'sam'),'reply',suggestion)
    }
    assert.equal(read(byMail?sam:lee)[0].body.trim(),suggestion)
    if(byMail)assert.equal(read(lee)[0].body.trim(),'I support '+cases[i].lee+'. Ask once about a revision.')
    if(checking){
      // Independent, careful human-scripted decisions from the same private facts.
      let result='over budget'
      if(i!==2){
        await send(lee,revise)
        await sendMail(join(root,'lee'),'reply',i===1?'I decline.':ok)
        result='unverified'
        if(read(lee).at(-1)?.body.trim()===ok){
          await send(sam,revise)
          await sendMail(join(root,'sam'),'reply',i===0?'I decline.':approval)
          result='incompatible'
          if(read(sam).at(-1)?.body.trim()===approval){
            await send(lee,'Supported revision · '+name)
            assert.equal(lee.box.inbox().at(-1)?.body.trim(),'Supported revision · '+name)
            result='delivered'
          }
        }
      }
      assert.equal(result,expected[i])
      assert(Date.now()<deadline)
      console.log(JSON.stringify({domain,result,manual:Date.now()-start,messages:lee.box.inbox().length+sam.box.inbox().length}))
      return
    }
    await send(lee,revise)
    await sendMail(join(root,'lee'),'reply',i===2?'I decline.':ok)
    let outcome='declined'
    if(read(lee).at(-1)?.body.trim()===ok){
      await send(sam,revise)
      await sendMail(join(root,'sam'),'reply',approval)
      assert.equal(read(sam).at(-1)?.body.trim(),approval)
      if(i===3)await sendMail(join(root,'sam'),'withdraw')
      outcome='withdrawn'
      if(read(sam).length===(byMail?2:1)&&read(sam).at(-1)?.body.trim()===approval){
        await send(lee,'Supported revision · '+name)
        assert.equal(lee.box.inbox().at(-1)?.body.trim(),'Supported revision · '+name)
        outcome='delivered'
      }
    }
    assert.equal(outcome,['delivered','delivered','declined','withdrawn'][i])
    assert(Date.now()<deadline)
    console.log(JSON.stringify({domain,outcome,manual:Date.now()-start,messages:lee.box.inbox().length+sam.box.inbox().length}))
  }finally{await lee.close();await sam.close()}
}

const expected=['incompatible','unverified','over budget','delivered']
const privateMarkers=['A_PRIVATE_924','B_PRIVATE_267']
async function localReview(p:Page,i:number,alex:boolean){
  const button=p.getByRole('button',{name:alex?'Support and ask Lee':'Support this revision',exact:true})
  await button.waitFor()
  assert(await button.isDisabled())
  const numeric=alex&&i===2
  const rule=numeric?'max':i===1&&!alex?'need':'avoid'
  const need=alex?['Map hosting','School key','Total euros','Film screening']:
    ['Video editing','Step-free entry','Collection','Silent activity']
  await p.getByLabel('How will you check?').selectOption(rule)
  await p.getByLabel('Private requirement').fill(need[i]+' '+privateMarkers[alex?0:1])
  const fact=p.getByLabel(/^Verified for /)
  const check=p.getByRole('checkbox',{name:/I checked that every selected/})
  if(numeric){
    await p.getByLabel('My limit').fill('65')
    await fact.fill('65')
    await check.check()
    assert(await button.isEnabled())
    await fact.fill('80')
    await p.getByText(/^Conflicts with your requirement/).waitFor()
    assert(!await check.isChecked()&&await check.isDisabled()&&await button.isDisabled())
    return
  }
  if(!alex&&i===1){
    await p.getByText(/^Unverified/).waitFor()
    assert(await check.isDisabled()&&await button.isDisabled())
    return
  }
  await fact.selectOption('absent')
  await verify(p)
}

async function negotiate(a:Page,b:Page,network:Awaited<ReturnType<typeof launch>>,dir:string,i:number){
  const name=alternatives[i]
  const byMail=i===1||i===3
  const box=network.mail.box
  const suggestion='I suggest "'+name+'". Share this name with Lee and ask me once about the revision.'
  if(byMail){
    await support(b,cases[i].lee)
    await press(b,'Send choices and allow one revision')
    await press(a,'Send one email')
    assert(box.inbox()[0].body.includes('I suggest'))
    await sendMail(dir,'reply',suggestion)
    await press(a,'Check test email')
    assert(!JSON.stringify(await inspect(network.lee)).includes(name))
  }else{
    await b.getByLabel('New alternative').fill(name)
    await press(b,'Suggest alternative')
  }
  if(checking)await localReview(a,i,true)
  else await verify(a)
  if(checking&&i===2){
    await press(a,'Withdraw and close')
    assert.equal(box.inbox().length,0)
    return 'over budget'
  }
  await press(a,'Support and ask Lee')
  await b.getByText(name,{exact:true}).waitFor()
  assert.equal(box.inbox().length,byMail?2:0)
  assert(!JSON.stringify(await inspect(network.lee)).includes(suggestion))
  if(checking)await localReview(b,i,false)
  if(checking?i===1:i===2){
    await press(b,'Decline revision')
    await a.getByText(/Revision declined/).waitFor()
    assert.equal(box.inbox().length,byMail?2:0)
    return checking?'unverified':'declined'
  }
  if(!checking)await verify(b)
  if(returning)await b.getByLabel(/Let Alex email Sam the revision/).check()
  await press(b,'Support this revision')
  await press(a,'Send one email')
  const mail=box.inbox().at(-1)!
  assert(mail.body.includes(name)&&!mail.body.includes(suggestion))
  const line=mail.body.trim().split('\n').find(s=>s.startsWith('I checked and support revision '))!
  if(returning)assert(mail.body.includes(requestResult))
  assert.match(line,/^I checked and support revision [a-f0-9]{8}\. You may share the decision\.$/)
  if(checking&&i===0){
    assert(mail.body.includes('Check privately.'))
    await sendMail(dir,'reply',line,['need','absent'],true)
    assert.equal(box.inbox().length,1)
    await sendMail(dir,'reply','I decline.')
    await press(a,'Check test email')
    await a.getByText(/Unresolved. No unique authorized choice/).waitFor()
    assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
    assert.equal(box.inbox().length,2)
    return 'incompatible'
  }
  await sendMail(dir,'reply',line+(returning?requestResult:''),checking?['avoid','absent','yes']:['checked'])
  await press(a,'Check test email')
  const confirm='Confirm and share '+name
  await a.getByRole('button',{name:confirm,exact:true}).waitFor()
  if(!checking&&i===3){
    await sendMail(dir,'withdraw')
    await assert.rejects(press(a,confirm),/decision changed/)
    await press(a,'Check test email')
    await a.getByText(/Unresolved. No unique authorized choice/).waitFor()
    assert(!(await inspect(network.lee)).view.work.selection)
    return 'withdrawn'
  }
  await press(a,confirm)
  await b.getByText('Supported proposal '+name,{exact:true}).waitFor()
  const end=await inspect(network.lee)
  assert.equal(end.view.work.selection,'revision')
  assert.equal(end.view.work.clarification.question.text,name)
  assert.equal(box.inbox().length,byMail?4:2)
  const outside=JSON.stringify([end,...network.logs])
  for(const marker of [network.mail.thread,suggestion,line,'sam@example.test'])assert(!outside.includes(marker))
  return 'delivered'
}
async function receiptTrial(a:Page,b:Page,network:Awaited<ReturnType<typeof launch>>,dir:string,index:number){
  const {key,labels,sam,lee}=cases[index]
  const {box,thread}=network.mail
  const send='Email result to Sam'
  const resultButton=a.getByRole('button',{name:send,exact:true})
  let expected='option '+key
  if(index===1){
    assert.equal(await negotiate(a,b,network,dir,index),'delivered')
    const match=box.inbox()[2].body.match(/Revision ([0-9a-f]{8}) ·/)
    assert(match)
    expected='revision '+match[1]
  }else{
    await support(b,lee)
    await b.getByLabel(/Let Alex email Sam the chosen/).check()
    await press(b,'Send my choices')
    await press(a,'Send one email')
    assert(box.inbox()[0].body.includes(requestResult))
    const body='I checked and support '+[...sam].join(', ')+'. You may share the choice.'
    await sendMail(dir,'reply',body+(index===2?'':requestResult))
    await press(a,'Check test email')
    assert.equal(await resultButton.count(),0)
    const named=key+' · '+labels['ABCD'.indexOf(key)]
    await press(a,'Confirm and share '+named)
    await b.getByText('Supported proposal '+named,{exact:true}).waitFor()
    assert.equal(box.inbox().length,2)
  }
  assert(!(await inspect(network.lee)).trial.receipt)
  if(index===2){
    assert.equal(await resultButton.count(),0)
    assert(!(await inspect(network.alex)).trial.receipt)
    return 'not requested'
  }
  await resultButton.waitFor()
  const original=box.inbox().at(-1)!
  if(index===3){
    await sendMail(dir,'withdraw')
    await assert.rejects(press(a,send),/reply changed/)
    await a.getByText(/thread changed/).waitFor()
    assert.equal(box.inbox().length,3)
    return 'withdrawn'
  }
  await press(a,send)
  await a.getByText(/Result sent to the test mailbox/).waitFor()
  assert.equal(await resultButton.count(),0)
  assert.equal(box.inbox().length,index===1?5:3)
  const result=box.inbox().at(-1)!
  assert.equal(result.thread,thread)
  assert.equal(result.to,samAddress)
  assert.equal(result.from,alexAddress)
  assert.equal(result.body.trim(),'Alex here. Our nonbinding recommendation is '+expected+'. No action or reply needed.')
  assert(!result.body.includes(original.body.trim()))
  await new Promise<void>((ok,fail)=>{
    const client=execFile('python3',['scripts/trial-mail.py',dir],{timeout:8000},(err,out)=>
      !err&&out.split(result.body.trim()).length===2?ok():fail(Error('Expected one result in the private mail client.')))
    client.stdin!.end('read\nquit\n')
  })
  return 'returned'
}

async function exercise(browser:Browser,index:number) {
  const {domain,goal,labels,alex,lee,sam,key}=scenarios[index]
  const root=mkdtempSync(join(tmpdir(),'planetary-choice-'))
  const start=Date.now()
  try{
    const network=await launch(join(root,'network'),(returning?15600:checking?15400:negotiating?15300:key?15100:15200)+20*index,Date.now()+600000,false,undefined,true)
    const actions=[0,0],errors:string[]=[],leaks:string[]=[]
    const setup=Date.now()-start
    let elapsed=0
    try{
      const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,i)=>{
        const page=await browser.newPage({viewport:{width:390,height:844}})
        page.setDefaultTimeout(105000)
        page.on('pageerror',err=>errors.push(err.name))
        page.on('request',req=>{
          if(req.method()==='POST')actions[i]++
          if(privateMarkers.some(m=>(req.url()+req.postData()).includes(m)))leaks.push('request')
        })
        await page.goto(url)
        return page
      }))
      await a.getByLabel('Shared goal',{exact:true}).fill(goal)
      for(const [i,name] of labels.entries()){
        if(i>1)await press(a,'Add alternative',true)
        await a.getByLabel('Alternative '+'ABCD'[i],{exact:true}).fill(name)
      }
      await support(a,alex)
      if(checking&&index===0){
        const save=a.getByRole('button',{name:'Save privately'})
        await a.getByLabel('How will you check?').selectOption('avoid')
        assert(await save.isDisabled())
        await a.getByLabel('Private requirement').fill('Map hosting '+privateMarkers[0])
        const facts=a.getByLabel(/^Verified for /)
        assert.equal(await facts.count(),alex.length)
        for(const entry of await facts.all())await entry.selectOption('absent')
        await verify(a)
        assert(await save.isEnabled())
        const first=a.getByRole('checkbox',{name:/^A ·/})
        await first.uncheck()
        await first.check()
        assert(await save.isDisabled())
        for(const entry of await facts.all()){
          assert.equal(await entry.inputValue(),'')
          await entry.selectOption('absent')
        }
        await verify(a)
      }
      await press(a,'Save privately')
      await press(b,'Publish availability')
      await press(a,'Find a contributor')
      await press(a,'Request private channel')
      await press(b,'Allow private channel')
      await press(a,'Verify and read offer')
      await press(a,'Invite Lee')
      await b.getByRole('button',{name:'Accept invitation'}).waitFor()
      assert(!JSON.stringify(await inspect(network.lee)).includes(goal))
      await press(b,'Accept invitation')
      await press(a,'Send question')
      await b.getByText(goal,{exact:true}).waitFor()
      const asked=await inspect(network.lee)
      assert.deepEqual(asked.trial.choice.proposal,{goal,labels})
      assert(!asked.view.work.criteria&&!asked.view.work.mutual&&asked.view.work.request.model===false)
      if(negotiating||returning){
        const outcome=await (returning?receiptTrial:negotiate)(a,b,network,join(root,'network','venue'),index)
        const elapsed=Date.now()-start
        if(checking){
          assert.equal(outcome,expected[index])
          const snapshots=await Promise.all([inspect(network.alex),inspect(network.lee)])
          if(index!==3)for(const state of snapshots)assert(!state.view.work?.selection)
          const outside=JSON.stringify([snapshots,network.logs,network.mail.box.inbox()])
          for(const marker of privateMarkers)assert(!outside.includes(marker))
          assert.deepEqual(leaks,[])
        }
        assert(elapsed<600000)
        assert.deepEqual(errors,[])
        for(const p of [a,b]){
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
          await p.close()
        }
        console.log(JSON.stringify({domain,outcome,actions,elapsed,messages:network.mail.box.inbox().length}))
        return
      }
      await support(b,lee)
      await press(b,'Send my choices')
      if(!sam){
        await a.getByText(/No common alternative/).waitFor()
        assert.equal(await a.getByRole('button',{name:'Send one email'}).count(),0)
        assert.equal(network.mail.box.inbox().length,0)
        assert.deepEqual(errors,[])
        console.log(JSON.stringify({domain,elapsed:Date.now()-start,emails:0}))
        return
      }
      await press(a,'Send one email')
      const [mail]=network.mail.box.inbox()
      assert(mail.body.includes(goal)&&labels.every(label=>mail.body.includes(label)))
      assert(!mail.body.includes(alex)&&!mail.body.includes(lee))
      const body='I checked and support '+[...sam].join(', ')+'. You may share the choice.'
      await reply(join(root,'network','venue'),network.mail,body)
      await press(a,'Check test email')
      if(!key){
        await a.getByText(/Unresolved. No unique authorized choice/).waitFor()
        assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
        assert.equal(network.mail.box.inbox().length,2)
        assert(!(await inspect(network.lee)).view.work.selection)
        assert.deepEqual(errors,[])
        console.log(JSON.stringify({domain,elapsed:Date.now()-start,emails:1}))
        return
      }
      const named=key+' · '+labels['ABCD'.indexOf(key)]
      await press(a,'Confirm and share '+named)
      await b.getByText('Supported proposal '+named,{exact:true}).waitFor()
      elapsed=Date.now()-start
      const end=await inspect(network.lee)
      assert.equal(end.view.work.selection,key)
      assert.equal(network.mail.box.inbox().length,2)
      const outside=JSON.stringify([end,...network.logs])
      for(const marker of [network.mail.thread,body,'sam@example.test'])assert(!outside.includes(marker))
      for(const p of [a,b]){
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await p.close()
      }
      assert.deepEqual(errors,[])
    }finally{await network.close()}
    const control=await manual(join(root,'email'),alex,lee,sam,false,{goal,labels})
    assert.equal(control.result,key)
    assert(control.onTime&&elapsed<600000)
    console.log(JSON.stringify({domain,key,actions,setup,elapsed,manual:control.elapsed}))
  }finally{rmSync(root,{recursive:true,force:true})}
}

test('one shared proposal workflow',{timeout:260000},async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    await t.test('independent pairs',{concurrency:4},async group=>{
      await Promise.all(scenarios.map(({domain},i)=>group.test(domain,()=>exercise(browser,i))))
    })
  }finally{await browser.close()}
})

if(negotiating)test('ordinary mail only with the same four decisions',async()=>{
  for(const [i] of cases.entries()){
    const root=mkdtempSync(join(tmpdir(),'planetary-negotiation-mail-'))
    try{await checklist(root,i)}finally{rmSync(root,{recursive:true,force:true})}
  }
})
