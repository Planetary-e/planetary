import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

test('Workshop observer · private timers separate waiting from active work and discard all readings',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    const external:string[]=[]
    await page.route(/https?:/,route=>{external.push(route.request().url());return route.abort()})
    await page.clock.install()
    await page.goto(new URL('../docs/workshop-observer.html',import.meta.url).href)
    const panel=page.locator('#timing')
    assert.equal(await panel.locator('.clock').count(),0)
    await panel.getByText('Everyone agreed',{exact:false}).click()
    const organizer=panel.getByRole('group',{name:/Alex/})
    const host=panel.getByRole('group',{name:/Sam/})
    const press=async(name:string)=>organizer.getByRole('button',{name,exact:true}).click()
    await press('Setup')
    await page.clock.fastForward(2000)
    await press('Think & reply')
    await page.clock.fastForward(3000)
    await press('Other work')
    await page.clock.fastForward(1000)
    await press('Waiting')
    await page.clock.fastForward(5000)
    await panel.getByText('Stop all timers').click()
    await page.clock.fastForward(5000)
    assert.equal(await organizer.locator('.clock').innerText(),'Setup 2 s · Active 4 s · Thinking and replying 3 s · Waiting 5 s')
    assert.equal(await host.locator('.clock').innerText(),'Unmeasured')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await panel.getByText('Discard times').click()
    assert.equal(await panel.locator('.clock').count(),0)
    await page.emulateMedia({media:'print'})
    assert(!await panel.isVisible())
    assert.deepEqual(external,[])
  }finally{await browser.close()}
})
