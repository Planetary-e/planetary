import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {projectChange,type Repository} from '../src/eight/project-change.ts'
import {firstOwner} from '../scripts/first-owner.ts'
import {probe,roleProbe} from '../src/eight/qualification.ts'

const base='1'.repeat(40),tree='2'.repeat(40),newTree='3'.repeat(40),commit='4'.repeat(40)
const path='web/fixture.tsx',before='export const value = 5',after='export const value = 6'
const source={base,tree,text:'// public\n'+before+'\n'}
const edit={before,after,title:'Update the example value'}
const prepare={op:'prepare',project:'demo',request:'Update value',path,approved:true} as const
const publish=(ticket:string)=>({op:'publish',project:'demo',ticket,approved:true} as const)
function fixture(){
  const writes:{resource:string,data:object}[]=[]
  const repo:Repository={
    login:async()=>'fixture',read:async()=>source,main:async()=>base,
    async post(resource,data){
      writes.push({resource,data})
      if(resource==='git/trees')return {sha:newTree}
      if(resource==='git/commits')return {sha:commit}
      if(resource==='git/refs')return {object:{sha:commit}}
      return {number:42,head:{sha:commit}}
    }
  }
  let now=1000
  const run=projectChange(repo,()=>now)
  const ctx:Parameters<typeof run>[1]={revision:'v1',project:'demo',model:'fixture',signal:new AbortController().signal,
    current:()=>true,generate:async()=>JSON.stringify(edit),search:task=>task(ctx.signal)}
  return {writes,repo,run,ctx,expire:()=>now+=600000}
}
test('A single reviewed edit is bound to the displayed source, branch, project and account',async()=>{
  const {run,ctx,writes}=fixture()
  const old=(await run(prepare,ctx)).draft!
  await run({...publish(old.ticket),op:'discard'},ctx)
  await assert.rejects(run(publish(old.ticket),ctx))
  const draft=(await run(prepare,ctx)).draft!
  assert.equal(draft.diff,'@@ -2,1 +2,1 @@\n-'+before+'\n+'+after)
  assert.equal(writes.length,0)
  await assert.rejects(run({...publish(draft.ticket),content:'another edit'} as ReturnType<typeof publish>,ctx))
  await assert.rejects(run({...publish(draft.ticket),project:'other'},ctx))
  const result=run(publish(draft.ticket),ctx)
  await assert.rejects(run(publish(draft.ticket),ctx))
  assert.equal((await result).number,42)
  assert.match(draft.branch,/^planetary\/review-[a-f0-9-]+$/)
  assert.deepEqual(writes,[
    {resource:'git/trees',data:{base_tree:tree,tree:[{path,mode:'100644',type:'blob',content:'// public\n'+after+'\n'}]}},
    {resource:'git/commits',data:{tree:newTree,parents:[base],message:edit.title}},
    {resource:'git/refs',data:{ref:'refs/heads/'+draft.branch,sha:commit}},
    {resource:'pulls',data:{head:draft.branch,base:'main',title:edit.title,body:draft.body}}
  ])
})
test('Changed conditions, replay, malformed edits and partial writes fail closed',async()=>{
  for(const reason of ['account','head','revision','model','time','revocation','cancel','partial']){
    const {ctx,repo,run,expire,writes}=fixture()
    const {ticket}=(await run(prepare,ctx)).draft!
    if(reason==='account')repo.login=async()=>'another'
    if(reason==='head')repo.main=async()=>newTree
    if(reason==='revision')ctx.revision='v2'
    if(reason==='model')ctx.model='other'
    if(reason==='time')expire()
    if(reason==='revocation')ctx.current=()=>false
    if(reason==='cancel')ctx.signal=AbortSignal.abort()
    if(reason==='partial')repo.post=async(resource,data)=>{writes.push({resource,data});throw Error('secret')}
    await assert.rejects(run(publish(ticket),ctx),e=>!String(e).includes('secret'))
    await assert.rejects(run(publish(ticket),ctx))
    assert.equal(writes.length,reason==='partial'?1:0)
  }
  const {ctx,repo,run,writes}=fixture()
  let reads=0
  repo.read=async()=>{reads++;return source}
  for(const bad of ['../../secrets','src/../file.ts','src/a.ts?token','.github/workflows/test.ts','web/a.d.ts'])
    await assert.rejects(run({...prepare,path:bad},ctx))
  assert.equal(reads,0)
  for(const patch of [{path:'src/other.ts'},{before:'value'},{after:before},{after:'export const result = '},
    {after:'// hidden\u202e'},{title:'@someone'},{after:'x'.repeat(9000)}])
    await assert.rejects(run(prepare,{...ctx,generate:async()=>JSON.stringify({...edit,...patch})}))
  repo.read=async()=>({...source,text:before+'\n'+before})
  await assert.rejects(run(prepare,ctx))
  assert.equal(writes.length,0)
})

test('Mac owner reviews an isolated file through the existing ChatGPT route and publishes only on approval',{timeout:35000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-review-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const {repo,writes}=fixture()
  const requests:string[]=[]
  let models=['sample'],discoveries=0,available='sample'
  const launch=()=>firstOwner(undefined,true,{},undefined,{disableCompanion:true},undefined,{
    device:{...(process.platform==='win32'?{os:'win32',arch:'x64'}:{os:'darwin',arch:'arm64'}),cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]},
    macConnection:()=>({status:()=>({state:'authorized',profile:'fixture',models,displayNames:{sample:'Synthetic'}}),
      async start(){throw Error()},async discover(){discoveries++;return models=[available]},async disconnect(){throw Error()},forget(){throw Error()},close(){},
      async generate(input){
        assert(input.includedOnly)
        const prompt=input.text
        if(prompt.includes('single edit to the supplied')){
          requests.push(prompt)
          return {text:JSON.stringify(edit),input:10,output:12}
        }
        const text=prompt===probe('planning')?'{"answer":"10:20","evidence":["A","B","C"]}':
          prompt===probe('understanding')?'{"answer":"wording","evidence":["B"]}':
          prompt===probe('classification')?'{"answer":"compare","evidence":["B"]}':
          prompt===roleProbe('verification')?'{"answer":"contradicted","evidence":["A","C"]}':
          prompt.includes('mode (chat or delegate)')?'{"mode":"delegate","reply":""}':
          prompt.includes('route (local')?'{"route":"local","question":""}':
          prompt.includes('Return only JSON with decision')?'{"decision":"accept","feedback":"none"}':
          JSON.stringify({action:'draft',next:'none',proposal:'Private example notes.',evidence:'Suggested plan',question:'none'})
        return {text,input:20,output:12}
      }})
  },true,{github:repo})
  let app=await launch()
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(app.url)
    await press('Choose AI')
    await press('ChatGPT')
    await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    await press('Check and use ChatGPT')
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    const field=page.locator('.compose textarea')
    await field.fill('Prepare a private example with hidden context')
    await field.press('Enter')
    await page.getByText('Private example notes.',{exact:true}).first().waitFor()
    async function prepareAfterRestart(){
      await page.goto('about:blank')
      await app.close()
      // A restart preserves the approved profile and route, but clears the provider catalogue.
      models=[]
      discoveries=0
      app=await launch()
      await page.goto(app.url)
      await page.getByText('Private example notes.',{exact:true}).first().waitFor()
      assert.equal(discoveries,0)
      await press('Project actions')
      await press('Pull request')
      await page.getByLabel('File on main').fill(path)
      await page.getByLabel('What should change?',{exact:true}).fill(prepare.request)
      await press('Prepare change')
    }
    available='unapproved-alternative'
    await prepareAfterRestart()
    await page.getByRole('dialog',{name:'Planetary pull request'}).getByRole('alert').waitFor()
    assert.equal(discoveries,1)
    assert.equal(requests.length,0)
    assert.equal(writes.length,0)
    available='sample'
    await prepareAfterRestart()
    await page.getByLabel('Proposed diff').waitFor()
    assert.equal(discoveries,1)
    assert.equal(requests.length,1)
    assert(!requests[0].includes('hidden context')&&!requests[0].includes('Private example'))
    assert.deepEqual(JSON.parse(requests[0].split('\n').at(-1)!),{objective:prepare.request,knowledge:[],source:{path,text:source.text}})
    assert.equal(writes.length,0)
    await press('Create public pull request')
    const link=page.getByRole('link',{name:'View Planetary #42 on GitHub'})
    assert.equal(await link.getAttribute('href'),'https://github.com/Planetary-e/planetary/pull/42')
    assert.equal(writes.length,4)
  }finally{
    await browser.close()
    await app.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
