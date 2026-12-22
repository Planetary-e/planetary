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
    await page.getByLabel('Define success').waitFor()
    await submit('Test a joint proposal for ten households.')
    const update='Friday access is still unconfirmed.'
    await submit(update)
    await page.getByText(update,{exact:true}).waitFor()
    await check('Project')
    await press('Plan')
    await page.locator('dialog #ob-target').waitFor()
    await check('Plan')
    await press('Close')
    await press('New project')
    await submit('Organize a workshop in Porto')
    assert(!(await page.locator('#thread').innerText()).includes(update))
    await page.getByRole('button',{name:/Today/}).click()
    await check('Today')
    await page.keyboard.press('Meta+k')
    await page.getByRole('searchbox').fill('solar')
    await page.getByRole('searchbox').press('Enter')
    await page.getByText(update,{exact:true}).waitFor()
    await press('Memory')
    await page.getByText('Private memory',{exact:true}).click()
    page.once('dialog',d=>d.accept())
    await press('Forget note · '+update)
    await page.getByText(update,{exact:true}).first().waitFor({state:'detached'})
    await press('Close')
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
    const purpose=page.getByLabel('Message purpose')
    const route=await purpose.locator('option[value^="ask-"]').first().getAttribute('value')
    await purpose.selectOption(route!)
    await submit('How do we size an array?')
    assert.equal(requests.length,1)
    await page.getByLabel(/I use a personal plan/).check()
    assert(await page.getByRole('button',{name:'Approve once'}).isDisabled())
    await page.getByLabel(/This is my own/).check()
    await press('Approve once')
    await press('Review suggestion')
    await press('Add to my tasks')
    assert.equal(requests.length,2)
    assert(requests[1].includes('How do we size an array?'))
    assert(!requests.join('').match(/Community solar|Porto|Friday access|ten households/))
    await page.reload()
    await page.locator('nav').getByText(goal,{exact:true}).click()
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
