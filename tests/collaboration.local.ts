import test, { type TestContext } from 'node:test'
import { cases, cards } from '../scripts/owner-bank.ts'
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
  await p.getByText(/offline analysis with Gemma 4 E4B/).waitFor()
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
  const loop = action==='Suggest an answer' && note.startsWith('Our translation glossary')
  if (loop) await p.getByLabel('Review and revise locally').check()
  if (action !== 'Think through objective') await allowance(p)
  if (action === 'Draft privately and reconcile') {
    // Observe a fresh channel budget after editing the encrypted notebook.
    if (extra) await p.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='GET')
    await p.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  }
  if (loop) {
    // Exercise iterative review separately, then retain the original one-shot
    // test on the same evidence. Only a human can choose a fresh operation.
    const pending = p.waitForResponse(r=>r.url().endsWith('/api/memory') &&
      r.request().postDataJSON().command.action==='reason',{timeout:130000})
    await click(p,action)
    const result=await pending
    assert(result.ok())
    assert.deepEqual(result.request().postDataJSON().command.reasoning,{effort:'off',loop:true})
    const {advice,progress}=await result.json()
    console.log('Contributor loop',progress)
    await p.getByText(/Local review ·/).waitFor()
    assert.equal(await p.getByLabel('Exact answer for Alex').inputValue(),'')
    assert(!await p.getByLabel(/Allow the recipient/).isChecked())
    if (progress.stop==='accepted') {
      assert.match(advice.proposal,/pasad/i)
      assert.doesNotMatch(advice.proposal,/pasen/i)
    } else {
      assert.equal(advice,undefined)
      assert.equal(await p.getByRole('button',{name:'Copy proposal into draft'}).count(),0)
      await click(p,'Discard review')
    }
    await p.getByLabel('Review and revise locally').uncheck()
    await allowance(p)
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
    await p.getByText('Record cited by Gemma',{exact:true}).waitFor()
    await p.getByText(/Gemma can miss an explicit prohibition/).waitFor()
    await click(p,'Inspect proposed plan')
    await plan.waitFor()
  }
  if(requester) {
    assert(['hold','proposal'].includes(review.outcome))
    if(review.outcome==='hold') await p.getByText('Pause for review',{exact:true}).waitFor()
  } else assert.equal(review.outcome,'review')
  console.log('Private review',review.challenge.finding,review.outcome)
}

async function openOwners(t:TestContext,index:number) {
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
    return {a,b,dir,demo,done,open}
}

for (const [index, [domain, objective, criteria, offer, request, knowledge, answer, source]] of examples.entries()) {
  test('One collaboration workflow · ' + domain, { timeout: 390000 }, async t => {
    const {a,b,dir,demo,done,open}=await openOwners(t,index)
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

test('Private owner consultations before a reviewed Resonance handoff',{timeout:390000},async t=>{
  const {a,b,dir,demo,done}=await openOwners(t,7)
  const c=cases[2]
  const [left,right]=cards[2]
  assert(left && right)
  async function consult(p:Page,note:string,match:RegExp) {
    await click(p,'Review private inputs')
    await p.getByLabel(note,{exact:true}).check()
    const pending=p.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.consult==='observation')
    await click(p,'Check selected notes for a gap')
    const result=await pending
    assert(result.ok())
    const body=await result.json()
    assert.match(body.ownerQuestion,match)
    assert(!body.advice)
    await p.getByRole('heading',{name:'Question for you'}).waitFor()
    return p.getByLabel(/Extra private context/)
  }
  async function draft(p:Page,action:string,answer:string) {
    await p.getByLabel(/Extra private context/).fill(answer)
    if(p===a) {
      await p.getByText('Review evidence before the independent check').click()
      await p.getByText('Your private input · '+answer,{exact:true}).waitFor()
      await p.getByText(/Contributor evidence · The Iris solo/).waitFor()
    }
    const pending=p.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.privateBrief===answer)
    await click(p,action)
    const result=await pending
    assert(result.ok())
    return result.json()
  }
  await a.getByLabel('Private objective').fill(c.goal)
  await a.getByLabel('What would count as success?').fill(c.criterion)
  await submit(a,'Save objective')
  await add(a,c.a)
  await add(b,c.b)
  const field=await consult(a,c.a,/soloist/i)
  await field.fill('UNUSED_PRIVATE_ANSWER')
  await click(a,'Skip and clear answer')
  assert.equal(await field.inputValue(),'')
  assert.equal(await a.getByRole('heading',{name:'Question for you'}).count(),0)
  await b.getByLabel('What could you contribute?').fill('I have the session logs.')
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await submit(a,'Request private channel')
  await submit(b,'Allow private channel')
  await submit(a,'Verify and read offer')
  await submit(a,'Invite Lee')
  await submit(b,'Accept connection')
  await a.getByLabel('Exact question for Lee').fill(c.request)
  await a.getByLabel(/Allow the recipient/).check()
  await submit(a,'Queue request')
  await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
  await allowance(b)
  await consult(b,c.b,/speed/i)
  const reply=await draft(b,'Suggest an answer',right)
  assert(reply.advice)
  assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(),'')
  assert(!await b.getByLabel(/Allow the recipient/).isChecked())
  assert(!(await a.locator('body').innerText()).includes(right))
  // The synthetic owner approves the actual observation, not an unchecked inference.
  await b.getByLabel('Exact answer for Alex').fill('Iris is take six at normal speed. Fern is take nine at half speed.')
  const source='The Iris solo is take six at normal speed. The Fern solo is take nine at half speed.'
  assert.equal(await b.getByLabel('Supporting evidence or limitation').inputValue(),'')
  await b.getByLabel('Supporting evidence or limitation').fill(source)
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Queue contribution')
  await a.getByLabel('Verdict').waitFor({timeout:85000})
  await click(a,'Review private inputs')
  await a.getByLabel(c.a,{exact:true}).check()
  await a.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  const result=await draft(a,'Compare with objective',left)
  assert(result.verification)
  assert.equal(result.verification.scope,'clear')
  assert.match(result.advice.proposal,/take (nine|9)\b/i)
  assert.match(result.advice.proposal,/half[ -]speed/i)
  assert.doesNotMatch(result.advice.proposal,/take (six|6)\b/i)
  assert.equal(await a.getByLabel('Verdict').inputValue(),'')
  assert(!(await b.locator('body').innerText()).includes(left))
  await submit(b,'Revoke contribution')
  await a.getByRole('heading',{name:'Collaboration closed'}).waitFor({timeout:85000})
  assert(!(await a.locator('body').innerText()).includes(left))
  demo.kill()
  await done
  for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})) {
    if(!entry.isFile()) continue
    const bytes=await readFile(join(entry.parentPath,entry.name))
    for(const marker of [left,right,source,c.request,c.a,c.b,'UNUSED_PRIVATE_ANSWER']) assert(!bytes.includes(marker))
  }
})

test('A selected note motivates a private question with no automatic reply',{timeout:85000},async t=>{
  const {a,b}=await openOwners(t,8)
  const note='I measured the drop this morning. I forgot to enter the result.'
  await a.getByLabel('Private objective').fill('Set the right length for the theatre curtain.')
  await a.getByLabel('What would count as success?').fill('Use the measured drop.')
  await submit(a,'Save objective')
  await add(a,note)
  await click(a,'Review private inputs')
  const button=a.getByRole('button',{name:'Check selected notes for a gap'})
  assert.equal(await button.count(),0)
  await a.getByLabel(note,{exact:true}).check()
  const pending=a.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.consult==='observation')
  await button.click()
  const response=await pending
  assert(response.ok())
  const {ownerQuestion,record}=await response.json()
  assert.equal(record,1)
  assert.match(ownerQuestion,/drop|length|measur/i)
  await a.getByText('Selected note behind this question').waitFor()
  await a.getByLabel(/Extra private context/).fill('The drop is 290 cm.')
  assert.equal(await a.getByRole('heading',{name:'Model suggestion'}).count(),0)
  await click(a,'Skip and clear answer')
  assert.equal(await a.getByLabel(/Extra private context/).inputValue(),'')
  assert(!(await b.locator('body').innerText()).includes('290 cm'))
})

test('Numerical limits stay private across a reviewed label exchange and revocation',{timeout:390000},async t=>{
  const {a,b,dir,demo,done}=await openOwners(t,9)
  const {packet,tasks}=await import('../scripts/frontier-bank.ts')
  const c=packet(tasks[0],'ab')
  const {readLimit,localSource}=await import('../src/limits.ts')
  const right=readLimit(c.b)!
  const answer=right.eligible.join(',')
  const source=localSource(right.name)
  await a.getByLabel('Private objective').fill(c.objective)
  await a.getByLabel('What would count as success?').fill(c.criterion)
  await submit(a,'Save objective')
  await add(a,c.a)
  await add(b,c.b)
  await b.getByLabel('What could you contribute?').fill('I can check one measurement.')
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await submit(a,'Request private channel')
  await submit(b,'Allow private channel')
  await submit(a,'Verify and read offer')
  await submit(a,'Invite Lee')
  await submit(b,'Accept connection')
  await a.getByLabel('Exact question for Lee').fill(c.objective)
  await a.getByLabel(/Allow the recipient/).check()
  await submit(a,'Queue request')
  await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
  async function check(p:Page,note:string) {
    await allowance(p)
    await click(p,'Review private inputs')
    await p.getByLabel(/Compare options labelled/).check()
    const command=p.getByRole('button',{name:'Check numerical limits'})
    assert(await command.isDisabled())
    await p.getByLabel(note,{exact:true}).check()
    if(p===a) await p.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
    const pending=p.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.task==='limits')
    await command.click()
    const response=await pending
    assert(response.ok())
    const body=await response.json()
    assert.equal(body.comparison.state,'ready')
    assert(!body.advice)
    assert.equal(body.comparison.limits.length,1)
    assert(!JSON.stringify(body).includes(p===a?c.b:c.a))
  }
  await check(b,c.b)
  const field=b.getByLabel('Exact answer for Alex')
  const supporting=b.getByLabel('Supporting evidence or limitation')
  assert.equal(await field.inputValue(),'')
  assert.equal(await supporting.inputValue(),'')
  await supporting.fill('Keep this draft')
  await click(b,'Copy labels and statement to draft')
  assert.equal(await supporting.inputValue(),'Keep this draft')
  assert.equal(await field.inputValue(),'')
  await supporting.fill('')
  await click(b,'Copy labels and statement to draft')
  assert.equal(await field.inputValue(),answer)
  assert.equal(await supporting.inputValue(),source)
  assert(!await b.getByLabel(/Allow the recipient/).isChecked())
  assert(!(await a.locator('body').innerText()).includes(source))
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Queue contribution')
  await a.getByLabel('Verdict').waitFor({timeout:85000})
  await check(a,c.a)
  await a.getByText('Common label · '+tasks[0].answer,{exact:true}).waitFor()
  assert.equal(await a.getByLabel('Verdict').inputValue(),'')
  assert(!(await a.locator('body').innerText()).includes(c.b))
  await submit(b,'Revoke contribution')
  await a.getByRole('heading',{name:'Collaboration closed'}).waitFor({timeout:85000})
  assert.equal(await a.getByText(/Common label ·/).count(),0)
  demo.kill()
  await done
  for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})){
    if(!entry.isFile()) continue
    const bytes=await readFile(join(entry.parentPath,entry.name))
    for(const marker of [c.a,c.b,c.objective,source]) assert(!bytes.includes(marker))
  }
})

test('Open-ended owner correction stays private and needs renewed consent',{timeout:390000},async t=>{
  const {a,b,dir,demo,done}=await openOwners(t,10)
  const {cases,criterion}=await import('../scripts/working-bank.ts')
  const {updates}=await import('../scripts/working-updates.ts')
  const c=cases[2],feedback=updates[c.pair]
  await a.getByLabel('Private objective').fill(c.goal)
  await a.getByLabel('What would count as success?').fill(criterion)
  await submit(a,'Save objective')
  await add(a,c.a)
  await add(b,c.b)
  await b.getByLabel('What could you contribute?').fill('I know the island freight routes.')
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await submit(a,'Request private channel')
  await submit(b,'Allow private channel')
  await submit(a,'Verify and read offer')
  await a.getByLabel(/Allow each of us/).check()
  await submit(a,'Invite Lee')
  await b.getByLabel(/Allow each of us/).check()
  await submit(b,'Accept connection')
  await a.getByLabel('Exact question for Lee').fill(c.goal)
  await a.getByLabel(/Allow the recipient/).check()
  await submit(a,'Queue request')
  await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
  await think(b,c.b,'Suggest an answer')
  assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(),'')
  await click(b,'Copy proposal into draft')
  await b.getByLabel('Supporting evidence or limitation').fill(c.b)
  assert(!await b.getByLabel(/Allow the recipient/).isChecked())
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Queue contribution')
  await a.getByLabel('Verdict').waitFor({timeout:85000})
  await allowance(a)
  await click(a,'Review private inputs')
  await a.getByLabel(c.a,{exact:true}).check()
  await a.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  const pending=a.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.task==='combine')
  await click(a,'Compare with objective')
  const response=await pending
  assert(response.ok())
  const {verification,advice}=await response.json()
  assert(verification)
  console.log('Fictional freight trial',verification.scope,advice?.proposal)
  assert.equal(verification.scope,'approach')
  assert.equal(verification.alternative,0)
  assert.equal(advice,undefined)
  await click(a,'Write a follow-up for Lee')
  assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
  await click(a,'Describe another method privately')
  const field=a.getByLabel(/Extra private context/)
  assert(await field.evaluate(e=>document.activeElement===e))
  const correction='I confirmed the props barge at the west slip accepts the sealed case for the island cast without opening it.'
  await field.fill(correction)
  assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
  await a.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
  const again=a.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.privateBrief===correction)
  await click(a,'Compare with objective')
  const corrected=await again
  assert(corrected.ok())
  const revised=await corrected.json()
  assert(revised.verification)
  assert.match(revised.advice.proposal,/props barge/i)
  assert.match(revised.advice.proposal,/west slip/i)
  assert.match(revised.advice.proposal,/sealed/i)
  assert.doesNotMatch(revised.advice.proposal,/passenger launch/i)
  console.log('Private correction',revised.verification.scope,revised.advice?.proposal)
  assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
  assert.equal(await a.getByLabel('Verdict').inputValue(),'')
  await a.getByLabel('Your private assessment',{exact:false}).fill('I reject any inspection of the sealed case.')
  await a.getByLabel('Verdict').selectOption('reject')
  await allowance(a)
  await submit(a,'Record decision')
  await a.getByRole('combobox',{name:/Scope/}).selectOption('relationship')
  await a.getByLabel('What should change?').fill(feedback.text)
  await a.getByLabel('What did you observe?').fill('The proposed launch opens cases.')
  await allowance(a)
  await click(a,'Save private version')
  await a.getByText(/Saved locally for 24 hours/).waitFor()
  const other=await b.locator('body').innerText()
  assert(!other.includes(c.a) && !other.includes(feedback.text) && !other.includes(correction))
  await submit(b,'Revoke contribution')
  await a.getByRole('heading',{name:'Collaboration closed'}).waitFor({timeout:85000})
  await submit(a,'Clear workspace')
  await a.getByLabel('Private objective').fill(cases[8].goal)
  await a.getByLabel('What would count as success?').fill(criterion)
  await submit(a,'Save objective')
  await click(a,'Review private inputs')
  const lesson=a.getByLabel('relationship · '+feedback.text,{exact:true})
  await lesson.waitFor()
  assert(await lesson.isDisabled())
  assert(!await lesson.isChecked())
  demo.kill()
  await done
  for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})){
    if(!entry.isFile()) continue
    const bytes=await readFile(join(entry.parentPath,entry.name))
    for(const marker of [c.a,c.b,c.goal,feedback.text,correction]) assert(!bytes.includes(marker))
  }
})

test('One private priority tap can be skipped or used for a local draft without sending a verdict',{timeout:390000},async t=>{
  const {a,b,dir,demo,done}=await openOwners(t,6)
  const {bank,criterion,neutral}=await import('../scripts/priority-bank.ts')
  const c=bank[0]
  await a.getByLabel('Private objective').fill(c.goal)
  await a.getByLabel('What would count as success?').fill(criterion)
  await submit(a,'Save objective')
  await add(a,c.a)
  await b.getByLabel('What could you contribute?').fill('I know the two delivery services.')
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await submit(a,'Request private channel')
  await submit(b,'Allow private channel')
  await submit(a,'Verify and read offer')
  await submit(a,'Invite Lee')
  await submit(b,'Accept connection')
  await a.getByLabel('Exact question for Lee').fill(c.goal)
  await a.getByLabel(/Allow the recipient/).check()
  await submit(a,'Queue request')
  await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
  await b.getByLabel('Exact answer for Alex').fill(neutral)
  await b.getByLabel('Supporting evidence or limitation').fill(c.b)
  await b.getByLabel(/Allow the recipient/).check()
  await submit(b,'Queue contribution')
  await a.getByLabel('Verdict').waitFor({timeout:85000})
  await click(a,'Review private inputs')
  await a.getByLabel(c.a,{exact:true}).check()
  async function review(label:string){
    const pending=a.waitForResponse(r=>r.url().endsWith('/api/memory') && r.request().postDataJSON().command.judgment!==undefined,{timeout:135000})
    await click(a,label)
    const response=await pending
    if(!response.ok())assert.fail((await response.json()).error ?? 'Review failed')
    return response.json()
  }
  const check='Draft and ask only if needed'
  const first=await review(check)
  assert.equal(first.judgment.status,'ask')
  assert(!first.advice)
  await click(a,'Skip this choice')
  await a.getByText('Skipped. No draft was made.').waitFor()
  assert.equal(await a.getByLabel('Verdict').inputValue(),'')
  const second=await review(check)
  assert.deepEqual(second.judgment,first.judgment)
  const chosen=await review('lower postage')
  assert.match(chosen.advice.proposal,/Parcel/i)
  assert.match(chosen.advice.proposal,/Friday/i)
  assert.doesNotMatch(chosen.advice.proposal,/(send|ship|dispatch)( it)?( on)? Friday/i)
  assert.doesNotMatch(chosen.advice.proposal,/Swift/i)
  assert.equal(await a.getByLabel('Verdict').inputValue(),'')
  assert.equal(await a.getByLabel('Exact follow-up for Lee').inputValue(),'')
  assert.equal(await a.getByLabel(/Extra private context/).inputValue(),'')
  assert(!(await b.locator('body').innerText()).includes(c.a))
  await submit(b,'Revoke contribution')
  await a.getByRole('heading',{name:'Collaboration closed'}).waitFor({timeout:85000})
  assert(!(await a.locator('body').innerText()).includes(chosen.advice.proposal))
  demo.kill()
  await done
  for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue
    const bytes=await readFile(join(entry.parentPath,entry.name))
    for(const marker of [c.a,'lower postage','faster arrival',chosen.advice.proposal])assert(!bytes.includes(marker))
  }
})

test('Talker stays responsive during delegation and a peer request needs explicit owner handoff',{timeout:350000},async t=>{
  const {a,b,dir,demo,done}=await openOwners(t,6)
  const goal='I need a volunteer who can repair a broken marionette in person for my puppet show.'
  const privateGoal='Design a five-step origami sequence for a group of twelve. PRIVATE_FOLD'
  const outbound:string[]=[]
  a.on('request',req=>{
    if(req.method()==='POST'&&!req.url().endsWith('/api/memory'))outbound.push(req.postData()??'')
  })
  await click(a,'Your private agent')
  await click(a,'Delegate a task')
  const input=a.getByLabel('What should I work on?')
  const start='Start private task'
  await input.fill('17 × 41')
  await click(a,start)
  await a.getByText('697',{exact:true}).waitFor()
  await input.fill(privateGoal)
  const polling=a.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.action==='taskStatus')
  const before=Date.now()
  await click(a,start)
  await a.getByText(/I’m on it/).waitFor({timeout:2000})
  console.log('Click to acknowledgment in ms',Date.now()-before)
  assert((await polling).ok())
  const reply=a.getByLabel('Talk while I work')
  await reply.fill('status')
  const check=Date.now()
  await click(a,'Ask Talker')
  await a.getByText('Talker ·',{exact:true}).waitFor({timeout:2000})
  console.log('Click to local status in ms',Date.now()-check)
  await reply.fill('32 × 11')
  await click(a,'Ask Talker')
  await a.getByText(/32 × 11 = 352/).waitFor({timeout:2000})
  await reply.fill('stop')
  await click(a,'Ask Talker')
  await a.getByText('Stopped. You can edit and start again.').waitFor()
  assert.equal(outbound.length,0)
  assert.equal(await a.getByLabel('Private objective').inputValue(),'')
  await input.fill(goal)
  const pending=a.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.action==='delegate',{timeout:220000})
  await click(a,start)
  const response=await pending
  if(!response.ok())assert.fail((await response.json()).error)
  const route=(await response.json()).outcome.route
  console.log('Initial destination',route)
  assert(['owner','peer'].includes(route))
  if(route==='owner')await click(a,'Someone else knows')
  await a.getByRole('heading',{name:'Ask a collaborator'}).waitFor()
  assert.equal(outbound.length,0)
  assert.equal(await a.getByLabel('Private objective').inputValue(),'')
  assert(await a.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await click(a,'Copy my request to the private objective')
  assert.equal(await a.getByLabel('Private objective').inputValue(),goal)
  assert.equal(outbound.length,0)
  await a.getByLabel('What would count as success?').fill('Restore the puppet.')
  await submit(a,'Save objective')
  await b.getByLabel('What could you contribute?').fill('I work on marionettes.')
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await a.getByRole('button',{name:'Request private channel'}).waitFor({timeout:85000})
  assert(!(await b.locator('body').innerText()).includes(goal))
  assert(outbound.every(raw=>!raw.includes('PRIVATE_FOLD')))
  demo.kill()
  await done
  for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue
    const bytes=await readFile(join(entry.parentPath,entry.name))
    for(const marker of [goal,'PRIVATE_FOLD'])assert(!bytes.includes(marker))
  }
})

// Different owner workspaces, synthetic decisions and fresh tasks. Capability
// discovery is deliberately separate from permission to share the exact text.
const skillCases=[
  ['I design costumes for outdoor parades.','I sew waterproof parade costumes and test fabric samples for colour bleeding.',
    'Which waterproof parade costume fabric passed the colour test?', 'Only the coral cloth passed our wet colour test.', 'coral'],
  ['I assist a small observatory.','I calibrate telescope cameras using a matching dark frame.',
    'Which dark frame should we use to calibrate the telescope camera?', 'The correct dark frame for our camera is Quartz.', 'Quartz'],
  ['I work in a community kitchen.','I bake sourdough loaves and check the flour batches for bread making.',
    'Which flour batch worked for our sourdough loaves?', 'The Willow flour batch worked for our sourdough loaves.', 'Willow'],
  ['I volunteer at a pottery studio.','I tested ceramic glazes on stoneware bowls and recorded the dishwasher results.',
    'Which ceramic glaze passed the dishwasher test on stoneware bowls?', 'Only the Glacier glaze passed the dishwasher test on our stoneware bowls.', 'Glacier']
]
for(const [i,[intro,skill,question,record,expected]] of skillCases.entries()){
  test('Learned capability across independent owners '+i,{skip:!process.env.RESONANCE_MODELS,timeout:460000},async t=>{
    const {a,b,dir,demo,done}=await openOwners(t,31+i)
    const privateMarker='PRIVATE_OBSERVATION_'+i
    await click(b,'Your private agent')
    await click(b,'My capabilities')
    await b.getByLabel('What do people ask you for help with?').fill(intro+' '+privateMarker)
    await click(b,'Save private observation')
    await b.getByLabel('What did you do or learn today?').waitFor()
    await click(b,'Enable nightly review')
    await b.getByText(/Next review/).waitFor()
    await click(b,'Close private agent')
    await click(b,'Your private agent')
    await b.getByLabel('What matters to you?').fill(skill)
    await click(b,'Think it through')
    await click(b,'My capabilities')
    await click(b,'Review my latest message')
    await click(b,'Save private observation')
    let entry=b.locator('article').filter({hasText:skill})
    await entry.waitFor()
    if(i===3){
      await click(b,'Review now with Gemma')
      entry=b.locator('article').filter({hasText:'Gemma suggestion'})
      await entry.waitFor({timeout:160000})
    }
    const proposed=await entry.getByLabel('Capability to confirm').inputValue()
    assert(!proposed.includes(privateMarker))
    if(i===3)assert.match(proposed,/glaze/i)
    else assert.equal(proposed,skill)
    await entry.getByRole('button',{name:'Confirm privately'}).click()
    await b.getByRole('button',{name:'Copy confirmed wording to offer'}).click()
    await b.getByRole('dialog').waitFor({state:'hidden'})
    assert.equal(await b.getByLabel('What could you contribute?').inputValue(),proposed)
    assert(!await b.getByLabel(/Publish a capability fingerprint/).isChecked())
    await add(b,record)
    const own='Glacier is on shelf F12. The other glaze is on shelf G14.'
    if(i===3)await add(a,own)
    await a.getByLabel('Private objective').fill(i===3?'Give the shelf code for the glaze that passed the dishwasher test. PRIVATE_REQUESTER':'Choose the sample for our next project. PRIVATE_REQUESTER')
    await a.getByLabel('What would count as success?').fill('Identify the tested option.')
    await submit(a,'Save objective')
    await b.getByLabel(/Publish a capability fingerprint/).check()
    await submit(b,'Publish availability')
    await a.getByLabel('Discovery wording only').fill(question)
    await submit(a,'Find by capability')
    await a.getByRole('button',{name:'Request private channel'}).waitFor({timeout:85000})
    assert(!(await a.locator('body').innerText()).includes(proposed))
    await submit(a,'Request private channel')
    await submit(b,'Allow private channel')
    await submit(a,'Verify and read offer')
    await a.getByRole('button',{name:'Invite Lee'}).waitFor({timeout:85000})
    assert((await a.locator('body').innerText()).includes(proposed))
    await submit(a,'Invite Lee')
    await submit(b,'Accept connection')
    assert(!(await b.locator('body').innerText()).includes(question))
    await a.getByLabel('Exact question for Lee').fill(question)
    await a.getByLabel(/Allow the recipient/).check()
    await submit(a,'Queue request')
    await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
    await think(b,record,'Suggest an answer')
    await click(b,'Copy proposal into draft')
    const answer=await b.getByLabel('Exact answer for Alex').inputValue()
    assert(answer.toLowerCase().includes(expected.toLowerCase()))
    assert(!answer.includes(privateMarker))
    assert(!await b.getByLabel(/Allow the recipient/).isChecked())
    if(i===3)await b.getByLabel(/Allow the recipient/).check()
    await b.getByLabel('Supporting evidence or limitation').fill(i===3?record:'Local trial log')
    await submit(b,'Queue contribution')
    await a.getByLabel('Verdict').waitFor({timeout:85000})
    assert((await a.locator('body').innerText()).includes(answer))
    assert(!(await a.locator('body').innerText()).includes(privateMarker))
    assert(!(await b.locator('body').innerText()).includes('PRIVATE_REQUESTER'))
    if(i===3){
      await click(a,'Review private inputs')
      await a.getByLabel(own,{exact:true}).check()
      await allowance(a)
      await a.getByText(/Waiting for enough relay allowance/).waitFor({state:'hidden',timeout:85000})
      const pending=a.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.task==='combine',{timeout:85000})
      await click(a,'Compare with objective')
      const result=await pending
      assert(result.ok())
      const summary=await result.json()
      assert.equal(await a.getByLabel('Verdict').inputValue(),'')
      assert(!(await b.locator('body').innerText()).includes('F12'))
      assert.match(summary.advice?.proposal??'',/F12/)
    }
    await a.getByLabel('Your private assessment',{exact:false}).fill('The trial identified the required option.')
    await a.getByLabel('Verdict').selectOption('accept')
    await allowance(a)
    await submit(a,'Record decision')
    await a.getByText('Outcome accepted').waitFor()
    await submit(b,'Revoke contribution')
    demo.kill()
    await done
    for(const entry of await readdir(join(dir,'relay'),{recursive:true,withFileTypes:true})){
      if(entry.isFile()){
        const bytes=await readFile(join(entry.parentPath,entry.name))
        for(const marker of [privateMarker,'PRIVATE_REQUESTER',proposed,skill,question,record,answer,own])assert(!bytes.includes(marker))
      }
    }
  })
}

test('Private lesson correction keeps one active version and no fallback after deletion',{timeout:320000},async t=>{
  const {a,b}=await openOwners(t,0)
  await a.getByLabel('Private objective').fill('Compare workshop plans')
  await a.getByLabel('What would count as success?').fill('Respect both limits.')
  await submit(a,'Save objective')
  await b.getByLabel('What could you contribute?').fill('I can check the equipment limit.')
  await submit(b,'Publish availability')
  await submit(a,'Find a collaborator')
  await submit(a,'Request private channel')
  await submit(b,'Allow private channel')
  await submit(a,'Verify and read offer')
  await a.getByLabel(/Allow each of us/).check()
  await submit(a,'Invite Lee')
  await b.getByLabel(/Allow each of us/).check()
  await submit(b,'Accept connection')
  await a.getByLabel('Exact question for Lee').fill('Can we use equipment?')
  await submit(a,'Queue request')
  await b.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
  await b.getByLabel('Exact answer for Alex').fill('Yes, with a cap.')
  await b.getByLabel('Supporting evidence or limitation').fill('Published instructions')
  await submit(b,'Queue contribution')
  // The method decision needs no channel read. Keeping both is explicit.
  const independent=['LOCAL Spend 5 minutes checking','LOCAL Spend 9 minutes checking']
  for(const entry of independent){
    await b.getByLabel('What should change?').fill(entry)
    await b.getByLabel('What did you observe?').fill('Different review conditions')
    await click(b,'Save private version')
    if(entry===independent[1])await click(b,'Keep as a separate lesson')
    await b.getByText(/Saved locally for 24 hours/).waitFor()
    await click(b,'Review private inputs')
    await b.getByLabel(entry).waitFor()
  }
  for(const entry of independent)assert.equal(await b.getByLabel(entry).isChecked(),false)
  await b.getByRole('combobox',{name:/Scope/}).selectOption('relationship')
  const old='LOCAL initial limit 62',middle='LOCAL equipment limit 54',current='LOCAL equipment limit 39'
  await b.getByLabel('What should change?').fill(old)
  await b.getByLabel('What did you observe?').fill('Test limit')
  await allowance(b)
  await click(b,'Save private version')
  await b.getByText(/Saved locally for 24 hours/).waitFor()
  await click(b,'Review private inputs')
  await b.getByLabel(old).check()
  await b.locator('.lesson').filter({hasText:old}).getByRole('button',{name:'Correct lesson'}).click()
  await b.getByLabel('Corrected lesson').fill(middle)
  await b.getByLabel('Why has this changed?').fill('Equipment budget updated')
  await b.getByLabel(/Replace this specific lesson/).check()
  await allowance(b)
  await click(b,'Confirm correction')
  await b.getByText(/Correction saved/).waitFor()
  assert.equal(await b.getByLabel(old).count(),0)
  assert.equal(await b.getByLabel(middle).isChecked(),false)
  async function decideLesson(label:string){
    // Each check reads the relay. Allow the last operation to reach the quota indicator.
    await b.waitForResponse(r=>r.url().endsWith('/api')&&r.request().method()==='GET')
    await allowance(b)
    const result=b.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.action==='learnLesson')
    await click(b,label)
    const response=await result
    if(!response.ok())assert.fail((await response.json()).error)
  }
  await b.getByLabel('What should change?').fill(current)
  await b.getByLabel('What did you observe?').fill('Current budget')
  await decideLesson('Save private version')
  const prompt=b.getByRole('region',{name:'Possible lesson change'})
  await prompt.getByText(middle,{exact:true}).waitFor()
  assert.equal(await prompt.getByText(old).count(),0)
  assert.equal(await b.getByLabel(middle).isEnabled(),true)
  await click(b,'Cancel and edit')
  assert.equal(await b.getByLabel('What should change?').inputValue(),current)
  await decideLesson('Save private version')
  await prompt.waitFor()
  await decideLesson('Replace this lesson')
  await b.getByLabel(current).waitFor()
  assert.equal(await b.getByLabel(middle).count(),0)
  assert.equal(await b.getByLabel(current).isChecked(),false)
  await b.reload()
  await click(b,'Review private inputs')
  await b.getByLabel(current).check()
  assert.equal(await b.getByLabel(old).count(),0)
  await a.getByLabel('Exact follow-up for Lee').waitFor({timeout:85000})
  await a.getByLabel('Exact follow-up for Lee').fill('What applies now?')
  await a.getByLabel(/Allow the recipient/).check()
  await submit(a,'Queue follow-up')
  await b.getByLabel('Exact clarification for Alex').waitFor({timeout:85000})
  // Only the generated text is a fixture. The store, rechecks, queue,
  // consent and authenticated delivery use the local application.
  await b.route('**/api/memory',async route=>{
    const request=route.request(),data=request.postDataJSON()
    if(data.command.action!=='reason')return route.continue()
    assert.equal(data.command.lessons.length,1)
    await route.fulfill({json:{peer:request.headers()['planetary-peer'],scope:data.scope,
      advice:{proposal:'Draft from previous terms',evidence:'Fixture',question:'None'}}})
  })
  await click(b,'Review private inputs')
  await b.getByLabel(current).check()
  await allowance(b)
  await click(b,'Suggest an answer')
  await click(b,'Copy proposal into draft')
  const draft=b.getByLabel('Exact clarification for Alex')
  await b.getByText('Draft copied locally. Review it before sharing.').waitFor()
  assert.equal(await draft.inputValue(),'Draft from previous terms')
  await b.locator('.lesson').filter({hasText:current}).getByRole('button',{name:'Forget version'}).click()
  await click(b,'Confirm deletion')
  await b.getByText(/Version forgotten/).waitFor()
  await click(b,'Review private inputs')
  await b.getByText(/correction is missing/).waitFor()
  assert.equal(await b.getByLabel(old).count(),0)
  assert.equal(await b.getByLabel(current).count(),0)
  await b.getByLabel('Source or limitation').fill('Synthetic source')
  const refused=b.waitForResponse(r=>r.url().endsWith('/api')&&r.request().method()==='POST')
  await click(b,'Queue clarification')
  const response=await refused
  assert.equal(response.status(),400)
  assert.match((await response.json()).error,/lesson changed or expired/)
  assert.equal(response.request().postDataJSON().lessonIds.length,1)
  assert(!('lessonIds' in response.request().postDataJSON().command))
  await draft.fill('')
  await draft.fill('I will verify the current limit.')
  await submit(b,'Queue clarification')
  await a.getByText(/I will verify the current limit/).waitFor({timeout:85000})
  assert(!(await a.locator('body').innerText()).includes('LOCAL'))
  assert(!(await a.locator('body').innerText()).includes('Draft from previous terms'))
  assert(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
})
