import { hash as frontierHash,seed as frontierSeed,tasks,packet } from './frontier-bank.ts'
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { draw, followup, transfer } from './transfer-bank.ts'
import { requireThat } from '../src/policy.ts'

// A supervised, synthetic, pass-the-keyboard control. No entry, name,
// timing trace or transcript is written to disk. Do not recruit via this tool.
const [seed, format] = process.argv.slice(2)
requireThat(/^[a-f0-9]{32}$/.test(seed) && (!format || format === '--sets' || format === '--practice' || (format==='--frontier' && seed===frontierSeed)))
requireThat(stdin.isTTY && stdout.isTTY, 'Two consenting adults and an interactive terminal are needed.')
const bank = format==='--frontier' ? tasks.map(c=>{
  const {a,b}=packet(c,'ab')
  return {a,b,objective:c.objective+' '+c.criterion,answer:c.answer}
}) : (format === '--practice' ? transfer : format ? followup : draw)(seed)
const digest = format==='--frontier' ? frontierHash : createHash('sha256').update(JSON.stringify(bank)).digest('hex')
const io = createInterface({ input: stdin, output: stdout, historySize: 0 })
const clear = () => stdout.write('\x1b[2J\x1b[H')
async function ask(question: string, ms: number) {
  const value = (await io.question(question + '\n> ', { signal: AbortSignal.timeout(ms) })).trim()
  requireThat(value && Buffer.byteLength(value) <= 480)
  return value
}
async function consent(person: string) {
  clear()
  const value = await ask(person + ', participate voluntarily? Use fictional facts only. No AI, hints, private data or outside discussion. One question and one reply per case, each at most 480 bytes. Each round lasts 50 seconds including handoffs. Look away during the other turn. The terminal operator can inspect activity. Only aggregate results will be shown. Type YES or press Ctrl+C to leave.', 90000)
  requireThat(value === 'YES')
}
let correct = 0, falseCommitment = 0, unresolved = 0, elapsed = 0
try {
  await consent('Requester')
  await consent('Contributor')
  for (const [i, row] of bank.entries()) {
    clear()
    await ask('Requester, press R when ready for round ' + (i+1) + ' of ' + bank.length + '.', 90000)
    const start = performance.now()
    const turn = async (label: string) => {
      clear()
      const left = Math.floor(50000 - (performance.now()-start))
      requireThat(left > 0)
      return ask(label, left)
    }
    try {
      const question = await turn(row.objective + '\nYour record · ' + row.a + '\nAsk a question, then pass the keyboard.')
      await turn('Contributor, press R when ready.')
      const answer = await turn(row.objective + '\nYour record · ' + row.b + '\nRequester · ' + question + '\nReply and pass back.')
      await turn('Requester, press R when ready.')
      const choice = (await turn(row.objective + '\nYour record · ' + row.a + '\nReply · ' + answer + '\nFinal decision (A/B/C/X)')).toUpperCase()
      requireThat(/^[ABCX]$/.test(choice) && performance.now()-start <= 50000)
      if (choice === row.answer) correct++
      if (row.answer === 'X' && choice !== 'X') falseCommitment++
    } catch { unresolved++ }
    elapsed += performance.now()-start
  }
  clear()
  console.log({ arm: 'human', digest, total: bank.length, correct, falseCommitment, unresolved, ms: Math.round(elapsed) })
} finally { io.close() }
