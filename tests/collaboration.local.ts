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
    'How do I say come in using the informal plural in Spain?', 'Our translation glossary lists pasad as the informal plural.', 'Pasad.', 'Exhibition glossary']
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
async function think(p: Page, note: string, action: string, options = false, peerFirst = false) {
  await click(p, 'Review private inputs')
  await p.getByLabel(note, { exact: true }).check()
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
  const response = p.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postData()?.includes('"reason"') === true)
  await click(p, action)
  const result = await response
  if (!result.ok()) assert.fail(action + ': ' + (await result.json()).error)
  if (action === 'Draft privately and reconcile') {
    assert.equal(result.request().postDataJSON().command.task, peerFirst ? 'reconcilePeer' : 'synthesize')
  }
  await p.getByRole('heading', { name: action === 'Draft privately and reconcile' ? 'Proposed joint plan' : 'Model suggestion' }).waitFor()
}
for (const [index, [domain, objective, criteria, offer, request, knowledge, answer, source]] of examples.entries()) {
  test('One collaboration workflow · ' + domain, { timeout: 240000 }, async t => {
    const root = await mkdtemp(join(tmpdir(), 'planetary-work-'))
    const checkout = process.env.RESONANCE_CHECKOUT!
    assert(checkout)
    const demo = spawn(process.execPath, ['--experimental-transform-types', 'scripts/demo.ts', '--collaborate',
      checkout, process.env.RESONANCE_DEPENDENCIES || checkout], {
      env: { ...process.env, PLANETARY_RUNTIME: root, PLANETARY_PORT: String(5035 + index * 6) },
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
    const preference = index === 0 ? 'Duration in seconds A=60, B=45, C=30.' : 'I prefer a concise recommendation with evidence.'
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
    await think(b, knowledge, 'Suggest an answer', index === 0)
    assert.equal(await b.getByLabel('Exact answer for Alex').inputValue(), '')
    await click(b, 'Copy proposal into draft')
    assert((await b.getByLabel('Exact answer for Alex').inputValue()).length)
    assert(!(await a.locator('body').innerText()).includes(knowledge))
    await b.getByLabel('Exact answer for Alex').fill(answer)
    await b.getByLabel('Supporting evidence or limitation').fill(source)
    await b.getByLabel(/Allow the recipient/).check()
    await submit(b, 'Queue contribution')
    await a.getByLabel('Your private assessment', { exact: false }).waitFor()
    await think(a, preference, index === 0 ? 'Cross-check independently' : 'Draft privately and reconcile', false, index === 2)
    if (index !== 0) {
      await a.getByRole('heading', { name:'Independent draft' }).waitFor()
      assert.equal(await a.getByLabel('Verdict').inputValue(),'')
      assert(!(await b.locator('body').innerText()).includes('A_PRIVATE'))
    }
    if (index === 0) await a.getByRole('heading', { name: 'Independent comparison' }).waitFor()
    assert((await a.locator('body').innerText()).includes(answer))
    assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await a.getByLabel('Your private assessment', { exact: false }).fill('This resolves the stated question.')
    await a.getByLabel('Verdict').selectOption('accept')
    await submit(a, 'Record decision')
    await a.getByRole('combobox', { name: /Scope/ }).selectOption('relationship')
    if (index === 1) {
      await click(a, 'Lee’s evidence was overlooked')
      assert.equal(await a.getByLabel('What should change?').inputValue(), 'Check the contributor’s evidence first')
    } else await a.getByLabel('What should change?').fill('Ask for the observation before drawing a conclusion.')
    await a.getByLabel('What did you observe?').fill('The source allowed me to check the proposal.')
    const saved = a.waitForResponse(r => r.url().endsWith('/api/memory') && r.request().postData()?.includes('"learnLesson"') === true)
    await click(a, 'Save private version')
    const result = await saved
    if (!result.ok()) assert.fail('Saving a lesson failed · ' + (await result.json()).error)
    await a.getByText(/Saved locally for 24 hours/).waitFor()
    await submit(b, 'Revoke contribution')
    await a.getByRole('heading', { name: 'Collaboration closed' }).waitFor()
    assert(!(await a.locator('body').innerText()).includes(answer))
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
      for (const marker of ['A_PRIVATE', preference, knowledge, request, ...(answer.length > 4 ? [answer] : []), 'MAIL_PRIVATE']) {
        assert(!bytes.includes(marker), 'Marker in relay files')
      }
    }
  })
}
