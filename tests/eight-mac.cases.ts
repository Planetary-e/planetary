import {probe,roleProbe} from '../src/eight/qualification.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'
import type {ChatGPTStatus} from '../src/eight/chatgpt.ts'

test('Mac workspace · separate projects, current records, recovery controls and one reviewed brief',{timeout:45000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-mac-ui-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const auth:ChatGPTStatus={state:'authorized',profile:'fictional',models:['fixture-1'],displayNames:{'fixture-1':'Synthetic'}}
  const requests:string[]=[]
  const app=await firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'x64',cpu:'Intel',ram:8,free:2,local:[],accelerator:'Unknown'},
    chat:{status:()=>auth,async start(){throw Error()},async discover(){return auth.models},
      async generate(input){
        requests.push(input.text)
        return {text:requests.length===1?'{"answer":"10:20","evidence":["A","B","C"]}':'Check the roof area.\nMeasure the usable roof by Friday.',input:20,output:12}
      },async disconnect(){return true},close(){}}})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:800}})
    page.setDefaultTimeout(4500)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.name))
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===new URL(app.url).origin)return route.continue()
      errors.push('external')
      return route.abort()
    })
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const submit=async(text:string)=>{
      const input=page.locator('.compose textarea')
      await input.fill(text)
      await input.press('Enter')
      await page.locator('.mac-ui fieldset:enabled').waitFor()
    }
    const check=async(name:string)=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('#main,.scroll,dialog[open]')].every(el=>el.scrollWidth<=el.clientWidth+1)))
      if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,name+'.png')})
    }
    await page.goto(app.url)
    await page.locator('.first').waitFor()
    await check('First')
    const goal='Community solar pilot'
    await submit(goal)
    await page.locator('#thread').waitFor()
    assert.equal(await page.locator('dialog[open],.compose select').count(),0)
    await page.getByText('Private working brief',{exact:true}).waitFor()
    assert.equal(requests.length,0)
    await submit('What does the lamp supplier charge?')
    await page.locator('.thread-source').filter({hasText:'€38'}).waitFor()
    await press('Dismiss')
    await submit('Test a joint proposal for ten households.')
    await press('Use as target')
    const update='Friday access is still unconfirmed.'
    await submit(update)
    await press('Save private note · 7 days')
    await page.getByText(update,{exact:true}).waitFor()
    assert(!/€456|battery lamps/.test(await page.locator('#thread').innerText()))
    await check('Project')
    await press('Plan')
    await page.locator('dialog #ob-target').waitFor()
    await check('Plan')
    await press('Close')
    await press('New project')
    await submit('Organize an accessible repair workshop in Porto')
    await page.locator('.thread-source').filter({hasText:'18 accessible workstations'}).waitFor()
    assert(!(await page.locator('#thread').innerText()).includes('energy resilience'))
    await check('Direct')
    assert(!(await page.locator('#thread').innerText()).includes(update))
    await page.getByRole('button',{name:/Today/}).click()
    await check('Today')
    await page.keyboard.press('Meta+k')
    await page.getByRole('searchbox').fill('solar')
    await page.getByRole('searchbox').press('Enter')
    await page.getByText(update,{exact:true}).waitFor()
    await submit('Check the meter on Monday')
    await press('Add as task')
    await page.locator('.thread-task').filter({hasText:'Check the meter on Monday'}).waitFor()
    await press('Memory')
    await page.getByText('Private memory',{exact:true}).click()
    page.once('dialog',d=>d.accept())
    await press('Forget note · '+update)
    await page.getByText(update,{exact:true}).first().waitFor({state:'detached'})
    await press('Close')
    await press('New project')
    await submit('What is the minimum order for battery lamps?')
    await page.locator('.calculation').filter({hasText:'€456 minimum group total'}).waitFor()
    assert.equal(await page.getByText('Confirm this goal',{exact:true}).count(),0)
    assert.equal(await page.locator('.thread-source').count(),1)
    await check('Cost')
    await press('Settings')
    await page.locator('dialog').getByText('Export & recovery').click()
    await page.getByText('Take my information with me').waitFor()
    await press('Close')
    await press('Assistance & privacy')
    await page.getByLabel('What may leave this computer?').selectOption('each')
    await press('Save preferences')
    await press('Preview a short test')
    await page.getByLabel(/I use a personal plan/).check()
    await press('Approve once')
    await press('Accept recommendation')
    await press('Close')
    await press('New project')
    await submit('How do we size an array?')
    await page.getByRole('button',{name:/Review request with/}).click()
    await page.locator('dialog pre').filter({hasText:'How do we size an array?'}).waitFor()
    assert.equal(requests.length,1)
    await page.getByLabel(/I use a personal plan/).check()
    assert(await page.getByRole('button',{name:'Approve once'}).isDisabled())
    await page.getByLabel(/This is my own/).check()
    await press('Approve once')
    await press('Keep last line as a task')
    await page.locator('.thread-task').filter({hasText:'Measure the usable roof by Friday.'}).click()
    assert.equal(requests.length,2)
    assert(requests[1].includes('How do we size an array?'))
    assert(!requests.join('').match(/Community solar|Porto|Friday access|ten households/))
    await page.reload()
    await page.locator('nav').getByText('How do we size an array?',{exact:true}).click()
    assert(await page.locator('.thread-task').filter({hasText:'Measure the usable roof by Friday.'}).locator('input').isChecked())
    await page.setViewportSize({width:480,height:550})
    await check('Narrow')
    await press('Plan')
    await page.getByText('Measure the usable roof by Friday.',{exact:true}).first().waitFor()
    assert(!(await page.locator('body').innerText()).includes(update))
    await check('NarrowPlan')
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})

test('personal composer runs ChatGPT through the same agent, local tool, revisions and project history', {timeout:process.env.PLANETARY_TEST_MODELS?160000:55000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-plan-ui-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const requests:string[]=[]
  const boxes=JSON.parse(readFileSync(new URL('./fixtures/alpha10-discover-results.json',import.meta.url),'utf8'))[0].tool
  let finish!:()=>void
  const pendingReply=new Promise<void>(resolve=>{finish=resolve})
  const answers=['Check opening times.','Leave at nine.','Bring a notebook.','Start with the trail.',
    'Invite everyone.', 'Invite five organizers to try Planetary together on Friday and report how many respond.']
  let linked=false
  const launch=()=>firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma','qwen']},
    macConnection:()=>{
      linked=true
      return {status:()=>({state:'authorized',profile:'fixture',models:['sample'],displayNames:{sample:'Synthetic'}}),
        async start(){throw Error()},async discover(){return ['sample']},
        async generate(input){
          assert.equal(input.includedOnly,true)
          requests.push(input.text)
          if(requests.length===2)await pendingReply
          const prompt=input.text
          if(prompt.includes('Optional sixth field commitment')){
            const {objective}=JSON.parse(prompt.split('\n').at(-1)!)
            if(objective.startsWith('Pack journals')){
              const {history,software}=JSON.parse(prompt.split('\n').at(-1)!)
              if(software)assert(!('routine' in software))
              const repeat=objective.includes('91 journals')
              if(repeat&&!software){
                assert.equal(history.length,2)
                assert(prompt.includes('proactively build'))
                return {text:JSON.stringify({action:'build',question:'repeat',next:boxes.program.name,proposal:boxes.program.code,
                  evidence:JSON.stringify([{journals:37,capacity:8},{journals:71,capacity:12},boxes.example])}),input:20,output:12}
              }
              return {text:JSON.stringify({action:'answer',evidence:'Rounded up.',question:'none',next:'none',
                proposal:repeat?software.text:objective.includes('37 journals')?'5 boxes':'6 boxes'}),input:20,output:12}
            }
            if(objective==='Build a Python tool for batch means.'){
              const {software}=JSON.parse(prompt.split('\n').at(-1)!)
              if(software)assert.equal(software.text,'3.0')
              return {text:JSON.stringify(software?
                {action:'answer',proposal:'Review the batch means tool in Actions.',evidence:'Example mean 3',next:'none',question:'none'}:
                {action:'build',proposal:'def tool(data,state):\n    xs=[float(x) for x in data["batch"].split(",")]\n    return {"text":str(sum(xs)/len(xs)),"state":state}',
                  next:'Batch mean',evidence:'{"batch":"1,5"}',question:'python'}),input:20,output:12}
            }
            if(objective==='Make a counting tool.'){
              const {software}=JSON.parse(prompt.split('\n').at(-1)!)
              if(software)assert.equal(software.text,'4')
              return {text:JSON.stringify(software?
                {action:'answer',proposal:'Review the counter in Actions.',evidence:'Example result 4',next:'none',question:'none'}:
                {action:'build',proposal:'({step},{n=0})=>({text:String(n+step),state:{n:n+step}})',next:'Counter',evidence:'{"step":4}',question:'none'}),input:20,output:12}
            }
            if(objective.startsWith('Check my figures,')){
              const {analysis}=JSON.parse(prompt.split('\n').at(-1)!)
              if(analysis)assert.deepEqual(analysis.results,[[8,15],[23]])
              return {text:JSON.stringify({action:analysis?'answer':'calculate',proposal:analysis?
                'The total is 23 units. Check the larger batch first.':JSON.stringify([['Units','$1 $2 *'],['Total','@1 sum']]),
                evidence:'Owner numbers',next:'none',question:'none'}),input:20,output:12}
            }
            const pickup=/^(\w+) took on the job of getting me the (\w+)\./.exec(objective)
            if(pickup)return {text:JSON.stringify({action:'answer',proposal:'Confirm the timing with '+pickup[1]+'.',
              evidence:'Owner message',next:'none',question:'none',
              commitment:{item:pickup[2],person:pickup[1],direction:'them',signal:'promise'}}),input:20,output:12}
            const match=/^I earmarked the (\w+) for (\w+)\./.exec(objective)
            if(match)return {text:JSON.stringify({action:'answer',proposal:'Check collection time with '+match[2]+'.',
              evidence:'Owner message',next:'none',question:'none',
              commitment:{item:match[1],person:match[2],direction:'me',signal:'promise'}}),input:20,output:12}
          }
          const text=prompt===probe('planning')?'{"answer":"10:20","evidence":["A","B","C"]}':
            prompt===probe('understanding')?'{"answer":"wording","evidence":["B"]}':
            prompt===probe('classification')?'{"answer":"compare","evidence":["B"]}':
            prompt===roleProbe('verification')?'{"answer":"contradicted","evidence":["A","C"]}':
            prompt.includes('mode (chat or delegate)')?'{"mode":"delegate","reply":"I’ll check."}':
            prompt.includes('route (local')?'{"route":"local","question":""}':
            prompt.includes('Return only JSON with decision')?(prompt.includes('Invite everyone.')?
              '{"decision":"revise","feedback":"Specify a group, date and observable result."}':'{"decision":"accept","feedback":"none"}'):
            prompt.includes('unconfirmed offers')?JSON.stringify(prompt.includes('"comparison":')?
              {action:'outreach',proposal:'Can you confirm the Tuesday workshop for €170?',evidence:'Neither offer is confirmed.',question:'none',next:'none'}:
              {action:'compare',proposal:'[300,2,[[1,1,1,170,0],[1,1,2,150,0],[2,2,1,120,0],[2,2,2,160,0]]]',evidence:'',question:'',next:''}):
            JSON.stringify({action:'draft',next:'Verify the schedule.',proposal:answers.shift()??'Use 10 minutes for introductions, 10 for planning and 10 for questions.',evidence:'Suggested plan',question:'none'})
          return {text,input:20,output:12}
        },async disconnect(){throw Error()},forget(){throw Error()},close(){linked=false}}
    }
  },true)
  let app=await launch()
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(4000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(app.url)
    const choice=page.getByRole('button',{name:'Choose AI',exact:true})
    const selected=async(name:string)=>{
      await choice.filter({hasText:name}).waitFor()
      await choice.click()
      await page.getByRole('button',{name,pressed:true,exact:true}).waitFor()
      await choice.press('Escape')
      await page.getByRole('group',{name:'Use for replies'}).waitFor({state:'hidden'})
    }
    await selected('Local AI')
    const sidebar=page.getByRole('navigation',{name:'Workspace'})
    await sidebar.waitFor()
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'Sidebar.png')})
    const composer=page.locator('.compose textarea')
    await composer.fill('Draft before my first project')
    await press('Tools & apps')
    await page.getByText('Make a familiar task easier').waitFor()
    await press('New tool')
    await page.getByText('What should your tool do?').waitFor()
    assert.equal(await composer.inputValue(),'Build a reusable tool that ')
    await press('Today')
    assert.equal(await composer.inputValue(),'Draft before my first project')
    await press('Hide sidebar')
    await sidebar.waitFor({state:'hidden'})
    await press('Show sidebar')
    await sidebar.waitFor()
    const toggle=()=>page.evaluate(()=>window.dispatchEvent(new CustomEvent('planetary-menu',{detail:'sidebar'})))
    await toggle()
    await sidebar.waitFor({state:'hidden'})
    await toggle()
    await sidebar.waitFor()
    for(const [name,title] of [['Search','Search projects'],['People','People'],['Memory','Memory'],['Settings','Settings']]){
      await page.locator('#rail').getByRole('button',{name:new RegExp('^'+name)}).click()
      await page.getByRole('dialog',{name:title,exact:true}).waitFor()
      if(name==='Memory'){
        await page.getByText('Private memory',{exact:true}).click()
        await page.getByLabel('New private note').waitFor()
      }
      await press('Close')
    }
    await press('New project')
    await page.getByText('What are we working on?').waitFor()
    await page.locator('.compose textarea:focus').waitFor()
    await press('Today')
    await page.locator('.first').waitFor()
    await page.setViewportSize({width:480,height:600})
    await press('Show sidebar')
    await sidebar.waitFor()
    await press('People')
    await page.getByText('Start a project to see who could help.').waitFor()
    await press('Close')
    await sidebar.waitFor({state:'hidden'})
    await page.setViewportSize({width:1120,height:800})
    await sidebar.waitFor()
    assert.equal(await composer.inputValue(),'Draft before my first project')
    await choice.click()
    assert.deepEqual(await page.getByRole('group',{name:'Use for replies'}).getByRole('button').allTextContents(),['Local AI','ChatGPT','Custom'])
    await press('ChatGPT')
    assert(!linked)
    await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    assert.equal(requests.length,0)
    await press('Check and use ChatGPT')
    await page.locator('dialog[open]').waitFor({state:'detached'})
    await page.locator('.compose textarea:focus').waitFor()
    assert.equal(await composer.inputValue(),'Draft before my first project')
    assert.equal(requests.length,1)
    assert(!requests[0].includes('Draft before'))
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    await selected('ChatGPT')
    await page.reload()
    await selected('ChatGPT')
    const field=page.locator('.compose textarea')
    const goal='Plan a morning visit to a museum'
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    await choice.click()
    await press('Local AI')
    await selected('Local AI')
    await choice.click()
    await press('ChatGPT')
    await press('Use ChatGPT')
    await page.locator('.compose textarea:focus').waitFor()
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    assert.equal(requests.length,1)
    await field.fill(goal)
    await choice.click()
    await press('Local AI')
    await selected('Local AI')
    await choice.click()
    await press('ChatGPT')
    await selected('ChatGPT')
    assert.equal(await field.inputValue(),goal)
    assert.equal(await page.locator('dialog[open],.compose select').count(),0)
    assert.equal(requests.length,1)
    for(const width of [1100,375]){
      await page.setViewportSize({width,height:740})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'provider-'+width+'.png')})
    }
    await page.setViewportSize({width:1100,height:740})
    const checkPlan=page.getByRole('button',{name:'Use ChatGPT and send'})
    await checkPlan.waitFor()
    assert.equal(await page.locator('#thread,button.project').count(),0)
    assert.equal(await field.inputValue(),goal)
    await press('Cancel')
    assert.equal(await page.locator('#thread,button.project').count(),0)
    assert.equal(await field.inputValue(),goal)
    await field.press('Enter')
    await checkPlan.waitFor()
    assert(await checkPlan.evaluate(button=>button===document.activeElement))
    assert(await checkPlan.evaluate(button=>!button.dispatchEvent(new KeyboardEvent('keydown',
      {key:'Enter',repeat:true,cancelable:true,bubbles:true}))))
    assert.equal(requests.length,1)
    assert.equal(await page.locator('dialog[open],.compose input[type=checkbox]').count(),0)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'inline.png')})
    await checkPlan.click()
    const stop=page.locator('.writer').getByRole('button',{name:'Stop',exact:true})
    try{
      await stop.waitFor({timeout:5000})
      assert(await stop.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))
    }finally{finish()}
    await stop.waitFor({state:'detached'})
    await page.getByText('Check opening times.',{exact:true}).first().waitFor()
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    assert.equal(await field.inputValue(),'')
    await field.fill('Suggest a time to leave')
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'direct.png')})
    await page.getByLabel('What’s shared?',{exact:true}).click()
    await page.getByText('Inspect request',{exact:true}).click()
    const preview=await page.locator('.chat-detail pre').innerText()
    assert(preview.includes('museum')&&preview.includes('Check opening times.')&&preview.includes('Suggest a time to leave'))
    await page.getByLabel('What’s shared?',{exact:true}).click()
    await field.press('Enter')
    await page.getByText('Leave at nine.',{exact:true}).waitFor()
    assert.equal(requests.length,6)
    const intake=JSON.parse(requests[4].split('\n').at(-1)!)
    assert.deepEqual(intake,{knowledge:[],objective:JSON.parse(preview).message,history:JSON.parse(preview).history})
    assert(requests[4].includes('action (reply, verify'))
    assert(requests[5].includes('JSON with decision'))
    for(const request of requests.slice(5)){
      const data=JSON.parse(request.split('\n').at(-1)!)
      assert.deepEqual(data.history,JSON.parse(preview).history)
      assert.equal(data.objective,JSON.parse(preview).message)
    }
    assert.equal(await page.locator('dialog[open],.chat-check').count(),0)
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    await press('Add context')
    await page.getByLabel('Save a document on this Mac',{exact:true}).setInputFiles({name:'route.md',mimeType:'text/markdown',buffer:Buffer.from('Private trail map')})
    await page.getByText('route.md',{exact:true}).waitFor()
    await press('Close')
    await app.close()
    app=await launch()
    await page.goto(app.url)
    await page.getByText('Leave at nine.',{exact:true}).waitFor()
    await page.getByText('Check opening times.',{exact:true}).waitFor()
    const artifact=page.getByRole('region',{name:'Project draft'}).filter({hasText:'Leave at nine.'})
    await artifact.getByText(/Verify the schedule/).waitFor()
    const download=page.waitForEvent('download')
    await artifact.getByRole('button',{name:'Save as text…'}).click()
    const result=await download
    assert.equal((await import('node:fs')).readFileSync(await result.path(),'utf8'),'Leave at nine.')
    await result.delete()
    await press('Add context')
    await page.getByText('route.md',{exact:true}).click()
    await press('Insert in message')
    assert.equal(await field.inputValue(),'Private trail map')
    await field.fill('')
    await press('Project people')
    assert.equal(await page.getByText('Does this need another person?').count(),0)
    await page.getByRole('button',{name:'Email and replies'}).waitFor()
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'people.png')})
    await press('Close')
    await page.getByRole('button',{name:'Use as plan'}).first().click()
    await press('Plan')
    assert(!await page.getByText('Confirm criterion',{exact:true}).isVisible())
    await page.getByRole('heading',{name:'Current plan'}).waitFor()
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'plan.png')})
    await press('Close')
    await field.fill('Suggest what to bring')
    let sends=0
    await page.route('**/api/agent',async route=>{
      if(route.request().method()!=='POST')return route.fallback()
      sends++
      // Lose the acknowledgement after the server started the job.
      await route.fetch()
      await route.abort()
    },{times:1})
    await press('Send to ChatGPT')
    await page.getByText('Bring a notebook.',{exact:true}).waitFor()
    assert.equal(sends,1)
    assert.equal(await field.inputValue(),'')
    assert(requests[6].includes('leave')&&requests[6].includes('museum')&&requests[6].includes('Leave at nine.'))
    assert.equal(await page.locator('dialog[open],.chat-check').count(),0)
    assert(!requests[6].includes('Private trail map'))
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'history.png')})
    const thread=page.locator('#thread')
    await thread.evaluate(el=>{el.scrollTop=0})
    await press('Jump to latest')
    assert(await thread.evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight<2))
    await page.getByRole('button',{name:'Jump to latest'}).waitFor({state:'hidden'})
    await press('New project')
    await page.locator('.compose textarea:focus').waitFor()
    await page.keyboard.type('Choose a hiking path')
    await field.press('Shift+Enter')
    assert.equal(await field.inputValue(),'Choose a hiking path\n')
    assert.equal(requests.length,8)
    await field.press('Enter')
    await page.getByText('Start with the trail.',{exact:true}).waitFor()
    assert.equal(await page.locator('.chat-check,dialog[open]').count(),0)
    assert.equal(await page.locator('#thread .bubble').count(),1)
    await page.locator('.compose textarea:focus').waitFor()
    assert(!requests[8].includes('museum')&&!requests[8].includes('notebook')&&requests[8].includes('hiking path'))
    assert.equal(requests.length,10)
    await field.fill('17 * 23')
    await page.route('**/api/agent',route=>route.fulfill({status:403,body:'{}'}),{times:1})
    await field.press('Enter')
    await page.getByText(/Couldn’t confirm delivery/).waitFor()
    await press('Refresh conversation')
    await page.getByText(/Couldn’t confirm delivery/).waitFor({state:'hidden'})
    assert.equal(await field.inputValue(),'17 * 23')
    assert.equal(requests.length,10)
    await field.press('Enter')
    await page.getByText('391',{exact:true}).waitFor()
    assert.equal(requests.length,10)
    await press('Plan')
    page.once('dialog',d=>d.accept())
    await press('Clear conversation')
    await page.locator('#thread').getByText('Start with the trail.',{exact:true}).waitFor({state:'detached'})
    await press('Close')
    await page.reload()
    await selected('ChatGPT')
    assert(!(await page.locator('#thread').innerText()).includes('Start with the trail.'))
    await page.getByLabel('What’s shared?',{exact:true}).click()
    await press('Ask me each time')
    await page.getByLabel('What’s shared?',{exact:true}).click()
    await field.fill('Check accessibility')
    await field.press('Enter')
    await checkPlan.waitFor()
    await press('Cancel')
    assert.equal(await field.inputValue(),'Check accessibility')
    assert.equal(requests.length,10)
    await field.fill("I'd like to start promoting Planetary among people")
    await field.press('Enter')
    await press('Send once')
    await page.getByText(/Invite five organizers/).first().waitFor()
    assert.equal(requests.length,18)
    assert(requests[16].includes('Specify a group')&&requests[16].includes('Invite everyone.'))
    assert(!requests.slice(10).some(r=>r.includes('trail')||r.includes('museum')||r.includes('391')))
    assert.equal(await page.locator('.eight-review,.chat-check').count(),0)
    assert.equal(await page.locator('.response-info').count(),0)
    await press('More options')
    await page.locator('.node-thread .response-info summary').click()
    await page.getByText(/6 external calls/).waitFor()
    await press('Project actions')
    const learning=page.locator('.negotiation summary')
    await learning.click()
    await press('Try package check')
    await page.locator('.negotiation summary',{hasText:'Package check'}).waitFor()
    await press('Compare options')
    assert((await field.inputValue()).includes('unconfirmed offers'))
    assert.equal(requests.length,18)
    await field.press('Enter')
    await press('Send once')
    const estimate=page.getByLabel('Local negotiation check').first()
    await estimate.waitFor()
    assert((await estimate.innerText()).includes('€290 of €300'))
    assert.equal(requests.length,23)
    assert(requests[21].includes('Test each change against the whole package'))
    assert(!requests.slice(18).some(r=>r.includes('Private trail map')||r.includes('"risks"')))
    await page.reload()
    await estimate.waitFor()
    await press('Project actions')
    await learning.click()
    await page.getByText(/1 plan checked · 1 with no requests to spare/).waitFor()
    await press('Compare options')
    await field.fill((await field.inputValue()).replace('a workshop','another workshop'))
    await field.press('Enter')
    await press('Send once')
    await page.getByLabel('Local negotiation check').nth(1).waitFor()
    await press('Project actions')
    if(!await page.locator('.negotiation[open]').count())await learning.click()
    await page.getByText(/2 plans checked · 2 with no requests to spare/).waitFor()
    await press('Save requests for agreement')
    await page.locator('.negotiation summary',{hasText:'Saving requests'}).waitFor()
    await press('Restore previous method')
    await page.locator('.negotiation summary',{hasText:'Package check'}).waitFor()
    await press('Forget negotiation learning')
    await page.locator('.negotiation summary',{hasText:'Learning off'}).waitFor()
    await press('Close actions')
    await estimate.waitFor()
    assert.equal(requests.length,28)

    if(!process.env.PLANETARY_TEST_MODELS){
      await press('New project')
      for(const [item,person] of [['poster','Uma'],['bell','Rita'],['lamp','Beto']]){
        await field.fill('I earmarked the '+item+' for '+person+'. Help me plan the handover.')
        await field.press('Enter')
        if(person==='Uma')await checkPlan.click()
        await page.getByText('Check collection time with '+person+'.',{exact:true}).first().waitFor()
        if(person==='Uma'){
          await press('Project actions')
          await press('Follow-ups')
          await page.getByText('Find shortcuts in my messages',{exact:true}).click()
          await press('Look for shortcuts here')
          await page.getByText(/Three different examples need to agree/).waitFor()
          await press('Close actions')
        }
        if(person==='Rita')assert.equal(await page.getByText(/New shortcut/).count(),0)
      }
      assert.equal(requests.length,34)
      await page.getByText(/New shortcut/).waitFor({timeout:8000})
      assert.equal(await page.locator('dialog[open]').count(),0)
      await press('Project actions')
      await press('Review shortcut')
      await page.getByText('How I checked it',{exact:true}).click()
      await page.getByText(/Check · “I earmarked the lamp for Beto/).waitFor()
      await press('Use shortcut')
      await page.getByText('Your shortcut',{exact:true}).waitFor()
      await press('Close actions')
      await page.reload()
      await field.fill('I earmarked the calendar for Lua.')
      await page.getByText(/Private preview only/).waitFor()
      await press('Use ChatGPT instead')
      await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
      assert.equal(requests.length,34)
      await field.fill('I earmarked the manuscript for Nia.')
      await page.getByRole('button',{name:'Review follow-ups on this Mac'}).waitFor()
      await field.press('Enter')
      await page.getByText('My turn · Nia · manuscript',{exact:false}).waitFor()
      await page.getByRole('button',{name:'Remove shortcut'}).waitFor()
      await press('Review suggestion')
      await page.getByLabel('Who owes the next step').selectOption('them')
      await page.getByText(/Saving this correction will remove/).waitFor()
      await press('Save follow-up')
      await page.getByText(/I removed a shortcut/).waitFor()
      await press('Close actions')
      await field.fill('I earmarked the tickets for Larissa.')
      await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
      assert.equal(requests.length,34)
      for(const [person,item] of [['Jan','desk'],['Eva','reel'],['Ted','radio']]){
        await field.fill(person+' took on the job of getting me the '+item+'. Help me check delivery.')
        await field.press('Enter')
        await page.getByText('Confirm the timing with '+person+'.',{exact:true}).first().waitFor()
      }
      await page.getByText(/New shortcut/).waitFor({timeout:8000})
      await press('Project actions')
      await press('Review shortcut')
      await page.getByText(/In a test of seven messages/).waitFor()
      await press('Use shortcut')
      await page.getByText('Your shortcut',{exact:true}).waitFor()
      await press('Close actions')
      await field.fill('Olga took on the job of getting me the safety vest.')
      await page.getByText(/Tested shortcut · Private/).waitFor()
      await field.press('Enter')
      await page.getByText(/Their turn · Olga · safety vest/).waitFor()
      await press('Close actions')
      await field.fill('Olga took on the job of getting me the safety vest if available.')
      await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
      assert.equal(requests.length,40)
      await field.fill('Check my figures, please.\nboxes,quantity\n2,4\n3,5')
      await field.press('Enter')
      await page.getByText('The total is 23 units. Check the larger batch first.',{exact:true}).first().waitFor({timeout:8000})
      await page.getByText(/New tool/).first().waitFor({timeout:8000})
      await press('Project actions')
      await press('Use this tool')
      await page.getByText('Your analysis tool',{exact:true}).waitFor()
      await press('Close actions')
      await field.fill('boxes,quantity\n2,6\n5,10\n1,0')
      await page.getByRole('button',{name:'Run table on this Mac'}).waitFor()
      await field.press('Enter')
      await page.locator('.sheet-values').getByText('62',{exact:true}).waitFor()
      await page.getByText(/This tool was created with 2 rows/).waitFor()
      await page.getByText('Share a blank copy',{exact:true}).click()
      const download=page.waitForEvent('download')
      await press('Download offline tool')
      assert.equal((await download).suggestedFilename(),'planetary-tool.html')
      const signedDownload=page.waitForEvent('download')
      await press('Download signed table')
      const signed=await signedDownload
      assert.equal(signed.suggestedFilename(),'planetary-table.json')
      const pin=await page.locator('.sheet-entry code').filter({hasText:/^[a-zA-Z0-9_-]{43}$/}).innerText()
      const buffer=readFileSync(await signed.path())
      assert(!buffer.includes('boxes')&&!buffer.includes('PRIVATE KEY'))
      await page.getByText('Manage tool',{exact:true}).click()
      await press('Disable tool')
      await page.getByText('Tools for your numbers',{exact:true}).waitFor()
      await page.getByText('Tools for your numbers',{exact:true}).click()
      await page.getByText('Check a signed tool',{exact:true}).click()
      await page.getByLabel('Signed table',{exact:true}).setInputFiles({name:'table.json',mimeType:'application/json',buffer})
      await page.getByLabel('Sender’s signing code').fill(pin)
      await page.getByLabel('Your own test CSV').fill('units,price\n2,3\n5,7')
      await page.getByLabel('Expected results').fill('6,35\n41')
      await press('Check before adding')
      await page.getByText(/Signing code matched/).waitFor()
      await press('Use this tool')
      await page.getByText('Your analysis tool',{exact:true}).waitFor()
      await page.getByText('Block this formula',{exact:true}).click()
      await press('Block for seven days')
      await page.getByText('Tools for your numbers',{exact:true}).waitFor()
      await press('Close actions')
      assert.equal(requests.length,43)
      await field.fill('Make a counting tool.')
      await field.press('Enter')
      await page.getByText('Review the counter in Actions.',{exact:true}).first().waitFor({timeout:8000})
      await press('Project actions')
      await press('Keep this tool')
      const tool=page.getByRole('region',{name:'Saved tool'})
      for(const value of [3,6]){
        await tool.getByLabel('step').fill('3')
        await press('Run and save locally')
        await tool.getByText(String(value),{exact:true}).waitFor()
      }
      await tool.getByText('Saved data and code').click()
      await press('Delete all versions and data')
      await tool.waitFor({state:'hidden'})
      await press('Close actions')
      assert.equal(requests.length,46)
      await field.fill('Build a Python tool for batch means.')
      await field.press('Enter')
      await page.getByText('Review the batch means tool in Actions.',{exact:true}).first().waitFor({timeout:8000})
      await press('Project actions')
      await page.getByText(/New tool · Preview · Python/).waitFor()
      await press('Keep this tool')
      const pick=tool.getByLabel('Load file for batch')
      await pick.setInputFiles({name:'large.csv',mimeType:'text/csv',buffer:Buffer.alloc(8200)})
      await tool.getByRole('alert').waitFor()
      await pick.setInputFiles({name:'batch.csv',mimeType:'text/csv',buffer:Buffer.from('871,873,875')})
      await tool.getByRole('alert').waitFor({state:'hidden'})
      await press('Run and save locally')
      await tool.getByText('873.0',{exact:true}).waitFor()
      await press('Close actions')
      assert.equal(requests.length,49)
      await press('New project')
      for(const [journals,capacity,n] of [[37,8,5],[71,12,6],[91,15,7]]){
        await field.fill('Pack journals for dispatch. '+journals+' journals, '+capacity+' per box. How many boxes?')
        await field.press('Enter')
        await page.getByText(n+' boxes',{exact:true}).first().waitFor({timeout:8000})
      }
      const calls=requests.length
      await press('Tools & apps')
      const box=page.locator('.instrument').filter({hasText:'Box calculator'})
      const batch=page.locator('.instrument').filter({hasText:'Batch mean'})
      await box.getByText(/From repeated work/).waitFor()
      await batch.waitFor()
      if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'library.png')})
      await page.setViewportSize({width:375,height:740})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert(await box.locator('strong').evaluate(el=>el.clientWidth>=140&&el.clientHeight<60))
      if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'library-mobile.png')})
      await page.setViewportSize({width:1100,height:740})
      await page.getByLabel('Find a tool or project').fill('journals')
      await batch.waitFor({state:'hidden'})
      await box.click()
      await press('Keep this tool')
      await press('Use for matching requests on this Mac')
      await page.getByText('Stop using in chat',{exact:true}).waitFor()
      await tool.getByLabel('journals').fill('97')
      await tool.getByLabel('capacity').fill('12')
      await press('Run and save locally')
      await tool.getByText('9 boxes',{exact:true}).waitFor()
      await press('Close tool')
      await page.getByLabel('Find a tool or project').fill('')
      await batch.click()
      await tool.getByText('873.0',{exact:true}).waitFor()
      await tool.getByText('Saved data and code').click()
      await press('Delete all versions and data')
      await tool.waitFor({state:'hidden'})
      await press('Close tool')
      await batch.waitFor({state:'hidden'})
      assert.equal(requests.length,calls)
      assert(!requests.some(r=>r.includes('871,873,875')))
      await press('New project')
      await field.fill('')
    }
    await choice.click()
    await press('Custom')
    const model=(name:string)=>page.getByRole('combobox',{name,exact:true})
    await model('Judge').selectOption('qwen')
    await model('Doer').selectOption({label:'ChatGPT · Synthetic'})
    await model('Reviewer').selectOption({label:'ChatGPT · Synthetic'})
    for(const role of ['Talker','Judge','Doer','Reviewer'])assert.equal(await model(role).locator('option').count(),3)
    // The same reviewed role checks are usable in Custom.
    assert(await page.getByRole('button',{name:'Use Custom'}).isEnabled())
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'custom.png')})
    await press('Use Custom')
    await selected('Custom')
    await page.reload()
    await selected('Custom')
    await choice.click()
    await press('Custom')
    assert.equal(await model('Judge').inputValue(),'qwen')
    assert.equal(await model('Doer').inputValue(),await model('Reviewer').inputValue())
    await model('Judge').selectOption('gemma')
    await press('Cancel')
    await choice.click()
    await press('Local AI')
    await selected('Local AI')
    await choice.click()
    await press('Custom')
    assert.equal(await model('Judge').inputValue(),'qwen')
    if(process.env.PLANETARY_TEST_MODELS){
      await model('Judge').selectOption('gemma')
      await press('Use Custom')
      await selected('Custom')
      await press('New project')
      const agenda='Create a short agenda for a 30 minute team workshop. Reserve 10 minutes for introductions and split the remaining time equally between planning and questions.'
      await field.fill(agenda)
      await field.press('Enter')
      for(const [role,count] of [['Doer',28],['Reviewer',29]] as const){
        const approval=page.locator('.node-thread .eight-review').filter({hasText:role})
        await approval.waitFor({timeout:80000})
        assert.equal(requests.length,count)
        const text=await approval.locator('pre').innerText()
        assert(text.includes(agenda)&&!text.includes('museum'))
        await approval.getByLabel(/This is my own/).check()
        await approval.getByLabel(/I use a personal plan/).check()
        await press('Approve once')
      }
      await page.locator('[data-agent=complete]').waitFor({timeout:10000})
      assert((await page.locator('.node-thread').innerText()).includes('10 for planning'))
    }else await press('Close')
    await press('Assistance & privacy')
    await press('Unlink this workspace')
    await page.getByText('No account connected.').waitFor()
    assert(!linked)
    assert.equal(requests.length,process.env.PLANETARY_TEST_MODELS?30:56)
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})

test('Custom without local weights · four different models, four separate releases and no implicit contact',{timeout:45000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-custom-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const models=['Alpha','Beta','Gamma','Delta']
  const roles=['Talker','Judge','Doer','Reviewer']
  const checks=[
    '{"answer":"wording","evidence":["B"]}','{"answer":"compare","evidence":["B"]}',
    '{"answer":"10:20","evidence":["A","B","C"]}','{"answer":"contradicted","evidence":["A","C"]}'
  ]
  const outputs=[
    '{"mode":"delegate","reply":"I will prepare a schedule."}','{"route":"local","question":""}',
    '{"proposal":"Start on Friday.","evidence":"Proposed schedule","question":"none"}',
    '{"decision":"accept","feedback":"none"}'
  ]
  const requests:{text:string,model:string}[]=[]
  const app=await firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'x64',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'},
    chat:{status:()=>({state:'authorized',profile:'fixture',models,displayNames:Object.fromEntries(models.map(m=>[m,m]))}),
      async start(){throw Error()},async discover(){return models},
      async generate({text,model,includedOnly}){
        assert.equal(includedOnly,true)
        const index=models.indexOf(model)
        const reply=(requests.length<4?checks:outputs)[index]
        requests.push({text,model})
        return {text:reply,input:16,output:12}
      },async disconnect(){throw Error()},close(){}}
  },true)
  try{
    const page=await browser.newPage({viewport:{width:980,height:850}})
    page.setDefaultTimeout(5000)
    await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(app.url).origin?r.continue():r.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    await page.goto(app.url)
    await button('Choose AI').click()
    assert(await button('Local AI').isDisabled())
    await button('Custom').click()
    for(const [i,role] of roles.entries()){
      await page.getByRole('combobox',{name:role,exact:true}).selectOption({label:'ChatGPT · '+models[i]})
    }
    for(const [i,role] of roles.entries()){
      assert(await button('Use Custom').isDisabled())
      await button('Review a fictional check for '+role).click()
      await page.getByText('Fictional test for '+role+' · ChatGPT · '+models[i]).waitFor()
      assert.equal(requests.length,i)
      await page.getByLabel(/I use a personal plan/).check()
      await button('Approve once').click()
      await page.getByText(/Passed one fictional example/).waitFor()
    }
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'four-roles.png')})
    await button('Use Custom').click()
    const selected=page.getByRole('button',{name:'Custom',pressed:true,exact:true})
    for(const reload of [false,true]){
      if(reload)await page.reload()
      await button('Choose AI').filter({hasText:'Custom'}).click()
      await selected.waitFor()
      await button('Choose AI').press('Escape')
    }
    const message='Propose a schedule for a short rehearsal.'
    const field=page.locator('.compose textarea')
    async function ask(text:string){
      await field.fill(text)
      await field.press('Enter')
    }
    async function release(index:number){
      const review=page.locator('.node-thread .eight-review')
      await review.getByRole('heading',{name:roles[index]+' · ChatGPT · '+models[index]}).waitFor()
      const seen=await review.locator('pre').innerText()
      const count=requests.length
      assert(await button('Approve once').isDisabled())
      await review.getByLabel(/This is my own/).check()
      assert(await button('Approve once').isDisabled())
      await review.getByLabel(/I use a personal plan/).check()
      assert.equal(requests.length,count)
      await button('Approve once').click()
      await review.getByRole('heading',{name:roles[index]+' · ChatGPT · '+models[index]}).waitFor({state:'hidden'})
      assert.deepEqual(requests[count],{text:seen,model:models[index]})
    }
    await ask(message)
    for(const i of roles.keys())await release(i)
    await page.locator('[data-agent=complete]').waitFor()
    assert.equal(requests.length,8)
    assert(requests.slice(4).every(r=>r.text.includes(message)))
    assert(!requests[5].text.includes('I will prepare'))
    assert(requests[7].text.includes('Start on Friday.'))
    await page.getByText('Start on Friday.',{exact:true}).waitFor()
    outputs[1]='{"route":"peer","question":"Is a room available?"}'
    await ask('Check availability with the venue')
    await release(0)
    await release(1)
    await button('Review collaboration').waitFor()
    assert.equal(requests.length,10)
    assert(requests.slice(8).every(r=>!r.text.includes(message)&&!r.text.includes('Friday')))
    await ask('Ask about other dates')
    await button('Discard request').click()
    await page.locator('.node-thread').waitFor({state:'detached'})
    assert.equal(requests.length,10)
    outputs[1]='{"route":"peer","question":"Free on Monday?","approved":true}'
    await ask('Consider another room')
    await release(0)
    await release(1)
    await page.locator('[data-agent=failed]').waitFor()
    assert.equal(await button('Review collaboration').count(),0)
    assert.equal(requests.length,12)
    await ask('Check permission changes')
    await release(0)
    await page.getByText('Judge · ChatGPT · Beta',{exact:true}).waitFor()
    await button('Assistance & privacy').click()
    await button('Continue without AI').click()
    await page.getByText('AI is off.',{exact:false}).first().waitFor()
    await page.reload()
    await page.getByText('AI is off.',{exact:false}).first().waitFor()
    assert.equal(await page.locator('.node-thread').count(),0)
    assert.equal(requests.length,13)
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})

test('Mac · one conversation from public research to a durable, editable plan',{timeout:35000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-work-ui-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const calls:string[]=[],queries:string[]=[]
  const launch=()=>firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]},
    macConnection:()=>({status:()=>({state:'authorized',profile:'fixture',models:['sample'],displayNames:{sample:'Synthetic'}}),
      async start(){throw Error()},async discover(){return ['sample']},async disconnect(){throw Error()},forget(){throw Error()},close(){},
      async generate(input){
        assert(input.includedOnly)
        const prompt=input.text
        calls.push(prompt)
        if(prompt===probe('planning'))return {text:'{"answer":"10:20","evidence":["A","B","C"]}',input:2,output:2}
        if(prompt===probe('understanding'))return {text:'{"answer":"wording","evidence":["B"]}',input:2,output:2}
        if(prompt===probe('classification'))return {text:'{"answer":"compare","evidence":["B"]}',input:2,output:2}
        if(prompt===roleProbe('verification'))return {text:'{"answer":"contradicted","evidence":["A","C"]}',input:2,output:2}
        const data=JSON.parse(prompt.split('\n').at(-1)!)
        const doing=data.objective?.startsWith('Prepare the deliverable')
        const planning=data.objective?.startsWith('Turn this')
        const response=prompt.includes('mode (chat or delegate)')?{mode:'delegate',reply:''}:
          prompt.includes('route (local')?{route:'local',question:''}:
          prompt.includes('Return only JSON with decision')?{decision:'accept',feedback:'none'}:
          {action:doing||planning||data.research?'answer':'research',next:'none',evidence:'Project brief',question:'none',
            proposal:doing?'# Four starter issues\n\n## Beacon\n### 1. Quickstart\nIssue draft — reproduce from a clean checkout.\n**Acceptance criteria:**\n- [ ] Verify on a fresh machine.\n- [x] Include an example.\n\n```md\n**literal**\n### 99. Inert\n```\n<img src=x> [example](https://example.invalid)\n\n### 2. Troubleshooting\nCheck errors.\n\n## Relay\n### 3. Messaging\nReview the documentation.\n### 4. Ranking\nCompare offers.':planning?'1. Review the quickstart tomorrow (15 minutes)\n   - Check the steps\n2. Draft the contributor issue\n3. Prepare the launch post':
              data.research?'Try the '+data.research.sources[0].summary+' and draft a first issue.':'GitHub: public starter'}
        return {text:JSON.stringify(response),input:2,output:2}
      }})
  },true,{lookup:async(catalog,term)=>{
    queries.push(catalog+' '+term)
    return [{title:term,url:'https://github.com/'+term,summary:'fictional beacon tutorial'}]
  }})
  let app=await launch()
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const copies:string[]=[]
    await page.exposeFunction('captureText',(text:string)=>{copies.push(text)})
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:Reflect.get(window,'captureText')}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const field=page.locator('.compose textarea')
    async function ask(text:string){await field.fill(text);await field.press('Enter')}
    await page.goto(app.url)
    await press('Choose AI')
    await press('ChatGPT')
    await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    await press('Check and use ChatGPT')
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    const objective='Help promote github.com/example/beacon and github.com/example/relay among developers. Do not publish or contact anyone.'
    await ask(objective)
    await page.getByRole('region',{name:'Public search'}).waitFor()
    assert.deepEqual(queries,[])
    assert.equal(await page.locator('dialog[open]').count(),0)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'research.png')})
    await press('Search and continue')
    await page.getByText('Try the fictional beacon tutorial and draft a first issue.',{exact:true}).waitFor()
    assert.deepEqual(queries,['GitHub example/beacon','GitHub example/relay'])
    assert(calls.at(-1)?.includes('fictional beacon tutorial'))
    await ask('Turn this into three concrete tasks in my project plan. Put a 15-minute first step for tomorrow first. No publishing or outreach.')
    await page.getByText('Saved to plan · 3 tasks').waitFor()
    const steps=page.getByRole('region',{name:'Project steps'})
    await steps.waitFor()
    assert.equal(await steps.getByRole('checkbox').count(),3)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'saved.png')})
    const total=calls.length
    await ask('Mark task 1 done')
    await page.getByText('Task completed',{exact:true}).waitFor()
    assert(await steps.getByRole('checkbox').first().isChecked())
    await ask('Rename task 2 to Write a reproducible issue')
    await page.getByText('Task renamed',{exact:true}).waitFor()
    assert.equal(await page.locator('dialog[open]').count(),0)
    await press('Plan')
    const plan=page.getByRole('dialog',{name:'Project plan'})
    assert(!await plan.getByText(/Draft the contributor issue/).isVisible())
    await plan.getByText('Original reply').click()
    await plan.getByText(/Draft the contributor issue/).waitFor()
    await press('Close')
    await ask('Work on step 2')
    assert((await field.inputValue()).endsWith('Write a reproducible issue'))
    await field.fill('')
    await app.close()
    app=await launch()
    await page.goto(app.url)
    await steps.getByText('Write a reproducible issue').waitFor()
    assert(await steps.getByRole('checkbox').first().isChecked())
    await page.getByRole('button',{name:/^Today/}).click()
    const feed=page.getByRole('region',{name:'Your next steps'})
    await feed.getByText('Prepare the launch post').waitFor()
    assert.equal(await feed.getByRole('button').count(),2)
    await feed.getByRole('button',{name:/Prepare the launch post/}).click()
    await press('Work on this')
    assert((await field.inputValue()).endsWith('Prepare the launch post'))
    await field.fill('')
    await steps.waitFor()
    await ask('What’s left?')
    await plan.waitFor()
    await press('Close')
    await ask('Work on the next step')
    assert((await field.inputValue()).endsWith('Write a reproducible issue'))
    await field.fill('Keep this draft')
    assert.equal(await steps.getByText('Work on next step').count(),0)
    await field.fill('')
    await press('Work on next step')
    assert((await field.inputValue()).endsWith('Write a reproducible issue'))
    assert.equal(calls.length,total)
    await field.press('Enter')
    await page.getByText('Issue draft — reproduce from a clean checkout.',{exact:true}).waitFor()
    assert(calls.at(-1)?.includes('Write a reproducible issue'))
    assert(!await steps.getByRole('checkbox').nth(1).isChecked())
    const rendered=page.locator('.reply-body').last()
    await rendered.getByRole('heading',{name:'1. Quickstart'}).waitFor()
    assert.equal(await rendered.locator('strong').innerText(),'Acceptance criteria:')
    assert.equal(await rendered.locator('li.criterion').count(),2)
    assert.equal(await rendered.locator('a,img,input,button:not(.copy-section)').count(),0)
    assert.equal(await rendered.getByRole('button').count(),4)
    assert.equal(await rendered.locator('pre').innerText(),'**literal**\n### 99. Inert')
    const afterDraft=calls.length
    await press('Copy section: 2. Troubleshooting')
    await rendered.getByText('Copied').waitFor()
    assert.deepEqual(copies,['### 2. Troubleshooting\nCheck errors.'])
    await press('Copy section: 1. Quickstart')
    await rendered.getByText('Copied').waitFor()
    assert.match(copies[1],/^### 1\. Quickstart\n[\s\S]*### 99\. Inert[\s\S]*\(https:\/\/example\.invalid\)$/)
    await steps.getByRole('button',{name:'View draft'}).click()
    await page.locator('[id^="project-reply-"]:focus').waitFor()
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'continued.png')})
    await page.reload()
    await rendered.getByRole('heading',{name:'Four starter issues'}).waitFor()
    await press('Plan')
    const drafts=page.getByRole('region',{name:'Drafts',exact:true})
    await drafts.getByRole('button',{name:/Four starter issues/}).waitFor()
    assert.equal(await drafts.getByRole('button').count(),5)
    assert.equal(await drafts.getByText(/Inert/).count(),0)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'drafts.png')})
    await plan.getByRole('button',{name:'View draft'}).click()
    await page.locator('[id^="project-reply-"]:focus').waitFor()
    await page.getByRole('button',{name:/^Today/}).click()
    await feed.getByRole('button',{name:/Write a reproducible issue/}).click()
    await page.locator('[id^="project-reply-"]:focus').getByRole('heading',{name:'Four starter issues'}).waitFor()
    assert.equal(await field.inputValue(),'')
    assert.equal(calls.length,afterDraft)
    assert.equal(await steps.getByRole('button',{name:'View draft'}).count(),1)
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'resume.png')})
    await press('New project')
    await ask(objective)
    await page.getByRole('region',{name:'Public search'}).waitFor()
    await page.locator('#rail').getByRole('button',{name:'#1 · '+objective}).waitFor()
    await page.locator('#rail').getByRole('button',{name:'#2 · '+objective}).waitFor()
    await press('Stop')
    await page.getByRole('region',{name:'Public search'}).waitFor({state:'hidden'})
    assert.equal(await page.getByRole('button',{name:'View draft'}).count(),0)
    await ask('Show my drafts')
    await page.getByText('No reviewed drafts in this conversation yet.').waitFor()
    assert.equal(await drafts.count(),0)
    await press('Close')
    await page.locator('#rail').getByRole('button',{name:/^Search/}).click()
    const search=page.getByRole('dialog',{name:'Search projects'})
    await search.getByRole('searchbox').fill('#1')
    assert.equal(await search.getByRole('button',{name:'#2 · '+objective}).count(),0)
    await search.getByRole('button',{name:'#1 · '+objective}).click()
    await steps.getByRole('button',{name:'View draft'}).waitFor()
    await ask('Rename task 2 to Review the example')
    await steps.getByText('Review the example').waitFor()
    assert.equal(await steps.getByRole('button',{name:'View draft'}).count(),0)
    await rendered.getByRole('heading',{name:'Four starter issues'}).waitFor()
    const beforeJump=calls.length
    await ask('Show me my drafts')
    await drafts.getByRole('button',{name:'3. Messaging'}).click()
    assert.equal(await rendered.locator('[data-section]:focus').innerText(),'3. Messaging')
    assert.equal(await field.inputValue(),'')
    await press('Plan')
    await drafts.getByRole('button',{name:/Four starter issues/}).click()
    await page.locator('[id^="project-reply-"]:focus').getByRole('heading',{name:'Four starter issues'}).waitFor()
    assert.equal(calls.length,beforeJump)
    assert.deepEqual(queries,['GitHub example/beacon','GitHub example/relay'])
    await press('Plan')
    page.once('dialog',d=>d.accept())
    await press('Clear conversation')
    await drafts.waitFor({state:'detached'})
    await press('Close')
    await page.reload()
    await steps.getByText('Review the example').waitFor()
    await ask('List my drafts')
    await page.getByText('No reviewed drafts in this conversation yet.').waitFor()
    assert.equal(calls.length,beforeJump)
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
