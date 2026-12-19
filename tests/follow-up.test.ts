import { gemmaId } from '../src/effort.ts'
import { readFileSync } from 'node:fs'
import { solve } from '../src/arithmetic.ts'
import { interpret } from '../src/quantities.ts'
import { report, compare } from '../scripts/clarification-score.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { applyMessage, decide, inputs, projectMessage, type Work } from '../src/collaboration.ts'
import { workAgent } from '../src/work-api.ts'
import { suggestQuestion } from '../src/question.ts'
import { prompt } from '../src/reason.ts'
import { exchange } from '../scripts/study-owners.ts'
import { bank, feasible, freshBank } from '../scripts/clarification-bank.ts'

const ask = { action:'clarifyWork', text:'How many seats?', model:false } as const
const reply = { action:'answerWork', text:'Six', source:'Register', model:true } as const
const verdict = { action:'reviewWork', accept:true, reason:'Owner verified' } as const
const open = () => exchange('PRIVATE GOAL',{ proposal:'A room',evidence:'Public schedule' },
  'PRIVATE CRITERION','Which room?')
const now = Date.now

test('follow-up messages disclose only approved fields, once, on the same live task', () => {
  const {a,b} = open()
  const expiry = a.expires, nonce = randomUUID()
  assert.throws(() => decide(b,'b',ask,now()))
  assert.throws(() => decide(b,'b',reply,now()))
  assert.throws(() => decide(a,'a',{ ...ask,text:'á'.repeat(121) },now()))
  assert.equal(decide(a,'a',ask,now()),'clarification')
  assert.throws(() => decide(a,'a',ask,now()))
  assert.throws(() => decide(a,'a',verdict,now()))
  const message = projectMessage(a,'a','clarification',nonce,now())
  assert.doesNotMatch(JSON.stringify(message),/PRIVATE|Which room|schedule|Register/)
  for (const extra of [{task:randomUUID()},{invitation:randomUUID()},{offer:randomUUID()},
    {follow:'bad'},{extra:1},{question:{ text:'?', model:true, extra:1 }}]) {
    assert.throws(() => applyMessage(b,'b',{...message,...extra},now()))
  }
  assert.throws(() => applyMessage(b,'b',message,b.expires))
  applyMessage(b,'b',message,now())
  assert.throws(() => applyMessage(b,'b',message,now()))
  assert.throws(() => inputs(b,'b','contribute',now()))
  assert.throws(() => inputs(a,'a','combine',now()))
  assert.throws(() => decide(b,'b',{ ...reply,source:'x'.repeat(81) },now()))
  assert.equal(decide(b,'b',reply,now()),'clarified')
  assert.throws(() => decide(b,'b',reply,now()))
  const result = projectMessage(b,'b','clarified',nonce,now())
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|room|schedule|seats/)
  assert.throws(() => projectMessage(b,'b','result',nonce,now()))
  for (const changed of [{follow:randomUUID()},{task:randomUUID()},{answer:{...reply}},{ttl:1000}]) {
    assert.throws(() => applyMessage(a,'a',{...result,...changed},now()))
  }
  applyMessage(a,'a',result,now())
  assert.throws(() => applyMessage(a,'a',result,now()))
  assert.throws(() => inputs(a,'a','gap',now()))
  assert.throws(() => inputs(a,'a','check',now()))
  const data = JSON.parse(prompt('combine',inputs(a,'a','combine',now())).data)
  assert.deepEqual(data.clarification,{question:ask.text,answer:'Six',source:'Register'})
  assert.equal(a.expires,expiry)
  decide(a,'a',verdict,now())
  assert.throws(() => decide(a,'a',ask,now()))
  assert.throws(() => inputs(a,'a','combine',now()))
})

test('declining is terminal for the question and leaves a manual decision available', () => {
  const {a,b,send} = open()
  send('a',{...ask,model:true})
  assert.deepEqual(inputs(b,'b','contribute',now()),{objective:ask.text,knowledge:[]})
  send('b',{action:'declineClarification'})
  assert.equal(a.clarification?.answer,null)
  assert.equal(a.response?.text,'A room')
  assert.deepEqual(inputs(a,'a','combine',now()).clarification,{question:ask.text,declined:true})
  assert.throws(() => decide(a,'a',ask,now()))
  assert.throws(() => decide(b,'b',reply,now()))
  decide(a,'a',{...verdict,accept:false},now())
  assert.equal(a.outcome,'rejected')
})

test('neither approval can override a manual-only answer, expiry or withdrawal', () => {
  for (const original of [true,false]) {
    const {a,send} = open()
    a.response!.model = original?gemmaId:false
    send('a',ask)
    send('b',{...reply,model:!original})
    assert.throws(() => inputs(a,'a','combine',now()))
    assert.throws(() => decide(a,'a',verdict,a.expires))
    decide(a,'a',verdict,now())
  }
  const {a,b,send} = open()
  send('a',ask)
  decide(b,'b',reply,now())
  const message = projectMessage(b,'b','clarified',randomUUID(),now())
  const closed:Work = {...a,closed:'withdrawn'}
  assert.throws(() => applyMessage(closed,'a',message,now()))
  assert.throws(() => applyMessage(a,'a',message,a.expires))
  assert.throws(() => projectMessage({...b,closed:'withdrawn'},'b','clarified',randomUUID(),now()))
  assert.throws(() => projectMessage(b,'b','clarified',randomUUID(),b.expires))
})

test('a model question cannot access a private goal, notes, lessons or issue a command', async () => {
  const {a} = open()
  const input = inputs(a,'a','gap',now())
  assert.equal(input.objective,'Which room?')
  const worker = (result:object) => ({ choose:async (job:any) => {
    assert.deepEqual(JSON.parse(job.data),{request:'Which room?',reply:'A room Evidence: Public schedule'})
    return JSON.stringify(result)
  } })
  const context = {...input,knowledge:['PRIVATE NOTE'],method:'PRIVATE METHOD',relationship:'PRIVATE HISTORY'}
  const signal = AbortSignal.timeout(1000)
  const value = {missing:true,question:ask.text}
  assert.equal(await suggestQuestion(worker(value),context,signal),ask.text)
  assert.equal(await suggestQuestion(worker({...value,missing:false}),context,signal),null)
  for (const extra of [{action:'clarifyWork'},{question:'x'.repeat(241)},{missing:1}]) {
    await assert.rejects(suggestQuestion(worker({...value,...extra}),context,signal))
  }
  assert(!a.clarification)
  const db = new DatabaseSync(':memory:')
  const agent = workAgent('a',db,'pair',()=>randomBytes(32),()=>({work:a,revision:1}),
    ()=>{throw Error('Unexpected read')},()=>true)
  const cmd = {action:'reason',task:'gap',book:0,ids:[],lessons:[],approved:true,options:false}
  for (const change of [{ids:[randomUUID()]},{lessons:[randomUUID()]},{options:true},{approved:false}]) {
    await assert.rejects(agent({...cmd,...change},1,signal),/unavailable/)
  }
  a.response!.model = false
  await assert.rejects(agent(cmd,1,signal),/unavailable/)
  db.close()
})

for (const draw of [bank,freshBank]) test(draw.name+' has disjoint twin solutions with identical initial disclosures', () => {
  const rows = draw('be'.repeat(16))
  assert.equal(rows.length,72)
  for (let group=0;group<24;group++) {
    const [x,y] = rows.filter(r=>r.group===group && r.mode==='missing')
    assert.deepEqual([x.offer,x.request,x.note],[y.offer,y.request,y.note])
    assert.notEqual(x.fact,y.fact)
    let solutionsX=0,solutionsY=0
    for (let a=1;a<=120;a++) for (let b=1;b<=120;b++) {
      const first=feasible(x,a,b),second=feasible(y,a,b)
      assert(!(first && second))
      solutionsX+=Number(first)
      solutionsY+=Number(second)
    }
    assert.equal(solutionsX,1)
    assert.equal(solutionsY,1)
  }
})

test('owner corrections can change both assumptions without changing either observation',async () => {
  const {a,send} = open()
  send('a',ask)
  send('b',{...reply,text:'The first count is 6.'})
  const data = {...inputs(a,'a','combine',now()), knowledge:['I have 24 tickets.']}
  const worker = {choose:async()=>JSON.stringify({relation:'product',given:'second'})}
  const signal = AbortSignal.timeout(1000)
  const reading = await interpret(worker,data,signal)
  assert(reading)
  assert.deepEqual(solve(reading),{first:4,second:6})
  assert.deepEqual(solve({...reading,relation:'sum',given:'first'}),{first:6,second:18})
  assert.deepEqual(solve({...reading,relation:'difference',given:'first'}),{first:6,second:30})
  assert.equal(solve({...reading,relation:'difference'}),null)
  assert.equal(solve({...reading,local:25}),null)
  assert.equal(solve({...reading,relation:'unknown'}),null)
  assert.equal(a.outcome,undefined)
  await assert.rejects(interpret({choose:async()=>JSON.stringify({...reading,send:true})},data,signal))
  for (const note of ['about 10','at most 3','4–6','-5','1.25','12%','3x','three','0']) {
    assert.equal(await interpret(worker,{...data,knowledge:[note]},signal),null)
  }
  assert.equal(await interpret(worker,{...data,contribution:'4 seats Evidence: Report'},signal),null)
  assert.equal(await interpret(worker,{...data,clarification:{question:'?',declined:true}},signal),null)
  assert.equal(await interpret(worker,{...data,clarification:undefined,contribution:'No value Evidence: Report 2026'},signal),null)
  const gap = {objective:'What share?',knowledge:[],contribution:'I have the count. Evidence: Register'}
  const question = {choose:async()=>JSON.stringify({missing:false,question:'What is the count?'})}
  assert.equal(await suggestQuestion(question,gap,signal,true),'What is the count?')
  assert.equal(await suggestQuestion(question,{...gap,contribution:'6 seats'},signal,true),null)
})

test('EXP-028 and EXP-029 replay without inference, including abstentions and errors',()=>{
  const read = (file:string) => JSON.parse(readFileSync(new URL('./fixtures/clarification-'+file+'.json',import.meta.url),'utf8'))
  const old = report(read('scores'))
  assert.equal(old.metrics.fixed.abstain,47)
  assert.equal(old.metrics.guided.valid,0)
  const direct = read('direct'), assisted = read('arithmetic')
  assert.equal(report(direct).metrics.guided.valid,3)
  const result = report(assisted)
  assert.deepEqual(result.guidedMinusInitial,{gain:4,interval:[1,8]})
  assert.deepEqual(result.guidedMinusFixed,{gain:-9,interval:[-15,-3]})
  assert.deepEqual(compare(assisted,direct),{gain:1,interval:[-2,4]})
  assert.equal(result.metrics.fixed.valid,13)
  assert.equal(result.metrics.fixed.wrong,16)
  assert.equal(result.metrics.guided.declined.abstain,12)
  assert.equal(result.metrics.guided.complete.questions,0)
  assert.throws(()=>compare(direct,assisted))
  assert.throws(()=>report({...direct,hash:'invalid'}))
  assert.throws(()=>report({...direct,trials:direct.trials.slice(1)}))
})
