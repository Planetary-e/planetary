import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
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

test('personal composer uses the existing Mac plan only for reviewed messages', {timeout:process.env.PLANETARY_TEST_MODELS?160000:30000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-plan-ui-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const requests:string[]=[]
  let linked=false
  const app=await firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma','qwen']},
    macConnection:()=>{
      linked=true
      return {status:()=>({state:'authorized',profile:'fixture',models:['sample'],displayNames:{sample:'Synthetic'}}),
        async start(){throw Error()},async discover(){return ['sample']},
        async generate(input){
          assert.equal(input.includedOnly,true)
          requests.push(input.text)
          const text=requests.length===1?'{"answer":"10:20","evidence":["A","B","C"]}':
            requests.length===2?'Check opening times.':
            requests.length===3?'{"answer":"contradicted","evidence":["A","C"]}':
            input.text.includes('Return only JSON with decision')?'{"decision":"accept","feedback":"none"}':
            '{"proposal":"Use 10 minutes for introductions, 10 for planning and 10 for questions.","evidence":"The proposed split totals 30 minutes.","question":"none"}'
          return {text,input:20,output:12}
        },async disconnect(){throw Error()},forget(){throw Error()},close(){linked=false}}
    }
  },true)
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(4000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(app.url)
    const selected=(name:string)=>page.getByRole('button',{name,pressed:true,exact:true}).waitFor()
    await selected('Local AI')
    assert.deepEqual(await page.getByRole('group',{name:'Use for replies'}).getByRole('button').allTextContents(),['Local AI','ChatGPT','Custom'])
    await press('ChatGPT')
    assert(!linked)
    await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    assert.equal(requests.length,0)
    await press('Approve once')
    await page.getByText('ChatGPT subscription is ready.').waitFor()
    await press('Close')
    await selected('ChatGPT')
    await page.reload()
    await selected('ChatGPT')
    const field=page.locator('.compose textarea')
    const goal='Plan a morning visit to a museum'
    await field.fill(goal)
    await press('Local AI')
    await selected('Local AI')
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
    await field.press('Enter')
    await page.locator('dialog pre').filter({hasText:'Plan a morning'}).waitFor()
    assert.equal(requests.length,1)
    await page.getByLabel(/I use a personal plan/).check()
    await page.getByLabel(/This is my own/).check()
    await press('Approve once')
    await page.getByText('Check opening times.',{exact:true}).first().waitFor()
    await field.fill('Suggest a time to leave')
    await field.press('Enter')
    const review=page.locator('dialog pre').filter({hasText:'Suggest a time'})
    await review.waitFor()
    assert(!(await review.innerText()).includes('museum'))
    await press('Close')
    await press('Custom')
    const model=(name:string)=>page.getByRole('combobox',{name,exact:true})
    await model('Judge').selectOption('qwen')
    await model('Doer').selectOption({label:'ChatGPT · Synthetic'})
    await model('Reviewer').selectOption({label:'ChatGPT · Synthetic'})
    assert.equal(await model('Talker').locator('option').count(),2)
    assert(await page.getByRole('button',{name:'Use Custom'}).isDisabled())
    await press('Review a fictional check for Reviewer')
    await page.getByLabel(/I use a personal plan/).check()
    assert.equal(requests.length,2)
    await press('Approve once')
    await page.getByText(/Passed one fictional example/).waitFor()
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'custom.png')})
    await press('Use Custom')
    await selected('Custom')
    await page.reload()
    await selected('Custom')
    await press('Custom')
    assert.equal(await model('Judge').inputValue(),'qwen')
    assert.equal(await model('Doer').inputValue(),await model('Reviewer').inputValue())
    await model('Judge').selectOption('gemma')
    await press('Cancel')
    await press('Local AI')
    await selected('Local AI')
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
      for(const [role,count] of [['Doer',3],['Reviewer',4]] as const){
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
    assert.equal(requests.length,process.env.PLANETARY_TEST_MODELS?5:3)
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
