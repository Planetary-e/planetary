import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const frozen = {
  a: 'bf9e5c4f62b6b84356fbd49422a0cd386e67b09415243d7d4519ce2513ae00b8',
  b: '145686fc959f8623eb99a0a80814bd36f5a01f67dde1bf4fabe2ddba945646a7',
  c: 'f8c4beca8f346b5e9a5a4c43405ae79151ebc1ebefab88b7ef0fbe09f644a04e'
}

export function blindBanks(prior) {
  const seen = new Set()
  function unique(text) {
    assert(typeof text === 'string' && text.length <= 500 && text.trim() && !/[\x00-\x1f]/.test(text))
    const normalized = text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    assert(!seen.has(normalized), 'Repeated benchmark input')
    seen.add(normalized)
  }
  for (const { offers, needs } of prior) {
    for (const text of new Set([...offers, ...needs.map(n => n.text)])) unique(text)
  }
  return Object.entries(frozen).map(([name, digest]) => {
    const bytes = readFileSync(new URL('../benchmarks/fixtures/blind-' + name + '.json', import.meta.url))
    assert(createHash('sha256').update(bytes).digest('hex') === digest, 'Frozen bank digest mismatch')
    const { offers, needs } = JSON.parse(bytes)
    assert(offers.length === 48 && needs.length === 100)
    offers.forEach(unique)
    for (const { text, expected } of needs) {
      unique(text)
      assert(Array.isArray(expected) && expected.every(id => Number.isInteger(id) && id >= 0 && id < offers.length))
      assert(new Set(expected).size === expected.length)
    }
    return { name, digest, offers, needs }
  })
}
