import type { Page } from 'playwright'
import assert from 'node:assert/strict'

export const privateConditions=['Clearance is approved','Backup is ready']
export async function prepareWorkshop(page:Page){
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const submit=async(name:string)=>{
    const done=page.waitForResponse(r=>r.request().method()==='POST')
    await button(name).click()
    const result=await done
    assert(result.ok(),name)
    await page.locator('.fo fieldset[disabled]').first().waitFor({state:'detached'})
  }
  await page.getByText('Reuse recurring requirements').click()
  await submit('Learn from three private lists')
  const project=page.getByLabel('My projects')
  await project.selectOption('2')
  const sources=['Baltic visit','Partner briefing','Open clinic']
  for(const [i,name] of sources.entries()){
    const row=page.locator('.fo-row').filter({has:page.getByText(name,{exact:true})})
    await row.getByText('Review conditions').click()
    const text=privateConditions.join(' and ')+[' and Travel is included',' and Translation is ready',' and Venue is booked'][i]
    await row.getByLabel('Fictional update').fill(text)
    await submit('Save private checks')
    if(i<2)assert.equal(await button('Save reviewed requirements').count(),0)
  }
  await page.getByText('Recurring requirements ready').waitFor()
  await project.selectOption('0')
  await page.getByLabel('Check Library lab',{exact:true}).check()
  await page.getByLabel('Check Studio annex',{exact:true}).check()
  for(const name of ['Library lab','Studio annex'])for(const claim of privateConditions){
    const status=page.getByLabel(name+' · '+claim,{exact:true})
    assert.equal(await status.inputValue(),'unknown')
    if(name==='Library lab'||claim===privateConditions[0])await status.selectOption('yes')
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await submit('Save reviewed requirements')
  await page.getByText(/Need at least two verified options · 1 eligible/).waitFor()
  await button('Choose Library lab').waitFor()
  await submit('Yes, confirmed')
  await page.getByText(/Ready for a private shortlist review · 2 eligible/).waitFor()
  await button('Choose Studio annex').waitFor()
}
