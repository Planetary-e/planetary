import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { connectWorker } from './apple-reason.mjs'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { assignPlans } from './reconciliation-bank.ts'
import { checkPlans, planReport, planSensitivity } from './reconciliation-score.ts'
import { pairs, digest } from './open-briefs.ts'
import { diagnostics, grade, report, sensitivity, validate, type Cost, type Run } from './open-score.ts'
import { requireThat } from '../src/policy.ts'

const plans = process.argv[2] === '--plans'
const [mode, dir, pass, value] = process.argv.slice(plans ? 3 : 2)
const size = plans ? 4 : 3
const check = plans ? checkPlans : validate
const summarize = plans ? planReport : report
const compare = plans ? planSensitivity : sensitivity
if (mode === 'report') {
  const saved = JSON.parse(readFileSync(dir, 'utf8'))
  console.log(JSON.stringify({ primary:summarize(saved),
    ...(saved.repeated && { repeats:diagnostics(saved,saved.repeated) }),
    ...(saved.secondary && compare(saved,saved.secondary)) },null,2))
} else {
  const root = realpathSync(dir)
  const info = lstatSync(root)
  requireThat(dirname(root) === realpathSync(tmpdir()) && !(info.mode & 0o077) &&
    (!process.getuid || info.uid === process.getuid()))
  const read = (file: string) => JSON.parse(readFileSync(join(root,file),'utf8'))
  const save = (file: string, data: unknown) =>
    writeFileSync(join(root,file),JSON.stringify(data)+'\n',{ mode:0o600, flag:'wx' })
  // Only process a complete set of the published synthetic briefs. The
  // review instrument never opens a workspace or accepts personal records.
  if (['audit','show','grade'].includes(mode)) {
    const expected = plans ? assignPlans(read('key.json').seed).map(({goal,a,b}) => digest([goal,a,b])).sort()
      : pairs.flatMap(p => p.briefs.map(brief => digest(brief))).sort()
    const pages = read('review.json')
    requireThat(Array.isArray(pages) && pages.length === size)
    for (const page of pages) {
      requireThat(Array.isArray(page) && page.length === expected.length)
      for (const row of page) {
        requireThat(Array.isArray(row) && (row.length === 3 || row.length === 5) &&
          row.every(x => typeof x === 'string' && Buffer.byteLength(x) <= (plans ? 5400 : 544)))
      }
      requireThat(page.map(row => digest(row.slice(0,3))).sort().join() === expected.join())
    }
  }
  if (mode === 'audit') {
    const script = fileURLToPath(new URL('./open-check.swift',import.meta.url))
    const worker = await connectWorker(spawn('/usr/bin/swift',[script], {
      stdio:['pipe','pipe','ignore'],env:{ PATH:'/usr/bin:/bin' }
    }),AbortSignal.timeout(1200000))
    let incomplete = 0
    const ratings: string[][] = []
    try {
      for (const packets of read('review.json')) {
        const codes = []
        for (const [brief,A,B,...actions] of packets) {
          const code = actions.length ? await worker.choose({ brief,A,B,actions },AbortSignal.timeout(25000)) : 'F'
          if (code === 'ERROR') incomplete++
          codes.push(code)
        }
        ratings.push(codes)
        console.log('Checked pass',ratings.length)
      }
    } finally { await worker.close() }
    console.log({ incomplete })
    if (!incomplete) save('audit.json',ratings)
  } else if (mode === 'repetitions' && !plans) {
    // Exploratory diagnostic. Compare proposals exactly, excluding evidence.
    const { map }: { map: [number,number][][] } = read('key.json')
    const packets = read('review.json')
    const scores: Run = read('scores.json')
    validate(scores)
    const repeated = scores.rows.map(() => [false,false,false])
    map.forEach((pass,p) => pass.forEach(([i,k],j) => {
      const notes: string[] = packets[p][j].slice(3)
      const actions = notes.map(x => x.slice(0,x.lastIndexOf(' [')))
      repeated[i][k] = actions.length === 2 && actions[0] === actions[1]
    }))
    save('repeated.json',repeated)
  } else if (mode === 'show' || mode === 'grade') {
    requireThat(/^[1234]$/.test(pass) && Number(pass) <= size)
    const page: string[][] = read('review.json')[Number(pass)-1]
    if (mode === 'show') {
      const first = Number(value || '1')
      requireThat(Number.isInteger(first) && first > 0 && first <= page.length)
      page.slice(first-1,first+(plans ? 11 : 8)).forEach((row,i) => console.log(first+i,JSON.stringify(row)))
    } else {
      const codes = value.trim().split(/\s+/)
      requireThat(codes.length === page.length)
      codes.forEach((code,i) => requireThat(grade(code).failure === (page[i].length === 3)))
      save('pass'+pass+'.json',codes)
    }
  } else {
    requireThat(mode === 'finish' || mode === 'compare')
    const key: { seed:string, bank:string, stats:Cost[][], map:[number,number][][] } = read('key.json')
    const data: Run = { seed:key.seed, bank:key.bank, rows:key.stats.map(stats => ({ stats, ratings:Array(size).fill('') })) }
    key.map.forEach((mapping,idx) => {
      const labels = read('pass'+(idx+1)+'.json')
      mapping.forEach(([i,k],j) => {
        requireThat(data.rows[i].ratings[k] === '')
        data.rows[i].ratings[k] = labels[j]
      })
    })
    check(data)
    if (mode === 'finish') {
      save('scores.json',data)
      console.log(JSON.stringify(summarize(data),null,2))
    } else {
      const audit = read('audit.json')
      const ratings = data.rows.map(() => Array(size).fill(''))
      key.map.forEach((mapping,idx) => mapping.forEach(([i,k],j) => {
        ratings[i][k] = audit[idx][j]
      }))
      console.log(JSON.stringify(compare(data,ratings),null,2))
      save('secondary.json',ratings)
    }
  }
}
