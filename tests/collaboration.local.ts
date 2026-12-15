import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Page } from 'playwright'

const examples = [
  ['audio', 'Restore a radio interview', 'At least 40 seconds without clipping.', 'I can check the original session log.',
    'Which takes A, B or C run at least 40 seconds without clipping?', 'Session peak log A clipped, B clean, C clean.', 'B,C', 'Session log'],
  ['gardening', 'Plan a balcony garden', 'Choose a plant for a shaded container.', 'I grow herbs on shaded balconies.',
    'Which herb tolerated shade in your containers?', 'Mint survived last year in shade while my basil failed.', 'Mint tolerated shade.', 'Last season’s garden diary'],
  ['translation', 'Translate a museum sign into Spanish', 'Keep the informal plural used by our group.', 'I review public signs in Spanish.',
    'How do I say come in using the informal plural in Spain?', 'Our translation glossary lists pasad as the informal plural.', 'Pasad.', 'Exhibition glossary'],
  ['publishing','Split a booklet between text pages and photo pages. Give text pages first, photo pages second.',
    'Use all pages.', 'I can confirm the text allocation.', 'How many pages must contain text?',
    'Editor reserved eight text pages for the lead article.', 'I can check the text pages.', 'Layout log'],
  ['challenge','Give the visiting group a guided tour of the mill.', 'Keep the original machinery stationary.',
    'I can check access to the mill.', 'Can we show visitors how the mill works by running its original wheel?',
    'The original wheel is locked. The guide has a working scale model.',
    '', 'Guide inventory. The original is locked. The scale model works.'],
  ['veto','Show a working clock in the window.', 'The window display must function throughout the exhibit.',
    'I can help with clocks.', 'Can we plug in the electric clock for the window?',
    'The window has no socket. My wind-up clock runs for eight hours.',
    '', 'The window has no socket. My wind-up clock runs for eight hours.']
]
const click = async (p: Page, name: string) => {
  console.log(name)
  await p.getByRole('button', { name, exact: true }).click()
}
async function submit(p: Page, name: string) {
  const response = p.waitForResponse(r => r.url().endsWith('/api') && r.request().method() === 'POST')
  await click(p, name)
  const r = await response
  if (!r.ok()) assert.fail(name + ': ' + (await r.json()).error)
}
async function add(p: Page, note: string) {
  await click(p, 'Your private agent')
  await p.getByLabel('What matters to you?').fill(note)
  await click(p, 'Review as knowledge')
  await click(p, 'Remember this')
  await p.getByText('Remembered in this workspace.').waitFor()
  await click(p, 'Close private agent')
}
async function allowance(p:Page) {
  await p.getByText('Peer verified',{exact:true}).waitFor({timeout:85000})
}
const gardenObservation='I grew mint successfully in this same shaded container with one hour of direct sunlight each day.'
async function think(p: Page, note: string, action: string, options = false, peerFirst = false, extra?:string):Promise<void> {
  await p.getByText(/offline analysis with Qwen3.5-4B/).waitFor()
  await click(p, 'Review private inputs')
  await p.getByLabel(note, { exact: true }).check()
  if (extra) await p.getByLabel(extra,{exact:true}).check()
  if (action === 'Draft privately and reconcile') {
    assert.equal(await p.getByLabel('Review order').inputValue(), 'simple')
    if (peerFirst) await p.getByLabel('Review order').selectOption('peer')
  }
  if (options) {
    const comparison = p.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postData()?.includes('"workRelevance"') === true)
    await click(p, 'Check relevance locally')
    const compared = await comparison
    if (!compared.ok()) assert.fail((await compared.json()).error)
    await p.getByRole('button', { name: action, exact: true }).waitFor()
    await p.getByLabel(/Compare options labelled/).check()
    await p.getByLabel(note, { exact: true }).check()
  }
  if (action !== 'Think through objective') await allowance(p)
  if (action === 'Draft privately and reconcile') {
    // Observe a fresh channel budget after editing the encrypted notebook.
    if (extra) await p.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='GET')
    await p.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  }
  const response = p.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postData()?.includes('"reason"') === true)
  await click(p, action)
  const result = await response
  if (!result.ok()) {
    const {error}=await result.json()
    console.error('Analysis unavailable',action,error)
    assert.fail(action + ' · ' + error)
  }
  if (action === 'Draft privately and reconcile') {
    assert.equal(result.request().postDataJSON().command.task, peerFirst ? 'reconcilePeer' : 'synthesize')
    await p.getByRole('heading',{name:'Independent constraint check'}).waitFor()
    const {verification,revisionPlan}=await result.json()
    console.log('Verified scope',verification.scope)
    if(!revisionPlan && !extra && await p.getByText('Plan a balcony garden A_PRIVATE',{exact:true}).count()) {
      // Retain the original restriction and require a new, explicit knowledge
      // decision from this synthetic owner. No retry on identical evidence.
      assert.equal(await p.getByRole('heading',{name:'Proposed joint plan'}).count(),0)
      assert.equal(await p.getByLabel('Verdict').inputValue(),'')
      await add(p,gardenObservation)
      return think(p,note,action,options,peerFirst,gardenObservation)
    }
    assert(revisionPlan)
    if(extra) assert.equal(result.request().postDataJSON().command.ids.length,2)
  }
  await p.getByRole('heading', { name: action === 'Draft privately and reconcile' ? 'Proposed joint plan' : 'Model suggestion' }).waitFor()
}
async function checkAssumption(p:Page,note:string,requester:boolean,veto=false,revised=false) {
  await click(p,'Review private inputs')
  const label = revised ? 'Check revised approach' : requester ? 'Challenge reply before planning' : 'Challenge the request'
  assert(await p.getByRole('button',{name:label}).isDisabled())
  await p.getByLabel(note,{exact:true}).check()
  await allowance(p)
  if(requester) await p.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  const pending = p.waitForResponse(r=>r.url().endsWith('/api/memory') &&
    r.request().postDataJSON().command.task===(revised?'challengeFollowup':'challenge'))
  await click(p,label)
  const response=await pending
  if(!response.ok()) assert.fail((await response.json()).error)
  const {review,verification}=await response.json()
  if(requester) {
    await p.getByRole('heading',{name:'Independent constraint check'}).waitFor()
    console.log('Verified scope',verification.scope)
    if(!review && !veto && !revised) {
      await p.getByText(/No joint plan was generated/).waitFor()
      assert.equal(await p.getByRole('button',{name:'Inspect proposed plan'}).count(),0)
      assert.equal(await p.getByLabel('Verdict').inputValue(),'')
      return 'blocked'
    }
    if(veto) {
      assert.equal(verification.scope,'objective')
      assert.equal(verification.record,1)
      assert.equal(review,undefined)
      await p.getByText('The objective itself appears blocked').waitFor()
      assert.equal(await p.getByRole('button',{name:'Inspect proposed plan'}).count(),0)
      assert.equal(await p.getByRole('heading',{name:'Proposed joint plan'}).count(),0)
      return
    }
  } else assert.equal(verification,undefined)
  await p.getByRole('heading',{name:'Assumption under review'}).waitFor()
  assert.equal(response.request().postDataJSON().command.ids.length,1)
  const plan=p.getByRole('heading',{name:'Proposed joint plan'})
  assert.equal(await plan.count(),0)
  assert.equal(await p.getByRole('button',{name:'Inspect proposed plan'}).count(),Number(review.outcome==='proposal'))
  if(review.outcome==='proposal') {
    await p.getByText('Record cited by Qwen',{exact:true}).waitFor()
    await p.getByText(/Qwen can miss an explicit prohibition/).waitFor()
    await click(p,'Inspect proposed plan')
    await plan.waitFor()
  }
  if(requester) {
    assert(['hold','proposal'].includes(review.outcome))
    if(review.outcome==='hold') await p.getByText('Pause for review',{exact:true}).waitFor()
  } else assert.equal(review.outcome,'review')
  console.log('Private review',review.challenge.finding,review.outcome)
}

for (const [index, [domain, objective, criteria, offer, request, knowledge, answer, source]] of examples.entries()) {
  test('One collaboration workflow · ' + domain, { timeout: 390000 }, async t => {
    const root = await mkdtemp(join(tmpdir(), 'planetary-work-'))
    const checkout = process.env.RESONANCE_CHECKOUT!
    assert(checkout)
    const demo = spawn(process.execPath, ['--experimental-transform-types', 'scripts/demo.ts', '--collaborate',
      checkout, process.env.RESONANCE_DEPENDENCIES || checkout], {
      env: { ...process.env, PLANETARY_RUNTIME: root, // Keep all three browser ports away from the reserved SIP ports 5060 and 5061.
        PLANETARY_PORT: String(5035 + index * 6 + (index>=4 ? 6 : 0)) },
      stdio: ['ignore', 'pipe', 'pipe'] })
    const done = once(demo, 'close')
    t.after(async () => { demo.kill(); await done; await rm(root, { force: true, recursive: true }) })
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Launcher unavailable')), 20000)
      demo.stdout.on('data', data => {
        if (String(data).includes('Open the private local launcher')) { clearTimeout(timer); resolve() }
      })
      demo.stderr.on('data', () => {})
    })
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    t.after(() => browser.close())
    const dir = join(root, 'collaboration')
    async function open(who: string) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
      await page.goto(pathToFileURL(join(dir, 'planetary-demo.html')).href)
      const popup = page.waitForEvent('popup')
      await page.getByRole('link', { name: new RegExp('^' + who) }).click()
      const tab = await popup
      tab.setDefaultTimeout(28000)
      tab.on('pageerror', err => console.error(err.message))
      tab.on('response', r => { if (!r.ok()) console.log(r.status(), new URL(r.url()).pathname) })
      return tab
    }
    const [a,b] = await Promise.all([open('Alex'), open('Lee')])
    await a.getByLabel('Private objective').fill(objective + ' A_PRIVATE')
    await a.getByLabel('What would count as success?').fill(criteria)
    await submit(a, 'Save objective')
    const preference = index === 5 ? 'The lease prohibits displaying any clocks in the window.' :
      index === 4 ? 'The original must stay still. The scale model is allowed in the tour room.' :
      index === 0 ? 'Duration in seconds A=60, B=45, C=30.' :
      index === 3 ? 'The total is 32 pages.' : 'I prefer a concise recommendation with evidence.'
    await add(a, preference)
    await add(b, knowledge)
    await think(a, preference, 'Think through objective')
    await b.getByLabel('What could you contribute?').fill(offer)
    await b.getByLabel(/Allow the recipient/).check()
    await submit(b, 'Publish availability')
    await submit(a, 'Find a collaborator')
    await submit(a, 'Request private channel')
    await submit(b, 'Allow private channel')
    await submit(a, 'Verify and read offer')
    await a.getByLabel(/Allow each of us/).check()
    await submit(a, 'Invite Lee')
    await b.getByLabel(/Allow each of us/).check()
    await submit(b, 'Accept connection')
    assert(!(await b.locator('body').innerText()).includes('A_PRIVATE'))
    await a.getByLabel('Exact question for Lee').fill(request)
    await a.getByLabel(/Allow the recipient/).check()
    await submit(a, 'Queue request')
    await b.getByLabel('Exact answer for Alex').waitFor({ timeout: 85000 })
    let reviewed = answer
    if (index >= 4) {
      await checkAssumption(b,knowledge,false)
      assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(),'')
      assert.equal(await b.getByLabel('Supporting evidence or limitation').inputValue(),'')
      assert(!await b.getByLabel(/Allow the recipient/).isChecked())
      await click(b,'Copy objection into draft')
      assert((await b.getByLabel('Exact answer for Alex').inputValue()).length)
      assert(!await b.getByLabel(/Allow the recipient/).isChecked())
      assert.equal(await a.getByLabel('Verdict').count(),0)
      assert(!(await b.locator('body').innerText()).includes(preference))
      // Synthetic owner approves the reviewed objection with an independently
      // entered source. Never infer permission from copying into the editor.
      reviewed = await b.getByLabel('Exact answer for Alex').inputValue()
      assert(!reviewed.includes('A_PRIVATE'))
      await click(b,'Copy objection into draft')
      await b.getByText('Clear your current draft before copying a suggestion.').waitFor()
      assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(),reviewed)
    } else {
      await think(b, knowledge, 'Suggest an answer', index === 0)
      assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(), '')
      await click(b, 'Copy proposal into draft')
      assert((await b.getByLabel('Exact answer for Alex').inputValue()).length)
      await b.getByLabel('Exact answer for Alex').fill(answer)
    }
    assert(!(await a.locator('body').innerText()).includes(knowledge))
    await b.getByLabel('Supporting evidence or limitation').fill(source)
    await b.getByLabel(/Allow the recipient/).check()
    await submit(b, 'Queue contribution')
    await a.getByLabel('Your private assessment', { exact: false }).waitFor()
    const followText = index === 3 ? 'What is the exact count of text pages?' : index === 1 ? 'How much direct sunlight did it receive?' : 'Can you confirm the regional source?'
    const extra = index === 3 ? 'There must be 8 text pages.' : 'It received one hour of direct sun daily.'
    if (index >= 4) {
      const first=await checkAssumption(a,preference,true,index===5)
      assert.equal(await a.getByLabel('Verdict').inputValue(),'')
      assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
      if(first==='blocked') {
        assert.equal(index,4)
        assert.equal(await a.getByRole('button',{name:'Check revised approach'}).count(),0)
        await allowance(a)
        await a.getByLabel('Exact follow-up for Lee').fill('Can our guide demonstrate the scale model while the real wheel stays locked?')
        await a.getByLabel(/Allow the recipient/).check()
        await submit(a,'Queue follow-up')
        await b.getByLabel('Exact clarification for Alex').waitFor({timeout:85000})
        await b.getByLabel('Exact clarification for Alex').fill('Yes. The guided tour can go ahead using the scale model. The real wheel will remain locked throughout.')
        await b.getByLabel('Source or limitation').fill('Signed itinerary')
        await b.getByLabel(/Allow the recipient/).check()
        await submit(b,'Queue clarification')
        await a.getByLabel('Verdict').waitFor({timeout:85000})
        await checkAssumption(a,preference,true,false,true)
        assert.equal(await a.getByLabel('Verdict').inputValue(),'')
      }
      assert(!(await b.locator('body').innerText()).includes(preference))
      await click(a,index===5?'Discard assessment':'Discard challenge')
      assert.equal(await a.getByText('Independent constraint check').count(),0)
      assert.equal(await a.getByText('Assumption under review').count(),0)
    } else if (index !== 0) {
      await allowance(a)
      const checked = a.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postDataJSON().command.action === 'reason')
      await click(a,index === 3 ? 'Ask about a missing number' : 'Suggest a follow-up')
      const response = await checked
      if (!response.ok()) assert.fail((await response.json()).error)
      assert.deepEqual(response.request().postDataJSON().command.ids,[])
      assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
      if (index === 1) await submit(a,'Pause sync')
      await a.getByLabel('Exact follow-up for Lee').fill(followText)
      assert(!await a.getByLabel(/Allow the recipient/).isChecked())
      if (index === 2) await a.getByLabel(/Allow the recipient/).check()
      await submit(a,'Queue follow-up')
      await a.getByRole('heading',{ name:'Waiting for clarification' }).waitFor()
      assert.equal(await a.getByLabel('Verdict').count(),0)
      if (index === 1) {
        assert(!(await b.locator('body').innerText()).includes(followText))
        await submit(a,'Resume sync')
      }
      await b.getByLabel('Exact clarification for Alex').waitFor({timeout:85000})
      assert(!await b.getByLabel(/Allow the recipient/).isChecked())
      if (index !== 2) {
        await click(b,'Review private inputs')
        await b.getByText(/explicit permission are required/).waitFor()
        await b.getByLabel('Exact clarification for Alex').fill(extra)
        await b.getByLabel('Source or limitation').fill(index === 3 ? 'Editor' : 'Light meter')
        await b.getByLabel(/Allow the recipient/).check()
        await submit(b,'Queue clarification')
      } else await submit(b,'Decline clarification')
      await a.getByLabel('Verdict').waitFor({timeout:85000})
      assert.equal(await a.getByLabel('Exact follow-up for Lee').count(),0)
      assert((await a.locator('body').innerText()).includes(index !== 2 ? extra : 'Lee declined the follow-up'))
    }
    if (index < 4) await think(a, preference, index === 0 ? 'Cross-check independently' : 'Draft privately and reconcile', false, index === 2)
    if (index !== 0 && index < 4) {
      await a.getByRole('heading', { name:'Independent draft' }).waitFor()
      assert.equal(await a.getByLabel('Verdict').inputValue(),'')
      assert(!(await b.locator('body').innerText()).includes('A_PRIVATE'))
    }
    if (index === 3) {
      await allowance(a)
      await a.getByText('Check two quantities',{exact:true}).click()
      const calculation = a.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postDataJSON().command.task === 'calculate')
      await click(a,'Calculate locally')
      const r = await calculation
      if (!r.ok()) assert.fail((await r.json()).error)
      const value = (await r.json()).calculation
      assert.equal(value.local,32)
      assert.equal(value.supplied,8)
      await a.getByRole('heading',{name:'Check the model’s assumptions'}).waitFor()
      await a.getByLabel('What does your 32 represent?').selectOption('sum')
      await a.getByLabel('Which value is Lee’s 8?').selectOption('first')
      await a.getByText('First · 8 · Second · 24').waitFor()
      await a.getByLabel('Which value is Lee’s 8?').selectOption('second')
      await a.getByText('First · 24 · Second · 8').waitFor()
      assert.equal(await a.getByLabel('Verdict').inputValue(),'')
    }
    if (index === 0) await a.getByRole('heading', { name: 'Independent comparison' }).waitFor()
    assert((await a.locator('body').innerText()).includes(reviewed))
    assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await a.getByLabel('Your private assessment', { exact: false }).fill(index===5 ? 'The lease rules this out.' : index===4 ? 'Request a rehearsal before accepting the tour plan.' : 'This resolves the stated question.')
    await a.getByLabel('Verdict').selectOption(index>=4 ? 'reject' : 'accept')
    await allowance(a)
    await submit(a, 'Record decision')
    await a.getByRole('combobox', { name: /Scope/ }).selectOption('relationship')
    if (index === 1) {
      await click(a, 'Lee’s evidence was overlooked')
      assert.equal(await a.getByLabel('What should change?').inputValue(), 'Check the contributor’s evidence first')
    } else await a.getByLabel('What should change?').fill('Ask for the observation before drawing a conclusion.')
    await a.getByLabel('What did you observe?').fill('The source allowed me to check the proposal.')
    await allowance(a)
    const saved = a.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postData()?.includes('"learnLesson"') === true)
    await click(a, 'Save private version')
    const result = await saved
    if (!result.ok()) assert.fail('Saving a lesson failed · ' + (await result.json()).error)
    await a.getByText(/Saved locally for 24 hours/).waitFor()
    await submit(b, 'Revoke contribution')
    // Local revocation is immediate. The peer may have to wait for
    // the same 61-second relay window as a queued contribution.
    await b.getByRole('heading', { name: 'Collaboration closed' }).waitFor()
    assert(!(await b.locator('body').innerText()).includes(reviewed))
    await a.getByRole('heading', { name: 'Collaboration closed' }).waitFor({timeout:85000})
    assert(!(await a.locator('body').innerText()).includes(followText))
    assert(!(await a.locator('body').innerText()).includes(extra))
    assert(!(await a.locator('body').innerText()).includes(reviewed))
    await submit(a, 'Clear workspace')
    if (index === 0) {
      const sam = await open('Sam')
      await a.getByLabel('Private objective').fill('Review the final cut')
      await a.getByLabel('What would count as success?').fill('An independent listener confirms clarity.')
      await submit(a, 'Save objective')
      await a.getByLabel('Your email to Sam').fill('Can you understand the final line?')
      await submit(a, 'Invite Sam to connect')
      await submit(sam, 'Accept mailbox connection')
      await submit(a, 'Check consent')
      await submit(a, 'Send reviewed email')
      await sam.getByLabel('Reply', { exact: true }).fill('The line is clear. MAIL_PRIVATE')
      await submit(sam, 'Send reply')
      await submit(a, 'Check for replies')
      await a.getByText(/MAIL_PRIVATE/).waitFor()
      await submit(a, 'Close email thread')
    }
    demo.kill()
    await done
    for (const entry of await readdir(join(dir,'relay'), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const bytes = await readFile(join(entry.parentPath, entry.name))
      for (const marker of ['A_PRIVATE', preference, knowledge, request, followText, extra, gardenObservation, ...(reviewed.length > 4 ? [reviewed] : []), 'MAIL_PRIVATE']) {
        assert(!bytes.includes(marker), 'Marker in relay files')
      }
    }
  })
}
