import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import type { Services } from '../src/objective/workspace.ts'

test('Personal workspace · project updates, approved question, switch, test email and export on mobile',{timeout:165000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-mobile-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_OBJECTIVE_LIVE==='1'
  const services:Services=live?{}:{reason:async req=>{
    assert(req.context.some(t=>t.includes('Arc Hall')))
    return {draft:{mode:'proceed',criterion:req.criterion,strategy:'Arc Hall is listed.',tasks:['Check date.'],gap:'',question:''},
      input:40,output:12,calls:1,ms:23}
  }}
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true,services)
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(10000)
    const external:string[]=[]
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      external.push('blocked')
      return r.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=async(name:string)=>page.locator('summary').getByText(name,{exact:true}).or(page.locator('summary').filter({hasText:name})).first().click()
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
      await button(name).click()
      const response=await result
      assert.equal(response.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return response.json()
    }
    await page.goto(app.url)
    await field('What would you like to accomplish?').fill('Prepare a public pilot venue card for a commercial partner.')
    await field('How will you know it worked?').fill('Name the venue.')
    await submit('Start objective')
    await open('Tell me what changed')
    await field('What changed?').fill('The only pilot venue is Arc Hall.')
    await field('Topic').fill('Venue')
    await page.locator('select[name=category]').selectOption('fact')
    await submit('Save update')
    await open('Ask about this project')
    await field('Your question').fill('What is the exact venue name?')
    const result=await submit('Ask on this device')
    assert.match(result.view.current.answer.text,/Arc Hall/i)
    assert.equal(result.view.spent.calls,1)
    await app.close()
    app=await firstOwner(undefined,true,services)
    await page.goto(app.url)
    await button('Forget reply').waitFor()
    await open('How I get help')
    await page.locator('select[name=draft]').selectOption('rules')
    const saved=await submit('Save processing choices')
    assert(!saved.view.current.canAsk&&saved.view.current.answer)
    await submit('Forget reply')
    await open('Ask a guest by test email')
    await field('Question for Mira').fill('Could you review our public pilot?')
    const reply=await submit('Send this test email')
    assert.match(reply.letter.text,/20 minutes/)
    assert(!JSON.stringify(reply.view).includes('20 minutes'))
    await button('Dismiss reply').click()
    await open('Take my information with me')
    const received=page.waitForEvent('download')
    await button('Download private summary').click()
    const copy=readFileSync(await (await received).path(),'utf8')
    assert.match(copy,/Arc Hall/)
    assert(!/20 minutes|What is the exact venue|Mira|secret|Bearer/.test(copy))
    assert.equal(JSON.parse(copy).resources.draft,'rules')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    assert.equal(external.length,0)
    if(live)console.log('Live mobile question',result.view.spent)
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
