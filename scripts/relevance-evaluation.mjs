import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export function frozenHoldout() {
  const bytes = readFileSync(new URL('../benchmarks/fixtures/discovery-holdout.json', import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '7c12ec0c76b47580b2601666fa59c5c08621c12981f557d8247ce735565a9c2c',
    'The frozen evaluation inputs changed')
  return JSON.parse(bytes)
}

export function score(rows, arm) {
  let tp = 0, fp = 0, fn = 0, empty = 0, abstained = 0
  for (const row of rows) {
    const found = row[arm]
    const correct = found.filter(index => row.expected.includes(index)).length
    tp += correct
    fp += found.length - correct
    fn += row.expected.length - correct
    if (!row.expected.length) {
      empty++
      if (!found.length) abstained++
    }
  }
  return { tp, fp, fn, precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null, empty, abstained }
}

export function comparison(rows) {
  const raw = score(rows, 'raw'), filtered = score(rows, 'filtered')
  return { raw, filtered, retrievalMisses: raw.fn, filteringLosses: filtered.fn - raw.fn, rows }
}

export async function publish(owner, { text, skills, excludes, modes, available }) {
  // Synthetic operator action for this pair only. No expected labels here.
  return owner.publishCapability(text, 'offer', {
    approved: true, expires: Date.now() + 600000, capability: { skills, excludes, modes, available }
  })
}

export async function evaluateHoldout(dataset, owner, compare, nextWindow) {
  const ids = [], rows = []
  for (const offer of dataset.offers) ids.push(await publish(owner, offer))
  assert.equal(new Set(ids).size, dataset.offers.length)
  for (const { text, requires, mode, expected } of dataset.needs) {
    const { raw, filtered } = await compare(text, { requires, mode })
    const indexes = hits => hits.map(hit => ids.indexOf(hit.publicationId))
    const row = { raw: indexes(raw), filtered: indexes(filtered), expected }
    assert(!row.raw.includes(-1) && expected.every(i => Number.isInteger(i) && i >= 0 && i < ids.length))
    assert.equal(new Set(expected).size, expected.length)
    rows.push(row)
  }
  await nextWindow()
  for (const id of ids) await owner.withdrawCapability(id)
  const report = comparison(rows)
  const { raw, filtered } = report
  return { ...report, passed: filtered.fp < raw.fp && filtered.tp > 0 &&
    !report.filteringLosses && filtered.empty > 0 && filtered.abstained === filtered.empty }
}
