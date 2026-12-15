import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile, unlink, access, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright'
import { localPeers } from './local-peers.ts'
import type { View } from '../src/contracts.ts'
import type { Channel } from '../src/mail.ts'

const repo = new URL('../', import.meta.url)
const deferred = process.env.PLANETARY_TEST_CHANNEL === 'async'
const privateChannel = deferred || process.env.PLANETARY_TEST_CHANNEL === '1'
const launcherName = 'planetary-demo.html'
const privateNote = 'LEE_PRIVATE_73'
const privateGoal = 'ALEX_PRIVATE_42'
const alternateTime = 'Sunday at 11:30'
const dateChange = `Saturday does not work. Could we visit on ${alternateTime} instead?`

async function openPerspective(browser: Browser, launcher: string, name: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const tab = await context.newPage()
  await tab.goto(launcher)
  const [page] = await Promise.all([
    tab.waitForEvent('popup'),
    tab.getByRole('link', { name, exact: true }).click(),
  ])
  await tab.close()
  page.setDefaultTimeout(deferred ? 90000 : privateChannel ? 12000 : 5000)
  return page
}

async function click(page: Page, name: string) {
  const [response] = await Promise.all([
    page.waitForResponse(item => new URL(item.url()).pathname === '/api' && item.request().method() === 'POST'),
    page.getByRole('button', { name, exact: true }).click(),
  ])
  if (!response.ok()) assert.fail(`${name} failed: ${response.status()} ${(await response.json()).error}`)
}

async function reloadView(page: Page) {
  // A poll from the old document can finish while Chromium is navigating.
  // Read only a request started by the newly committed page.
  const navigation = page.waitForEvent('framenavigated', frame => frame === page.mainFrame())
  const fresh = navigation.then(() => page.waitForRequest(item =>
    new URL(item.url()).pathname === '/api' && item.method() === 'GET'))
  const [request] = await Promise.all([fresh, page.reload()])
  const response = await request.response()
  assert.ok(response)
  assert.ok(response.ok())
  return ((await response.json()) as { view: View }).view
}

function shows(page: Page, name: string | RegExp) {
  return page.getByText(name, { exact: typeof name === 'string' }).first().waitFor()
}

function heading(page: Page, name: string) {
  return page.getByRole('heading', { name, exact: true }).waitFor()
}

async function excludes(page: Page, ...markers: string[]) {
  const content = await page.locator('body').textContent()
  for (const marker of markers) {
    assert.ok(!content?.includes(marker), `Private data appeared in another participant’s view: ${marker}`)
  }
}

async function capture(page: Page, name: string) {
  if (process.env.CAPTURE === '1') {
    await page.screenshot({ path: `/private/tmp/planetary-qa-${name}.png`, fullPage: true })
  }
}

async function startProject(alex: Page, goal: string, district: string, size: number) {
  await alex.getByLabel('Goal', { exact: true }).fill(goal)
  await click(alex, 'Start project')
  await heading(alex, 'Set the venue requirements')
  await alex.getByLabel('Group size', { exact: true }).fill(String(size))
  await alex.getByRole('combobox', { name: /^District/ }).selectOption(district)
  await click(alex, 'Save details')
  await heading(alex, 'Look for a local organizer')
}

async function inviteLee(alex: Page, lee: Page) {
  await lee.getByRole('combobox', { name: /What can you check/ }).selectOption('full')
  await click(lee, 'Publish offer')
  await heading(lee, 'Your offer is published')
  if (privateChannel) {
    await reloadView(alex)
    await alex.getByRole('button', { name: /Search for advice|Request private channel/ }).first().waitFor()
    if (await alex.getByRole('button', { name: 'Search for advice' }).count()) await click(alex, 'Search for advice')
    await heading(alex, 'Review a possible match')
    await capture(alex, 'resonance-match')
    await click(alex, 'Request private channel')
    await heading(lee, 'Private channel request')
    await capture(lee, 'resonance-review')
    await excludes(lee, privateGoal)
    await click(lee, 'Allow private channel')
    await heading(alex, 'Review the adviser’s offer')
    await click(alex, 'Verify and view offer')
    await shows(alex, 'Peer verified')
  } else await click(alex, 'Search for advice')
  await heading(alex, 'Connect with Lee')
  await shows(alex, 'Review the connection invitation')
  if (!privateChannel && process.env.RESONANCE_CHECKOUT) await shows(alex, /Matched by a local Resonance index/)
  await shows(alex, /I cannot host/)
  assert.equal(await alex.getByRole('button', { name: 'Send venue request', exact: true }).count(), 0)
  await click(alex, 'Send connection invitation')
  await heading(alex, 'Waiting for Lee to connect')
  if (deferred) await heading(lee, 'Connection invitation from Alex')
  const pending = await reloadView(lee)
  assert(pending.role === 'b')
  assert.equal(pending.request, undefined)
  assert(pending.connection?.status === 'pending')
  assert.deepEqual(Object.keys(pending.connection).sort(), ['expires', 'id', 'offer', 'status'])
  await heading(lee, 'Connection invitation from Alex')
  assert.equal(await lee.getByRole('heading', { name: 'Request from Alex' }).count(), 0)
  await excludes(lee, privateGoal)
}

async function openRequest(alex: Page, lee: Page) {
  await inviteLee(alex, lee)
  await click(lee, 'Accept connection')
  await heading(lee, 'Connected to Alex')
  if (!deferred) await click(alex, 'Check Lee’s connection')
  await heading(alex, 'Ask Lee for venue advice')
  await shows(alex, 'Review what Lee will receive')
  const connected = await reloadView(lee)
  assert(connected.role === 'b')
  assert.equal(connected.connection?.status, 'connected')
  assert.equal(connected.request, undefined)
  await click(alex, deferred ? 'Queue venue request' : 'Send venue request')
  await heading(alex, 'Waiting for Lee’s advice')
  await lee.reload()
  await heading(lee, 'Request from Alex')
}

async function inviteSam(alex: Page, sam: Page, channel: Channel, ...privateDetails: string[]) {
  await heading(alex, 'Connect with Sam')
  assert.equal(await alex.getByRole('button', { name: 'Send invitation', exact: true }).count(), 0)
  await shows(alex, 'Review the mailbox connection invitation')
  await click(alex, 'Invite Sam to connect')
  await heading(alex, 'Waiting for Sam to connect')
  const pending = await reloadView(sam)
  assert(pending.role === 'c')
  const link = pending.connections.find(item => item.channel === channel && item.status === 'pending')
  assert(link)
  assert.deepEqual(Object.keys(link).sort(), ['channel', 'expires', 'status', 'thread'])
  assert.equal(pending.messages.some(message => message.thread === link.thread), false)
  for (const detail of privateDetails) assert.equal(JSON.stringify(pending).includes(detail), false)
  await heading(sam, 'Connection invitation from Alex')
  await excludes(sam, ...privateDetails)
  return link.thread
}

async function connectSam(alex: Page, sam: Page, channel: Channel, ...privateDetails: string[]) {
  const thread = await inviteSam(alex, sam, channel, ...privateDetails)
  await click(sam, 'Accept mailbox connection')
  await heading(sam, 'Connected to Alex')
  await click(alex, 'Check Sam’s connection')
  await heading(alex, 'Review the invitation')
  const connected = await reloadView(sam)
  assert(connected.role === 'c')
  assert.equal(connected.connections.find(link => link.thread === thread)?.status, 'connected')
  assert.equal(connected.messages.some(message => message.thread === thread), false)
}

test(deferred ? 'deferred advice, quota wait and revocation before mail' :
  'three people arrange a visit, transfer a revised method, and honor a refusal', { timeout: privateChannel ? 180000 : 90000 }, async t => {
  const runtime = await mkdtemp(join(tmpdir(), 'planetary-e2e-'))
  const launcher = pathToFileURL(join(runtime, deferred ? 'resonance-async' : privateChannel ? 'resonance-visit' : '', launcherName)).href
  const checkout = process.env.RESONANCE_CHECKOUT
  const demoArgs = [fileURLToPath(new URL('scripts/demo.ts', repo))]
  if (checkout) demoArgs.unshift('--experimental-transform-types')
  if (privateChannel) {
    assert.ok(checkout)
    demoArgs.push(deferred ? '--async' : '--channel')
  }
  if (checkout) demoArgs.push(checkout, process.env.RESONANCE_DEPENDENCIES || checkout)
  const demo = spawn(process.execPath, demoArgs, {
    cwd: repo,
    env: { ...process.env, PLANETARY_RUNTIME: runtime, PLANETARY_PORT: '4870' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let browser: Browser | undefined
  const exited = new Promise<void>(resolve => demo.once('close', () => resolve()))
  t.after(async () => {
    await browser?.close()
    demo.kill()
    await exited
    await rm(runtime, { recursive: true, force: true })
  })
  await new Promise<void>((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => reject(new Error(`The demo did not start. ${stderr.trim()}`)), 10000)
    demo.stderr.on('data', chunk => { stderr += String(chunk) })
    demo.stdout.on('data', chunk => {
      stdout += String(chunk)
      if (stdout.includes('Open the private local launcher:')) {
        clearTimeout(timer)
        resolve()
      }
    })
    demo.once('error', error => { clearTimeout(timer); reject(error) })
    demo.once('close', code => {
      clearTimeout(timer)
      reject(new Error(`The demo exited with code ${code}. ${stderr.trim()}`))
    })
  })
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const [alex, lee, sam] = await Promise.all([
    openPerspective(browser, launcher, 'Alex · Organize a visit'),
    openPerspective(browser, launcher, 'Lee · Offer venue advice'),
    openPerspective(browser, launcher, 'Sam · Open test mail'),
  ])
  const browserErrors: string[] = []
  for (const page of [alex, lee, sam]) {
    page.on('pageerror', error => browserErrors.push(error.message))
  }

  await heading(alex, 'Bring a community project to life.')
  await heading(lee, 'Share what you know.')
  await heading(sam, 'Inbox')
  assert.equal(new Set([alex, lee, sam].map(page => new URL(page.url()).origin)).size, 3)
  await shows(lee, new RegExp(privateNote))
  await heading(sam, 'You’re all caught up')
  await excludes(alex, privateNote)
  await excludes(sam, privateGoal, privateNote)
  await capture(alex, 'alex-start')
  await alex.setViewportSize({ width: 390, height: 844 })
  assert.equal(await alex.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await capture(alex, 'alex-mobile')
  await alex.setViewportSize({ width: 1440, height: 1000 })

  await startProject(alex, `We want to organize a neighborhood repair café. ${privateGoal}`, 'Riverside', 24)
  if (deferred) {
    await openRequest(alex, lee)
    await click(lee, 'Evaluate locally')
    await excludes(alex, 'Willow Hall', privateNote)
    await click(lee, 'Pause sync')
    await click(lee, 'Queue advice')
    await shows(lee, 'Sync paused')
    await excludes(alex, 'Willow Hall')
    await click(lee, 'Resume sync')
    await heading(alex, 'Willow Hall')
    await excludes(alex, privateNote)
    await alex.getByLabel('Visit time', { exact: true }).fill('Saturday at 10:00')
    await click(alex, 'Draft invitation')
    await heading(alex, 'Connect with Sam')
    await click(lee, 'Revoke advice')
    await heading(alex, 'Lee withdrew the advice')
    await excludes(alex, 'Willow Hall')
    await heading(sam, 'You’re all caught up')
    assert.deepEqual(browserErrors, [])
    return
  }
  await click(alex, 'Search for advice')
  await shows(alex, /No current offer found/)
  const scope = lee.getByRole('combobox', { name: /What can you check/ })
  await scope.selectOption('capacity')
  await click(lee, 'Publish offer')
  await click(alex, 'Search for advice')
  await shows(alex, /No current offer found/)
  await excludes(alex, 'I can check venue capacity only')
  assert.equal(await alex.getByRole('button', { name: 'Send connection invitation' }).count(), 0)
  await click(lee, 'Withdraw offer')
  await openRequest(alex, lee)
  await shows(lee, /24 people.*Riverside/)
  await excludes(lee, privateGoal)
  await click(lee, 'Evaluate locally')
  await shows(lee, 'Step-free access verified')
  await click(alex, 'Check for advice')
  await heading(alex, 'Waiting for Lee’s advice')
  assert.equal(await alex.getByRole('heading', { name: 'Willow Hall' }).count(), 0)
  await click(lee, 'Share advice')
  await lee.getByRole('button', { name: 'Revoke advice', exact: true }).waitFor()
  await click(alex, 'Check for advice')
  await heading(alex, 'Willow Hall')
  await shows(alex, 'Site walk and room capacity notice')
  await excludes(alex, privateNote)
  await alex.getByLabel('Visit time', { exact: true }).fill('Saturday at 10:00')
  await click(alex, 'Draft invitation')
  await connectSam(alex, sam, 'email', 'Willow Hall', 'Saturday at 10:00', privateGoal, privateNote)
  const invitation = alex.getByText(/^Hi Sam, could we visit Willow Hall/)
  const invitationText = await invitation.innerText()
  assert.match(invitationText, /Saturday at 10:00/)
  assert.match(invitationText, /Only I will review your reply. No AI processing\./)
  assert.ok(!invitationText.includes(privateGoal))
  assert.ok(!invitationText.includes(privateNote))
  await capture(alex, 'alex-review-invitation')
  await sam.reload()
  await heading(sam, 'You’re all caught up')
  await click(alex, 'Send invitation')
  await heading(alex, 'Waiting for Sam’s reply')
  await sam.reload()
  await shows(sam, invitationText)
  await excludes(sam, privateGoal, privateNote)
  await sam.getByLabel('Reply', { exact: true }).fill(dateChange)
  await click(sam, 'Send reply')
  await shows(sam, dateChange)
  await capture(sam, 'sam-date-change')
  await click(alex, 'Check for replies')
  await heading(alex, 'Review Sam’s reply')
  await shows(alex, dateChange)
  await alex.getByLabel('Confirmed time', { exact: true }).fill(alternateTime)
  await alex.getByRole('checkbox', { name: /I checked Sam/ }).check()
  await click(alex, 'Prepare confirmation')
  await heading(alex, 'Review the confirmation')
  const confirmation = alex.getByText(/^Thanks, Sam. I confirm our site visit to Willow Hall/)
  const confirmationText = await confirmation.innerText()
  assert.match(confirmationText, new RegExp(alternateTime))
  await sam.reload()
  await shows(sam, dateChange)
  assert.equal(await sam.getByText(confirmationText, { exact: true }).count(), 0)
  await click(alex, 'Send confirmation')
  await heading(alex, 'Visit confirmed')
  await shows(alex, /Venue availability for the event itself remains open/)
  await capture(alex, 'alex-visit-confirmed')
  await sam.reload()
  await shows(sam, confirmationText)
  assert.equal(await sam.getByText(confirmationText, { exact: true }).count(), 1)
  await lee.reload()
  await heading(lee, 'Request from Alex')
  await excludes(lee, privateGoal, dateChange, alternateTime)

  await shows(lee, 'Version 1 active')
  await heading(lee, 'Correct the venue checklist')
  await click(lee, 'Approve step-free check')
  await shows(lee, 'Version 2 active')
  await lee.getByText('Inspect method history', { exact: true }).click()
  await shows(lee, /Lee corrected the venue checklist during a review/)
  await capture(lee, 'lee-method-approved')

  await click(lee, 'Disconnect from Alex')
  await heading(lee, 'Publish a venue-advice offer')
  await click(alex, 'Clear project')
  await startProject(alex, 'Find a venue for an Old Town seed-sharing workshop.', 'Old Town', 18)
  await openRequest(alex, lee)
  await shows(lee, /18 people.*Old Town/)
  await shows(lee, 'Version 2 active')
  await click(lee, 'Evaluate locally')
  await heading(lee, 'Market Studio')
  await shows(lee, 'Verify access before a visit')
  await click(lee, 'Share advice')
  await lee.getByRole('button', { name: 'Revoke advice', exact: true }).waitFor()
  await click(alex, 'Check for advice')
  await shows(alex, 'Verify access before a visit')
  await shows(alex, 'Room capacity notice only')
  await capture(alex, 'alex-method-transfer')

  await alex.getByLabel('Visit time', { exact: true }).fill('Wednesday at 17:00')
  await alex.getByRole('combobox', { name: /^Channel/ }).selectOption('whatsapp')
  await click(alex, 'Draft invitation')
  await connectSam(alex, sam, 'whatsapp', 'Market Studio', 'Wednesday at 17:00', privateGoal, privateNote)
  await shows(alex, /Can you confirm step-free access before we meet\?/)
  await click(alex, 'Send invitation')
  await heading(alex, 'Waiting for Sam’s reply')
  await sam.reload()
  await shows(sam, /Can you confirm step-free access before we meet\?/)
  await sam.getByRole('button', { name: /Venue visit · WhatsApp simulation/ }).waitFor()
  const decline = 'I cannot show the studio this week. Please close the request.'
  await sam.getByLabel('Reply', { exact: true }).fill(decline)
  await click(sam, 'Send reply')
  await shows(sam, decline)
  await click(alex, 'Check for replies')
  await shows(alex, decline)
  await click(sam, 'Disconnect from Alex')
  await shows(sam, /This connection is closed/)
  assert.equal(await sam.getByRole('button', { name: 'Send reply', exact: true }).count(), 0)
  await click(alex, 'Check Sam’s connection')
  await heading(alex, 'Sam ended the connection')
  await click(alex, 'End project')
  await heading(alex, 'Project ended')
  await shows(alex, /Messages already delivered may remain with their recipients/)
  await sam.reload()
  await shows(sam, decline)

  await lee.reload()
  await heading(lee, 'Publish a venue-advice offer')
  assert.equal(await lee.getByRole('heading', { name: 'Request from Alex' }).count(), 0)
  await click(lee, 'Roll back method')
  await shows(lee, 'Version 1 active')
  await click(alex, 'Clear project')
  await startProject(alex, 'Find a venue for a neighborhood mending class.', 'Old Town', 18)
  await openRequest(alex, lee)
  await click(lee, 'Evaluate locally')
  await heading(lee, 'Market Studio')
  await shows(lee, 'Step-free access unverified')
  await shows(lee, 'Suggest a visit')
  await lee.getByText('Inspect method history', { exact: true }).click()
  await shows(lee, /Lee corrected the venue checklist during a review/)
  await capture(lee, 'lee-method-rolled-back')
  await click(lee, 'Decline request')
  await shows(lee, 'You declined this request.')
  await click(alex, 'Check for advice')
  await heading(alex, 'Lee declined the request')
  await shows(alex, /Venue advice and a site visit remain unresolved/)
  assert.equal(await alex.getByRole('button', { name: 'Draft invitation', exact: true }).count(), 0)
  await capture(alex, 'alex-advice-declined')
  await excludes(alex, privateNote)
  await excludes(sam, privateGoal, privateNote, 'Room capacity notice only')

  await click(alex, 'Clear project')
  await reloadView(lee)
  await startProject(alex, 'Find room for a local photo club meeting.', 'North End', 12)
  await inviteLee(alex, lee)
  await click(lee, 'Decline connection')
  await click(alex, 'Check Lee’s connection')
  await heading(alex, 'Lee declined the connection')
  await shows(alex, /The venue request stayed in your workspace/)
  assert.equal(await lee.getByRole('heading', { name: 'Request from Alex' }).count(), 0)
  await click(alex, 'Clear project')

  await startProject(alex, 'Find a space for a community board game day.', 'Riverside', 16)
  await openRequest(alex, lee)
  await click(lee, 'Evaluate locally')
  await heading(lee, 'Willow Hall')
  await click(lee, 'Share advice')
  await lee.getByRole('button', { name: 'Revoke advice', exact: true }).waitFor()
  await click(alex, 'Check for advice')
  await heading(alex, 'Willow Hall')
  await alex.getByLabel('Visit time', { exact: true }).fill('Thursday at 15:15')
  await click(alex, 'Draft invitation')
  const refusedThread = await inviteSam(alex, sam, 'email', 'Thursday at 15:15')
  await click(sam, 'Decline mailbox connection')
  await click(alex, 'Check Sam’s connection')
  await heading(alex, 'Sam declined the connection')
  assert.equal(await alex.getByRole('button', { name: 'Send invitation', exact: true }).count(), 0)
  const refused = await reloadView(sam)
  assert(refused.role === 'c')
  assert.equal(refused.messages.some(message => message.thread === refusedThread), false)
  await click(alex, 'End project')
  await heading(alex, 'Project ended')
  assert.deepEqual(browserErrors, [])
})

test('owners switch named peers without sharing form input, consent or task details', { timeout: 45000 }, async t => {
  const { oak, north } = await localPeers(t, 5200)
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const a = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const b = await browser.newPage()
  for (const page of [a, b]) page.setDefaultTimeout(6000)
  await Promise.all([a.goto(oak.url), b.goto(north.url)])
  async function select(page: Page, name: string) {
    const response = page.waitForResponse(item => item.url().endsWith('/api') &&
      item.request().headers()['planetary-peer'] === name && item.request().method() === 'GET')
    await page.getByLabel('Peer workspace', { exact: true }).selectOption(name)
    assert.ok((await response).ok())
    await page.locator('fieldset.interaction').waitFor()
  }
  const input = a.getByLabel('Goal', { exact: true })
  await input.fill('unsent private draft')
  await select(a, 'south')
  assert.equal(await input.inputValue(), '')
  await select(a, 'north')
  assert.equal(await input.inputValue(), '')
  await select(b, 'oak')
  await b.getByRole('combobox', { name: /What can you check/ }).selectOption('full')
  await click(b, 'Publish offer')
  await startProject(a, privateGoal, 'Riverside', 26)
  await click(a, 'Search for advice')
  await heading(a, 'Connect with north')
  if (process.env.RESONANCE_CHECKOUT) await shows(a, /Matched by a local Resonance index/)
  await click(a, 'Send connection invitation')
  await heading(b, 'Connection invitation from oak')
  await excludes(b, privateGoal, 'Riverside')
  await select(b, 'elm')
  await excludes(b, 'Accept connection', 'Connection invitation from oak')
  await select(b, 'oak')
  await click(b, 'Accept connection')
  await click(a, 'Check north’s connection')
  await heading(a, 'Ask north for venue advice')
  await select(a, 'south')
  await excludes(a, privateGoal, 'Send venue request')
  await select(a, 'north')
  await click(a, 'Send venue request')
  await heading(b, 'Request from oak')
  await shows(b, /Riverside/)
  await select(b, 'elm')
  await excludes(b, 'Riverside', 'Request from oak', privateGoal)
  assert.equal(await a.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
})

if (privateChannel) test('Resonance recovers uncertain delivery, honors a revoked finding and closes offline',
  { timeout: 150000 }, async t => {
    const runtime = await mkdtemp(join(tmpdir(), 'planetary-recovery-'))
    const dir = join(runtime, 'resonance-visit')
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const checkout = process.env.RESONANCE_CHECKOUT!
    let stop = async () => {}
    t.after(async () => {
      await stop()
      await browser.close()
      await rm(runtime, { recursive: true, force: true })
    })
    async function launch() {
      const demo = spawn(process.execPath, ['--experimental-transform-types', '--import', './tests/channel-preload.mjs',
        'scripts/demo.ts', '--channel', checkout, process.env.RESONANCE_DEPENDENCIES || checkout],
      { cwd: repo, env: { ...process.env, PLANETARY_RUNTIME: runtime, PLANETARY_PORT: '4890' },
        stdio: ['ignore', 'pipe', 'pipe'] })
      const exited = new Promise<number | null>(resolve => demo.once('close', resolve))
      stop = async () => { demo.kill(); await exited }
      demo.stderr.resume()
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Local channel startup timeout')), 15000)
        demo.stdout.on('data', chunk => {
          if (String(chunk).includes('Open the private local launcher:')) {
            clearTimeout(timer)
            resolve()
          }
        })
        demo.once('close', () => { clearTimeout(timer); reject(Error('Launcher closed')) })
      })
      const path = pathToFileURL(join(dir, launcherName)).href
      const [alex, lee, sam] = await Promise.all(['Alex · Organize a visit', 'Lee · Offer venue advice',
        'Sam · Open test mail'].map(name => openPerspective(browser, path, name)))
      return { alex, lee, sam, exited }
    }
    let trial = await launch()
    async function lose(name: string, marker: string) {
      await writeFile(join(dir, marker), '', { flag: 'wx' })
      await trial.alex.getByRole('button', { name, exact: true }).click()
      assert.equal(await trial.exited, 1)
      await assert.rejects(access(join(dir, marker)))
      for (const page of [trial.alex, trial.lee, trial.sam]) await page.context().close()
      trial = await launch()
    }
    await startProject(trial.alex, privateGoal, 'Riverside', 24)
    await inviteLee(trial.alex, trial.lee)
    await click(trial.lee, 'Accept connection')
    await click(trial.alex, 'Check Lee’s connection')
    await lose('Send venue request', 'task')
    await heading(trial.alex, 'Delivery uncertain')
    await capture(trial.alex, 'resonance-uncertain')
    await shows(trial.alex, 'Verification needed')
    const before = await reloadView(trial.lee)
    assert.ok(before.role === 'b' && before.request && !before.draft)
    await click(trial.alex, 'Verify channel')
    await click(trial.alex, 'Check request receipt')
    await heading(trial.alex, 'Waiting for Lee’s advice')
    assert.deepEqual(await reloadView(trial.lee), before)
    await click(trial.lee, 'Evaluate locally')
    await click(trial.lee, 'Share advice')
    await click(trial.alex, 'Check for advice')
    await trial.alex.getByLabel('Visit time', { exact: true }).fill('Saturday morning')
    await click(trial.alex, 'Draft invitation')
    await connectSam(trial.alex, trial.sam, 'email', 'Willow Hall', privateGoal)
    await lose('Send invitation', 'mail')
    await heading(trial.alex, 'Mailbox delivery uncertain')
    await click(trial.alex, 'Check delivery receipt')
    await heading(trial.alex, 'Waiting for Sam’s reply')
    await trial.sam.getByLabel('Reply', { exact: true }).fill('Saturday at ten works.')
    await click(trial.sam, 'Send reply')
    await click(trial.alex, 'Check for replies')
    await trial.alex.getByLabel('Confirmed time', { exact: true }).fill('Saturday at ten')
    await trial.alex.getByRole('checkbox', { name: /I checked Sam/ }).check()
    await click(trial.alex, 'Prepare confirmation')
    await lose('Send confirmation', 'confirm')
    await click(trial.alex, 'Check delivery receipt')
    await heading(trial.alex, 'Visit confirmed')
    const inbox = await reloadView(trial.sam)
    assert.ok(inbox.role === 'c' && inbox.messages.length === 3 && new Set(inbox.messages.map(m => m.id)).size === 3)
    await excludes(trial.lee, 'Saturday at ten', privateGoal)
    await click(trial.alex, 'Clear project')
    await heading(trial.lee, 'Publish a venue-advice offer')
    const { alex, lee, sam } = trial
    await startProject(alex, privateGoal, 'Riverside', 15)
    await openRequest(alex, lee)
    await click(lee, 'Evaluate locally')
    await click(lee, 'Share advice')
    await click(alex, 'Check for advice')
    await alex.getByLabel('Visit time', { exact: true }).fill('Wednesday at noon')
    await click(alex, 'Draft invitation')
    await connectSam(alex, sam, 'email', 'Wednesday at noon')
    await click(lee, 'Revoke advice')
    await click(alex, 'Send invitation')
    await heading(alex, 'Lee withdrew the advice')
    const after = await reloadView(sam)
    assert.ok(after.role === 'c' && after.messages.length === 3)
    await excludes(sam, 'Wednesday at noon')
    await click(alex, 'Clear project')
    await heading(lee, 'Publish a venue-advice offer')
    await startProject(alex, privateGoal, 'Riverside', 22)
    await openRequest(alex, lee)
    await writeFile(join(dir, 'offline'), '')
    await alex.getByText('Cancel this project', { exact: true }).click()
    await click(alex, 'Cancel project')
    await heading(alex, 'Project canceled')
    await shows(alex, 'Stopped locally')
    await unlink(join(dir, 'offline'))
    await click(alex, 'Retry withdrawal')
    await heading(lee, 'Publish a venue-advice offer')
    const retired = await reloadView(lee)
    assert.ok(retired.role === 'b' && !retired.request && !retired.draft)
    await click(alex, 'Clear project')
    await startProject(alex, privateGoal, 'Riverside', 8)
    await lee.getByRole('combobox', { name: /What can you check/ }).selectOption('full')
    await click(lee, 'Publish offer')
    await click(alex, 'Search for advice')
    await click(alex, 'Request private channel')
    await heading(lee, 'Private channel request')
    await click(lee, 'Pass and withdraw')
    await heading(lee, 'Publish a venue-advice offer')
    await click(alex, 'Check channel')
    await heading(alex, 'Waiting for channel approval')
    await excludes(alex, 'Send venue request', 'Send connection invitation')
    await alex.getByText('Cancel this project', { exact: true }).click()
    await click(alex, 'Cancel project')
    await heading(alex, 'Project canceled')
    await shows(alex, 'Channel closed')
    await stop()
    for (const entry of await readdir(join(dir, 'relay'), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const bytes = await readFile(join(entry.parentPath, entry.name))
      for (const marker of [privateGoal, privateNote, 'Riverside', 'Willow Hall', 'Saturday at ten']) {
        assert.ok(!bytes.includes(marker), 'Synthetic marker in relay persistence')
      }
    }
  })
