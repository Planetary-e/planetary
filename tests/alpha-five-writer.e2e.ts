import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import type { Services } from '../src/objective/workspace.ts'

test('Mobile statement · check a proposed attribution, correct it, review scope and save without a provider',{timeout:150000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-attribution-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_WRITER_LIVE==='1'
  const quote='Ada refused the poster credit.'
  const input={speaker:'Dani',text:quote+' Another file concerned the flyer.'}
  const services:Services=live?{}:{proposeClaim:async excerpt=>{
    assert.deepEqual(excerpt,input)
    return {claim:{subject:'Ada',object:'credit',status:'asserted',quote},input:92,output:22,ms:32}
  }}
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true,services)
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(9000)
    const external:string[]=[]
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      external.push('blocked')
      return r.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
      await button(name).click()
      const response=await result
      assert.equal(response.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await response.json()).view
    }
    await page.goto(app.url)
    await field('What would you like to accomplish?').fill('Review the festival poster credit.')
    await field('How will you know it worked?').fill('Check who agreed.')
    await submit('Start objective')
    await open('Remember a statement')
    await field('Who said this?').fill(input.speaker)
    await field('Original words').fill(input.text)
    await field('Source label').fill('Studio log')
    const result=await submit('Suggest a record')
    assert(result.proposal&&result.spent.calls===1&&!result.notes.some((n:{claim:unknown})=>n.claim))
    if(live)console.log('Offline proposal',!!result.proposal.claim,result.spent)
    else assert.equal(await field('Which item or action?').inputValue(),'credit')
    assert(!result.proposal.claim||!('status' in result.proposal.claim))
    assert.equal(await page.getByRole('combobox',{name:'How was it stated?'}).inputValue(),'uncertain')
    assert(!await page.getByRole('checkbox',{name:/Use in this project/}).count())
    await field('Who or what is this about?').fill('Ada')
    await field('Which item or action?').fill('poster')
    await field('Supporting words').fill('Ada approved.')
    assert(await button('Save reviewed statement').isDisabled())
    await field('Supporting words').fill(quote)
    await page.getByRole('combobox',{name:'How was it stated?'}).selectOption('denied')
    const allow=page.getByRole('checkbox',{name:/Use in this project/})
    assert(!await allow.isChecked())
    await allow.check()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    const saved=await submit('Save reviewed statement')
    assert.equal(saved.notes[0].claim.object,'poster')
    assert.equal(saved.notes[0].claim.status,'denied')
    assert(!JSON.stringify(saved).includes('Another file concerned'))
    assert(saved.current.context.some((x:string)=>x.includes('Ada refused')))
    await app.close()
    app=await firstOwner(undefined,true,services)
    await page.goto(app.url)
    await open('How I get help')
    await page.locator('select[name=draft]').selectOption('rules')
    await submit('Save processing choices')
    await open('Remember a statement')
    assert(!await button('Suggest a record').count())
    await page.getByLabel('Record to replace').selectOption(saved.notes[0].id)
    await field('Who said this?').fill('Dani')
    await field('Original words').fill('Ada might reconsider the poster.')
    await field('Source label').fill('Later log')
    await button('Enter it myself').click()
    await field('Who or what is this about?').fill('Ada')
    await field('Which item or action?').fill('poster')
    await field('Supporting words').fill('Ada might reconsider the poster.')
    const revised=await submit('Confirm replacement')
    assert(!JSON.stringify(revised).includes('Ada refused'))
    assert.equal(revised.notes[0].claim.use,'inspect')
    assert(!JSON.stringify(revised.current).includes('might reconsider'))
    assert.equal(revised.spent.calls,1)
    assert.equal(external.length,0)
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
