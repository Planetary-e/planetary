// The desktop returns opaque search hits. No access to another profile's
// original, task channel or on-disk files is needed for discovery.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { textDiscovery, type Encoder } from './text-discovery.ts'
import { pairedDiscovery } from './relevance.ts'

function publication(value: unknown): value is string {
  return typeof value === 'string' && /^pub_[A-Za-z0-9_-]{43}$/.test(value)
}

function record(value: unknown): asserts value is Record<string, unknown> {
  assert(value && typeof value === 'object' && !Array.isArray(value), 'Expected a desktop response object')
}

export function checkedHits(response: unknown) {
  record(response)
  assert(Object.keys(response).sort().join() === 'rejectedRoutes,results', 'Unexpected search fields')
  assert(Array.isArray(response.rejectedRoutes) && response.rejectedRoutes.length === 0,
    'Desktop reported an incomplete route')
  assert(Array.isArray(response.results) && response.results.length <= 10, 'Invalid search response')
  const ids = new Set()
  let previous = 1
  return response.results.map((hit: unknown) => {
    record(hit)
    assert(Object.keys(hit).sort().join() === 'itemType,publicationId,similarity',
      'Unexpected disclosure in a desktop hit')
    const { publicationId, similarity, itemType } = hit
    assert(publication(publicationId) && !ids.has(publicationId),
      'Invalid or duplicate publication ID')
    assert(itemType === 'offer' && typeof similarity === 'number' && Number.isFinite(similarity) && similarity >= 0.65 &&
      similarity <= previous, 'Unexpected desktop type, threshold or rank')
    previous = similarity
    ids.add(publicationId)
    return { publicationId, similarity }
  })
}

async function desktopProfile(port: number) {
  assert(Number.isInteger(port) && port > 0 && port <= 65535)
  const base = 'http://127.0.0.1:' + port
  let token: string | undefined
  async function request(operation: string, path: string, body?: object, method = 'POST'): Promise<unknown> {
    const response = await fetch(base + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      body: body && JSON.stringify(body)
    })
    // Never interpolate a response body, token, identity or item ID in an error.
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(operation + ' HTTP ' + response.status)
    }
    try { return await response.json() }
    catch { throw Error(operation + ' returned invalid JSON') }
  }
  const password = randomBytes(32).toString('hex')
  const initialized = await request('initialize', '/api/init', { password })
  record(initialized)
  const did = initialized.did
  assert(typeof did === 'string' && did)
  async function unlock() {
    const unlocked = await request('unlock', '/api/unlock', { password })
    record(unlocked)
    assert(did === unlocked.did)
    assert(typeof unlocked.token === 'string' && /^[0-9a-f]{64}$/.test(unlocked.token))
    token = unlocked.token
  }
  await unlock()
  async function rejected(target: number, probe: string) {
    const res = await fetch('http://127.0.0.1:' + target + '/api/items', {
      headers: { authorization: 'Bearer ' + probe }, redirect: 'error', signal: AbortSignal.timeout(5000)
    })
    await res.body?.cancel()
    return res.status === 401
  }
  return {
    did,
    async hasEmptyInventory() {
      const items = await request('inventory', '/api/items', undefined, 'GET')
      return Array.isArray(items) && !items.length
    },
    async checkIsolation(otherPort: number) {
      const probe = token
      assert(probe && await rejected(otherPort, probe), 'Cross-profile authentication succeeded')
      await unlock()
      assert(token !== probe && await rejected(port, probe), 'Probe token remained valid')
    },
    async publishCapability(text: string, type: 'need' | 'offer' = 'offer') {
      const item = await request('publish', '/api/items', { type, text, privacy: 'medium' })
      record(item)
      assert(item.status === 'published' && publication(item.id) &&
        item.dims === 768, 'Expected a published 768-dimensional desktop item')
      return item.id
    },
    async retrieveCandidates(text: string) {
      return checkedHits(await request('search', '/api/search', { type: 'need', text }))
    },
    async withdrawCapability(id: string) {
      assert(publication(id))
      const result = await request('withdraw', '/api/items/' + encodeURIComponent(id), undefined, 'DELETE')
      record(result)
      assert(result.withdrawn === true && result.propagationPending === false && !result.conflict,
        'Withdrawal is still pending')
    }
  }
}

// Only for two fresh test servers controlled by this process. Drop the probe
// methods and identity before passing either adapter to the experiment.
async function isolatedProfiles(ownerPort: number, requesterPort: number) {
  assert(!process.execArgv.includes('--use-env-proxy') &&
    !process.env.NODE_OPTIONS?.includes('--use-env-proxy') && process.env.NODE_USE_ENV_PROXY !== '1',
    'Disable environment proxy routing for the local desktop check')
  const { did: first, checkIsolation: checkOwner, ...owner } = await desktopProfile(ownerPort)
  const { did: second, checkIsolation: checkRequester, ...requester } = await desktopProfile(requesterPort)
  assert(first !== second, 'Expected distinct desktop identities')
  await checkOwner(requesterPort)
  await checkRequester(ownerPort)
  assert(await owner.hasEmptyInventory() && await requester.hasEmptyInventory(), 'Profiles must start empty')
  return { owner, requester }
}

export async function textDesktopPair(ownerPort: number, requesterPort: number, encoder: Encoder,
  onSearch?: () => void, ranking: 'baseline' | 'constraints' = 'baseline') {
  const { owner, requester } = await isolatedProfiles(ownerPort, requesterPort)
  return textDiscovery({
    publishCapability: owner.publishCapability, withdrawCapability: owner.withdrawCapability,
    retrieveCandidates(text) { onSearch?.(); return requester.retrieveCandidates(text) }
  }, encoder, Date.now, undefined, ranking)
}

export async function desktopPair(ownerPort: number, requesterPort: number,
  observe?: Parameters<typeof pairedDiscovery>[2]) {
  const { owner, requester } = await isolatedProfiles(ownerPort, requesterPort)
  const pair = pairedDiscovery(owner, requester.retrieveCandidates, observe)
  return {
    owner: pair.owner,
    requester: { discoverCollaborators: pair.discoverCollaborators, hasEmptyInventory: requester.hasEmptyInventory },
    // The test driver needs raw opaque results for expiry, transport and outage controls.
    probe: requester.retrieveCandidates
  }
}
