import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { launch } from '../scripts/shared-goal.ts'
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
async function support(p:Page,ids:string){
  for(const id of ids)await p.getByRole('checkbox',{name:new RegExp('^'+id+' ·')}).check()
}
const stops=[
  {domain:'no overlap',goal:'Choose a donation collection point',labels:['Dock','Lobby'],alex:'A',lee:'B',sam:'',key:''},
  {domain:'tie',goal:'Recommend a volunteer training format',labels:['Talk','Workshop','Video'],alex:'ABC',lee:'BC',sam:'BC',key:''}
]
const scenarios=process.env.PLANETARY_CHOICE_STOPS==='1'?stops:cases
async function exercise(browser:Browser,index:number) {
  const {domain,goal,labels,alex,lee,sam,key}=scenarios[index]
  const root=mkdtempSync(join(tmpdir(),'planetary-choice-'))
  const start=Date.now()
  try{
    const network=await launch(join(root,'network'),(key?15100:15200)+20*index,Date.now()+600000,false,undefined,true)
    const actions=[0,0],errors:string[]=[]
    const setup=Date.now()-start
    let elapsed=0
    try{
      const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,i)=>{
        const page=await browser.newPage({viewport:{width:390,height:844}})
        page.setDefaultTimeout(105000)
        page.on('pageerror',err=>errors.push(err.name))
        page.on('request',req=>{if(req.method()==='POST')actions[i]++})
        await page.goto(url)
        return page
      }))
      await a.getByLabel('Shared goal',{exact:true}).fill(goal)
      for(const [i,name] of labels.entries()){
        if(i>1)await press(a,'Add alternative',true)
        await a.getByLabel('Alternative '+'ABCD'[i],{exact:true}).fill(name)
      }
      await support(a,alex)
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
      const body='I support '+[...sam].join(', ')+'. You may share the choice.'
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
