import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium, type Page, type Browser } from 'playwright'
import { rehearse } from '../scripts/workshop-learning.ts'
import { manual, reply } from './workshop-mail.ts'

const cases=[
  {goal:'Choose an online guide',labels:['HTML €45','Audio only €45','EPUB €80','Text €55'],
    costs:['45','45','80','55'],alex:'ABD',lee:'ACD',sam:'ABC',key:'A'},
  {goal:'Choose a museum exhibit format',labels:['Audio only €48','EPUB €55','HTML €45','Text €50'],
    costs:['48','55','45','50'],alex:'ACD',lee:'BCD',sam:'ABD',key:'D'}
]
const markers=['I can spend up to','I need reflowable text']

async function click(p:Page,name:string){
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  const posted=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  const response=await posted
  if(!response.ok())throw Error(name+' failed · '+(await response.json()).error)
}

async function setup(p:Page,alex:boolean,next:boolean){
  assert.equal(await p.getByText('Use for this goal only').count(),0)
  await click(p,'My private requirement')
  if(!next){
    await p.getByLabel('What do you need to check?').fill(alex?markers[0]+' €65':markers[1])
    if(!alex)await p.getByLabel('Warning phrase').fill('audio only')
    await click(p,'Save on my node')
  }else{
    await p.getByText(alex?markers[0]+' €65':markers[1],{exact:true}).waitFor()
    assert.equal(await p.getByText(/not in use/).count(),1)
    if(alex){
      await p.getByRole('button',{name:'Correct requirement'}).click()
      await p.getByLabel('What do you need to check?').fill(markers[0]+' €50')
      await click(p,'Confirm correction')
      await p.getByText(/corrected · not in use/).waitFor()
    }else{
      await click(p,'Pause requirement')
      assert.equal(await p.getByRole('button',{name:'Use for this goal only'}).count(),0)
      await click(p,'Resume requirement')
    }
  }
  await click(p,'Use for this goal only')
  await p.getByText(/· in use for this goal/).waitFor()
}

async function select(p:Page,index:number,alex:boolean,learning:boolean){
  const c=cases[index], choices=alex?c.alex:c.lee
  const exclude=[...'ABCD'].find(k=>!choices.includes(k))!
  const warning=p.getByText('Possible conflict for '+exclude,{exact:false})
  if(learning)await warning.waitFor()
  else assert.equal(await warning.count(),0)
  const toggle=(id:string)=>p.getByRole('checkbox',{name:new RegExp('^'+id+' ·')})
  const verify=p.getByRole('checkbox',{name:/I checked that every selected/})
  if(learning){
    await toggle(exclude).check()
    await p.getByText(/^Unverified/).waitFor()
    assert(await verify.isDisabled())
    const fact=p.getByLabel(/^Verified for /)
    if(alex)await fact.fill(c.costs['ABCD'.indexOf(exclude)])
    else await fact.selectOption('absent')
    await p.getByText(/^Conflicts with your requirement/).waitFor()
    assert(await verify.isDisabled())
    await toggle(exclude).uncheck()
  }
  for(const id of choices)await toggle(id).check()
  if(learning){
    for(const id of choices){
      const k='ABCD'.indexOf(id)
      const fact=p.getByRole(alex?'textbox':'combobox',{name:'Verified for '+c.labels[k],exact:true})
      if(alex)await fact.fill(c.costs[k])
      else await fact.selectOption('present')
    }
  }
  await verify.check()
}

async function run(browser:Browser,learning:boolean){
  await rehearse(learning?15540:15560,async(round,root,network)=>{
    const start=Date.now(), i=Number(round==='pickup'), c=cases[i]
    const posts=[0,0], errors:string[]=[]
    const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,k)=>{
      const p=await browser.newPage({viewport:{width:390,height:844}})
      p.setDefaultTimeout(100000)
      p.on('pageerror',err=>errors.push(err.name))
      p.on('request',req=>{
        if(req.method()!=='POST')return
        posts[k]++
        const body=req.postData()!
        if(markers.some(m=>body.includes(m))&&JSON.parse(body).command?.action!=='goalMemory')errors.push('outbound marker')
      })
      await p.goto(url)
      return p
    }))
    try{
      if(learning)await Promise.all([setup(a,true,!!i),setup(b,false,!!i)])
      await a.getByLabel('Shared goal',{exact:true}).fill(c.goal)
      for(const [k,label] of c.labels.entries()){
        if(k>1)await a.getByRole('button',{name:'Add alternative'}).click()
        await a.getByLabel('Alternative '+'ABCD'[k],{exact:true}).fill(label)
      }
      await select(a,i,true,learning)
      await click(a,'Save privately')
      for(const [p,name] of [[b,'Publish availability'],[a,'Find a contributor'],[a,'Request private channel'],
        [b,'Allow private channel'],[a,'Verify and read offer'],[a,'Invite Lee'],[b,'Accept invitation'],[a,'Send question']] as const)
        await click(p,name)
      await b.getByText(c.goal,{exact:true}).waitFor()
      await select(b,i,false,learning)
      await click(b,'Send my choices')
      await click(a,'Send one email')
      await reply(join(root,'venue'),network.mail,'I checked and support '+[...c.sam].join(', ')+'. You may share the choice.')
      await click(a,'Check test email')
      const named=c.key+' · '+c.labels['ABCD'.indexOf(c.key)]
      await click(a,'Confirm and share '+named)
      await b.getByText('Supported proposal '+named,{exact:true}).waitFor()
      const elapsed=Date.now()-start
      assert(elapsed<600000)
      const actions=[...posts]
      for(const [k,url] of [network.alex,network.lee].entries()){
        const [origin,token]=url.split('/#')
        const r=await fetch(origin+'/api',{headers:{authorization:'Bearer '+token,origin}})
        assert(r.ok)
        const state=await r.json()
        assert(!JSON.stringify(state).includes(markers[1-k]))
        assert(!JSON.stringify(state.view).includes(markers[k]))
        if(i&&learning)await click(k?b:a,'Forget requirement')
      }
      for(const m of markers)assert(!JSON.stringify([network.logs,network.mail.box.inbox()]).includes(m))
      assert.deepEqual(errors,[])
      const baseline=!learning?await manual(join(root,'manual'),c.alex,c.lee,c.sam,false,c):undefined
      if(baseline)assert.equal(baseline.result,c.key)
      console.log(JSON.stringify({learning,i,key:c.key,actions,elapsed,email:baseline?.elapsed}))
    }finally{await a.close();await b.close()}
    return true
  },true)
}

test('two goals, fresh use and separate encrypted requirements',{timeout:440000},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const results=await Promise.allSettled([run(browser,true),run(browser,false)])
    for(const result of results)if(result.status==='rejected')throw result.reason
  }finally{await browser.close()}
})
