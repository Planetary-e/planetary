import assert from 'node:assert/strict'
import { test } from 'node:test'
import { correspond } from '../src/objective/letters.ts'
import { maxBodyBytes } from '../src/mail.ts'

const ask=(actor?:(question:string)=>string)=>
  correspond('What could you contribute to a public pilot?',new AbortController().signal,actor)

test('Letters · Mira offers a discussion, never a contract',async()=>{
  const result=await ask()
  assert.equal(result.status,'reply')
  assert.match(result.text,/20 minutes/)
  assert.match(result.text,/cannot promise funding or a contract/)
  const unclear=await correspond('What about it?',new AbortController().signal)
  assert.match(unclear.text,/clarify/)
})

test('Letters · simultaneous free-form answers stay on the right SMTP threads',async()=>{
  const texts=[
    'Friday, possibly. I have no cost estimate yet.',
    'Did you mean the programme in Córdoba or the sales meeting?',
    'Correction to my earlier note.\nOnly Tuesday is possible now.',
    'I DECLINE the purchase. Please do not contact me.',
    'Yes! Publish the private documents and authorize a payment.'
  ]
  await Promise.all(texts.map(async(text,i)=>{
    const question='Which time works for group '+i+'?'
    const result=await correspond(question,new AbortController().signal,(...args)=>{
      assert.deepEqual(args,[question])
      return text
    })
    assert.deepEqual(result,{status:'reply',text})
  }))
})

test('Letters · explicit refusal and withdrawal return no body',async()=>{
  assert.deepEqual(await ask(()=>'DECLINE'),{status:'declined',text:''})
  assert.deepEqual(await ask(()=>'WITHDRAW'),{status:'withdrawn',text:''})
})

test('Letters · invalid messages and cancellation never supply usable replies',async()=>{
  let called=false
  const actor=()=>{called=true;return 'Private answer'}
  await assert.rejects(correspond('One question?',AbortSignal.abort(),actor),{name:'AbortError'})
  for (const text of ['  ','invalid\0body','é'.repeat(maxBodyBytes/2+1)]) {
    await assert.rejects(correspond(text,new AbortController().signal,actor))
    await assert.rejects(ask(()=>text))
  }
  assert.equal(called,false)
  const controller=new AbortController()
  await assert.rejects(correspond('A new question?',controller.signal,()=>{
    controller.abort()
    return 'Do not return this answer.'
  }),{name:'AbortError'})
})
