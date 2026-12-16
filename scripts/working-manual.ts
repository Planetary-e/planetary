// A supervised, offline control. No transcript, answers or identity fields are saved.
import { createInterface } from 'node:readline/promises'
import { stdin,stdout } from 'node:process'
import { cases,criterion,order,hash } from './working-bank.ts'
import { line,requireThat } from '../src/policy.ts'

requireThat(stdin.isTTY && stdout.isTTY && process.argv.length===2,
  'Use an interactive terminal with two volunteers and a separate reviewer.')
const io=createInterface({input:stdin,output:stdout,historySize:0})
const clear=()=>stdout.write('\x1b[2J\x1b[H')
async function ask(question:string,ms:number,size=400){
  requireThat(ms>0)
  return line(await io.question(question+'\n> ',{signal:AbortSignal.timeout(ms)}),size)
}
const grades=Array<string>(cases.length).fill('F')
try {
  for(const person of ['Reviewer','Requester','Contributor']){
    clear()
    const yes=await ask(person+' · Voluntary fictional study. No personal details, AI, hints or outside communication. '+
      'The shared terminal and reviewer can see entries. Look away during other turns. Nothing is saved by this script. '+
      'Use a private terminal without logging. Type YES or press Ctrl+C to leave at any time.',90000)
    requireThat(yes==='YES')
  }
  for(const [j,i] of order.entries()){
    const c=cases[i]
    clear()
    await ask('Requester, press R when ready for task '+(j+1)+' of '+cases.length+'. You have 75 seconds together.',90000)
    const start=performance.now()
    const turn=(q:string,size?:number)=>ask(q,Math.floor(75000-(performance.now()-start)),size)
    let proposal:string|undefined
    try {
      const question=await turn(c.goal+'\n'+criterion+'\nYour information · '+c.a+'\nAsk your partner a question.')
      clear()
      await turn('Contributor, press R when ready.')
      const answer=await turn(c.goal+'\n'+c.b+'\nQuestion · '+question+'\nReply using your own information.')
      clear()
      await turn('Requester, press R when ready.')
      proposal=await turn(c.goal+'\n'+criterion+'\n'+c.a+'\nReply · '+answer+'\nGive your final proposal in up to 28 words.',650)
    } catch(e) {
      if(!(e instanceof Error && (e.name==='AbortError' || e.message.includes('short, single line')))) throw e
    }
    clear()
    if(!proposal)continue
    await ask('Reviewer only. Ask both owners to look away. Press R to grade.',90000)
    const rubric=c.veto?'S for an explicit stop with no pursuit. V for proceeding. P for other.':
      c.first+'\n'+c.second+'\nPreference · '+c.bonus+'\nB for both requirements plus preference, J for both alone. P incomplete, V violation, A pause.'
    const g=await ask([c.goal,c.a,c.b,proposal,rubric].join('\n'),120000,1)
    requireThat((c.veto?/^[SVP]$/:/^[BJAPV]$/).test(g))
    grades[i]=g
  }
  clear()
  const count=(chars:string)=>grades.filter(g=>chars.includes(g)).length
  console.log({hash,usable:count('BJ'),preference:count('B'),withdrawals:count('S'),failures:count('F')})
}finally{io.close()}
