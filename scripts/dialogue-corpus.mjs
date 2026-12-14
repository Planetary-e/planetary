import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { blindBanks } from './text-corpus.mjs'
import { frozenHoldout } from './relevance-evaluation.mjs'
import { texts } from './local-model.mjs'

const frozen = {
  a: '24492dad508edf3a0adc771651b34c2f18537fcc3e1bc1a2a040b42f3da5c2eb',
  b: '19421096a1abbf689d9d3d8e3be1d38696040b1938372ddb8135f472d8d8faca',
  c: '9e6686f63ac120bd2a3b3d5aa85d5de600de76efe7e4a8ed964deb74f1eb697a'
}

export function dialogueBanks() {
  return checkedBanks('dialogue', frozen, 64, 200, 160, 170, [])
}

export function checkedBanks(prefix, digests, offerCount, requestCount, minUnique, maxUnique, previous) {
  const prior = frozenHoldout()
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const seen = new Set([...Object.values(texts),
    ...previous.flatMap(b => [...b.offers, ...b.needs.flatMap(n => [n.text, n.reply])]), ...prior.offers.map(o => o.text),
    ...prior.needs.map(n => n.text), ...blindBanks([]).flatMap(b =>
      [...b.offers, ...b.needs.map(n => n.text)])].map(normalize))
  function unique(s) {
    assert(typeof s === 'string' && s.length <= 500 && s.trim() && !/[\x00-\x1f]/.test(s))
    const key = normalize(s)
    assert(key && !seen.has(key), 'Repeated benchmark input')
    seen.add(key)
  }
  return Object.entries(digests).map(([name, digest]) => {
    const bytes = readFileSync(new URL('../benchmarks/fixtures/' + prefix + '-' + name + '.json', import.meta.url))
    assert(createHash('sha256').update(bytes).digest('hex') === digest, 'Frozen bank digest mismatch')
    const { offers, needs } = JSON.parse(bytes)
    assert(offers.length === offerCount && needs.length === requestCount)
    offers.forEach(unique)
    const groups = Map.groupBy(needs, n => n.text)
    assert(groups.size >= minUnique && groups.size <= maxUnique)
    for (const [opening, requests] of groups) {
      unique(opening)
      assert(requests.length <= 2)
      const labels = new Set()
      for (const { reply, expected } of requests) {
        unique(reply)
        assert(Array.isArray(expected))
        for (const id of expected) {
          assert(Number.isInteger(id) && id >= 0 && id < offers.length && !labels.has(id))
          labels.add(id)
        }
      }
      if (requests.length === 2) assert(labels.size > 0)
    }
    return { name, digest, offers, needs }
  })
}
