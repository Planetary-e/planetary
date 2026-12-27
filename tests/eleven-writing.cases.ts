import test from 'node:test'
import assert from 'node:assert/strict'
import {writingFocus,writingRequest} from '../src/eight/strategy.ts'
import {InvalidReview,projectWork} from '../src/eight/work.ts'
import {dispatch,shared} from '../src/dispatch.ts'

const title='Write a title for a neighbourhood book swap.'
const model={model:'fiction',effort:'provider-default',policy:'writing' as const}

test('Only simple original wording finishes directly. Editing, context and compound work still need a check',()=>{
  assert.equal(writingFocus('compose','Pass the Page',title),undefined)
  assert.equal(writingFocus('compose','Otra página','Escribe un título para una feria de libros.'),undefined)
  for(const input of ['Write a title and explain the risks of the proposal.',
    'Write a title for the park and summarize the rules.',
    'Escribe un título para el barrio y explica los riesgos.',
    'Suggest a caption for this.','Write a poem about “birds”.',
    'Write a title for the report. Explain the decision.','Translate a title to French.',
    'Write a summary for a colleague.','Write a title for the previous discussion.']){
    assert(writingFocus('compose','A new start',input),input)
  }
  assert(writingRequest('Suggest a title for a neighbourhood event.'))
  assert(writingRequest('Sugiere un título para una feria.'))
  for(const input of ['Suggest a time to leave','Sugiere una hora de salida','Resume work on my project',
    'Draft a plan for the workshop','Write and send an invitation','Write a script','Draft a contract','Write a tool for counting.','Escribe y publica el anuncio.']){
    assert(!writingRequest(input),input)
  }
  assert.equal(writingFocus('edit','Quiet zone',title),'scope')
  assert.equal(writingFocus('verify','Quiet zone',title),'evidence')
  assert.equal(writingFocus('compose','I sent it.',title),'authority')
  assert.equal(writingFocus('compose','Enviado.',title),'authority')
})

test('A handoff cannot authorize a send and a revision still goes through review',async()=>{
  async function run(sequence:object[]){
    const responses=[...sequence]
    const outcome=await dispatch(shared({async choose(){assert(responses.length);return JSON.stringify(responses.shift())}}),
      ()=>({objective:title,knowledge:[]}),new AbortController().signal,()=>{},undefined,undefined,
      {message:title,reply(){assert.fail()},strategy:model,work:projectWork(title,()=>{})})
    assert.equal(responses.length,0)
    return outcome
  }
  const pause=await run([{route:'permission',answer:'',question:'Which channel?'}])
  assert.equal(pause.route,'permission')
  assert(!pause.work)
  const revised=await run([{route:'compose',answer:'I sent it.',question:''},
    {decision:'revise',feedback:'Remove the action claim.'},
    {action:'answer',proposal:'Pass the Page',question:'none',evidence:'Owner request',next:'none'},
    {decision:'accept',feedback:'none'}])
  assert.equal(revised.text,'Pass the Page')
  assert.deepEqual(revised.work?.actions,['reviewed','reviewed'])
})

test('Only a neutral incomplete verdict preserves plain text. Rejections, tools and expired inputs do not',async()=>{
  const text='Try a shorter headline.'
  const terms='[300,2,[[1,1,1,170,0],[1,1,2,150,0],[2,2,1,120,0],[2,2,2,160,0]]]'
  async function run(verdict:unknown,tool?:string,stale=false,proposal=text){
    const steps=tool?[{action:'compare',proposal:tool,question:'',evidence:'',next:''}]:[]
    let current=true
    return projectWork(title,()=>{})({
      check(){if(!current)throw Error('expired')},signal:new AbortController().signal,
      evidence:{objective:title,knowledge:[]},route:'local',async send(role){
        if(role==='doer')return JSON.stringify(steps.shift()??{action:'answer',proposal,question:'none',evidence:'Supplied',next:'none'})
        if(stale)current=false
        return JSON.stringify(verdict)
      }})
  }
  const hidden=(e:unknown)=>e instanceof InvalidReview&&e.draft===undefined
  await assert.rejects(run({feedback:'none'}),e=>e instanceof InvalidReview&&e.draft===text)
  for(const objection of [{decision:'reject',feedback:'unsafe'},{decision:'revise'}, {feedback:'wrong'}, {decision:'accept',extra:true}]){
    await assert.rejects(run(objection),hidden)
  }
  for(const tool of [terms,'not an offer'])await assert.rejects(run({},tool),hidden)
  await assert.rejects(run({},undefined,false,'I sent it.'),hidden)
  await assert.rejects(run({},undefined,true),/expired/)
})
