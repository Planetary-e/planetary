import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'

test('Return to earlier work, verify a role privately and reconsider after a correction',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-six-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true,{reason:async req=>{
    assert(!JSON.stringify(req).includes('delivery outcome'))
    return {calls:1,input:30,output:12,ms:25,draft:{mode:'proceed',criterion:req.criterion,
      strategy:'Inspect the public fault trace.',tasks:['Check the trial.'],gap:'',question:''}}
  }})
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(7500)
    const external:string[]=[]
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      external.push('blocked')
      return r.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    const submit=async(name:string)=>{
      const response=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await button(name).click()
      const result=await response
      assert.equal(result.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await result.json()).view
    }
    const start=async(goal:string)=>{
      await page.getByLabel('What would you like to accomplish?').fill(goal)
      await page.getByLabel('How will you know it worked?').fill('Secure an independent replication partner.')
      return submit('Start objective')
    }
    await page.goto(app.url)
    const first=await start('Find partners for an open network benchmark.')
    assert.equal(first.current.contacts[0].name,'Alva')
    await open('Ask about this project')
    await page.getByLabel('Your question',{exact:true}).fill('What evidence do we have?')
    await submit('Ask on this device')
    await page.getByLabel(/Include my previous question/).check()
    await page.getByLabel('Your question',{exact:true}).fill('What is still missing?')
    const follow=await submit('Ask on this device')
    assert.equal(follow.current.answer.earlier.length,1)
    await open('Earlier in this conversation')
    await page.getByLabel('Ask Ivo for permission to remember delivery').check()
    const consent=await submit('Simulate asking Ivo')
    assert.equal(consent.roleNotes.length,0)
    await open('Record work I observed from Ivo')
    await submit('I verified delivery')
    await app.close()
    app=await firstOwner(undefined,true)
    await page.goto(app.url)
    await button('New objective').click()
    const second=await start('Form a European research consortium with a new pilot.')
    assert.equal(second.current.contacts[0].name,'Ivo')
    assert.equal(second.current.replies.length,0)
    await page.getByText(/You saw work delivered/).waitFor()
    await open('Private memory')
    const revised=await submit('Correct to fell short')
    assert.equal(revised.current.contacts[0].name,'Alva')
    const clean=await submit('Forget outcome')
    assert.equal(clean.roleNotes.length,0)
    assert.equal(clean.spent.calls,2)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    assert.deepEqual(external,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
