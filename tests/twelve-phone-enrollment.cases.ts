import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'
import {probe} from '../src/eight/qualification.ts'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {listenPrivateMobile,type PhoneAgent} from '../src/mobile-review.ts'
import type {Identity} from '../src/identity.ts'

test('Physical controller rejects invalid routes and missing authority before opening a listener',()=>{
  const before=process.env.PLANETARY_PRIVATE_NETWORK
  const host={role:'b',active:()=>true,address:'192.168.1.1',allowed:true,port:53000,protection:'enclave'} as Identity
  const book={agent:{} as PhoneAgent,workspace(){return undefined},saveWorkspace(){throw Error()}}
  try{
    delete process.env.PLANETARY_PRIVATE_NETWORK
    assert.throws(()=>listenPrivateMobile(book,'project',host,Date.now()+1000))
    process.env.PLANETARY_PRIVATE_NETWORK='1'
    for(const delta of [{address:'127.0.0.1'},{address:'0.0.0.0'},{address:'example.invalid'},{address:'8.8.8.8'},
      {port:80},{protection:'software'},{active:()=>false},{allowed:false},{role:'a'}])
      assert.throws(()=>listenPrivateMobile(book,'project',{...host,...delta} as Identity,Date.now()+1000))
    for(const deadline of [Date.now()-1,Date.now()+310000,Infinity])
      assert.throws(()=>listenPrivateMobile(book,'project',host,deadline))
    assert.throws(()=>listenPrivateMobile({...book,agent:undefined},'project',host,Date.now()+1000))
  }finally{
    if(before===undefined)delete process.env.PLANETARY_PRIVATE_NETWORK
    else process.env.PLANETARY_PRIVATE_NETWORK=before
  }
})

test('Mac trial · qualify from scratch and grant a single project without reloading',{timeout:45000},async t=>{
  const before={...process.env}
  const folder=realpathSync(mkdtempSync(join(tmpdir(),'planetary-enroll-')))
  t.after(()=>{process.env=before;rmSync(folder,{recursive:true,force:true})})
  process.env.PLANETARY_RUNTIME=join(folder,'node')
  process.env.PLANETARY_RECOVERY_DIR=join(folder,'copies')
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(folder,'witnesses')
  delete process.env.PLANETARY_RECOVERY_STATION
  const book=firstStore('first-owner',Date.now,true,true)
  const goal='Review the fictional guide'
  const state=await change(fresh(Date.now(),true),{kind:'new',goal,criterion:''},Date.now(),new AbortController().signal)
  book.saveWorkspace(state)
  book.close()
  let calls=0,ended=0
  let agent:PhoneAgent|undefined
  const app=await firstOwner(undefined,true,{},undefined,{disableCompanion:true,simulator:{
    until:Date.now()+60000,codes:{mac:'0123456789ABCDEF',phone:'FEDCBA9876543210'},
    async begin(store,project){
      assert.equal(project,state.selected)
      agent=store.agent
      return {active:()=>!ended,async close(){ended++}}
    }
  }},undefined,{
    device:{os:'fixture',arch:'test',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'},
    chat:{status:()=>({state:'authorized',profile:'a',models:['mock'],displayNames:{mock:'Test'}}),
      async start(){throw Error()},async discover(){return ['mock']},async disconnect(){throw Error()},close(){},
      async generate(input){
        assert(input.includedOnly)
        calls++
        const text=input.text===probe('planning')?'{"answer":"10:20","evidence":["A","B","C"]}':
          input.text===probe('understanding')?'{"answer":"wording","evidence":["B"]}':
          input.text.includes('action (reply, verify')?
          '{"action":"reply","proposal":"Guide ready.","evidence":"Greeting","question":"none","next":"none"}':
          assert.fail('Unexpected provider request after enrollment')
        return {text,input:20,output:12}
      }}
  },true,{daily:true})
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:800}})
    page.setDefaultTimeout(6000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?
      route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const url=new URL(app.url)
    const headers={authorization:'Bearer '+url.hash.slice(1),origin:url.origin,'content-type':'application/json'}
    for(const [api,command] of [
      ['connections',{kind:'connect',via:'simulator',approved:true,project:state.selected}],
      ['connections',{kind:'connect',via:'macAgent',approved:true,chatGPT:true,project:state.selected}],
      ['assist',{kind:'assist',request:{op:'login'}}],
      ['assist',{kind:'assist',request:{op:'nodeAgent',enabled:true}}]
    ] as const){
      const current=await (await fetch(url.origin+'/api/objectives',{headers})).json()
      const response=await fetch(url.origin+'/api/'+api,{headers,method:'POST',
        body:JSON.stringify({command,expires:current.view.expires??null,revision:current.revision})})
      assert.equal(response.status,403)
      await response.text()
    }
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    await page.getByRole('textbox',{name:'Project message'}).waitFor()
    assert.equal(await page.locator('button.project[aria-current=page]').getAttribute('title'),goal)
    await page.locator('button.project[title="'+goal+'"]').click()
    await page.getByText('FEDCBA9876543210').waitFor()
    assert.equal(await button('Allow iPhone control').count(),0)
    const grant=button('Allow Mac agent with ChatGPT')
    assert.equal(await grant.count(),0)
    await button('Use this Mac’s ChatGPT plan').click()
    await page.getByLabel(/I use a personal plan/).check()
    assert.equal(calls,0)
    await button('Approve once').click()
    await page.getByText('ChatGPT subscription is ready.').waitFor()
    await button('Close').click()
    const field=page.locator('.compose textarea')
    await field.fill('Hi there')
    await field.press('Enter')
    await button('Use ChatGPT and send').click()
    await page.getByText('Guide ready.',{exact:true}).first().waitFor()
    assert.equal(calls,2) // enrollment and one reply, no extra role check
    assert.equal(agent,undefined)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'Pair.png')})
    await grant.click()
    await button('End control').waitFor()
    assert.equal((agent as PhoneAgent|undefined)?.view().phase,'ready')
    await button('End control').click()
    await grant.waitFor()
    assert.equal(ended,1)
  }finally{await browser.close();await app.close()}
})
