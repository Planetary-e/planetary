import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {firstOwner} from '../scripts/first-owner.ts'
import {roleMailbox} from '../src/agent-messages.ts'
import {probe,roleProbe} from '../src/eight/qualification.ts'

function gate(){
  let resolve!:()=>void
  const promise=new Promise<void>(ready=>{resolve=ready})
  return {promise,resolve}
}

test('Foreground gets next slot only, cancellation discards queued messages',async()=>{
  const abort=new AbortController(),queue=roleMailbox(abort.signal),events:string[]=[]
  const hold=gate()
  const first=queue('judge',async()=>{events.push('start');await hold.promise;events.push('end')})
  const second=queue('doer',async()=>{events.push('work')})
  const question=queue('talker',async()=>{events.push('question')})
  hold.resolve()
  await Promise.all([first,second,question])
  assert.deepEqual(events,['start','end','question','work'])
  const late=queue('talker',async()=>events.push('late'))
  abort.abort()
  await assert.rejects(late)
  assert(!events.includes('late'))
})

test('Mac continuing conversation · recall, side questions, amendment, interruption and restart',{timeout:50000},async t=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-turns-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const prompts:string[]=[]
  let pause=gate()
  const launch=()=>firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{...(process.platform==='win32'?{os:'win32',arch:'x64'}:{os:'darwin',arch:'arm64'}),cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma']},
    macConnection:()=>({status:()=>({state:'authorized',profile:'fictional',models:['sample'],displayNames:{sample:'Test'}}),
      async start(){throw Error()},async discover(){return ['sample']},
      async generate(input){
        const prompt=input.text
        assert(input.includedOnly)
        const answered=(text:string)=>({text,input:20,output:12})
        if(prompt===probe('planning'))return answered('{"answer":"10:20","evidence":["A","B","C"]}')
        if(prompt===probe('understanding'))return answered('{"answer":"wording","evidence":["B"]}')
        if(prompt===probe('classification'))return answered('{"answer":"compare","evidence":["B"]}')
        if(prompt===roleProbe('verification'))return answered('{"answer":"contradicted","evidence":["A","C"]}')
        prompts.push(prompt)
        const data=JSON.parse(prompt.split('\n').at(-1)!)
        if(data.activeRequest)return answered('{"mode":"chat","reply":"A side answer."}')
        if(prompt.includes('JSON with decision'))return answered('{"decision":"accept","feedback":"none"}')
        assert(prompt.includes('action (reply, verify'))
        const reply=(proposal:string)=>answered(JSON.stringify({action:'reply',proposal,evidence:'Owner message',next:'none',question:'none'}))
        if(data.objective.includes('Updated instructions:'))return reply('Only Europe.')
        if(data.objective.startsWith('Our fictional'))return reply('Silver Kite.')
        if(data.objective.startsWith('Which color'))return reply(data.history?.some((h:{user:string})=>h.user.includes('indigo'))?'Indigo':'Missing color')
        if(data.objective.startsWith('What was'))return reply(data.history?.some((h:{user:string})=>h.user.includes('Silver Kite'))?'Silver Kite':'No context')
        await Promise.race([pause.promise,new Promise<void>(resolve=>input.signal.addEventListener('abort',()=>resolve(),{once:true}))])
        if(data.objective?.includes('indigo'))return answered('{"action":"answer","proposal":"Invalid content","question":"none","evidence":"","next":"none"}')
        return answered('{"action":"answer","proposal":"A complete briefing.","question":"none","evidence":"Fictional request","next":"none"}')
      },async disconnect(){throw Error()},forget(){throw Error()},close(){}})
  },true)
  let app=await launch()
  t.after(async()=>{
    pause.resolve()
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  })
  const page=await browser.newPage()
  await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetaryPDF:{postMessage(){throw Error()}},planetarySignIn:{postMessage(){throw Error()}}}}}))
  page.setDefaultTimeout(5500)
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const field=page.locator('.compose textarea')
  const ask=async(message:string)=>{await field.fill(message);await field.press('Enter')}
  const see=(text:string)=>page.getByText(text,{exact:true}).first().waitFor()
  await page.goto(app.url)
  await button('Choose AI').click()
  await button('ChatGPT').click()
  await button('Use my existing Planetary sign-in').click()
  await page.getByLabel(/I use a personal plan/).check()
  await button('Check and use ChatGPT').click()
  await button('Send to ChatGPT').waitFor()
  await ask('Our fictional workshop is Silver Kite. Reply with the name.')
  await see('Silver Kite.')
  assert.equal(prompts.length,1)
  await button('Add context').click()
  const file=page.locator('dialog input[type=file]').first()
  await file.setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('name,version\nExample,12')})
  assert.equal(await page.getByLabel('Text to keep').inputValue(),'name,version\nExample,12')
  await button('Save project copy').click()
  await see('sample.csv.txt')
  assert.equal(prompts.length,1)
  await app.close()
  app=await launch()
  await page.addInitScript(()=>{
    const w=window as any
    Object.defineProperty(window,'speechSynthesis',{value:undefined})
    w.reader=[]
    // Exercise WebKit's missing browser voice path without permitting input.
    window.addEventListener('DOMContentLoaded',()=>{
      w.webkit.messageHandlers.planetaryVoice={async postMessage({op,id,reply}:Record<string,string>){
        w.reader.push({op,id,reply})
        if(op==='read'||op==='poll')return {state:'reading'}
        if(op==='cancel')return {state:'idle'}
        throw Error('Unexpected microphone request')
      }}
    })
  })
  await page.goto(app.url)
  await see('Silver Kite.')
  await button('Read aloud').first().click()
  await button('Stop reading').click()
  const reading=await page.evaluate(()=>(window as any).reader) as {op:string,id:string,reply:string}[]
  assert.deepEqual(reading.filter(v=>v.op!=='poll').map(v=>v.op),['read','cancel'])
  assert.equal(reading[0].reply,'Silver Kite.')
  assert.equal(reading[0].id,reading.at(-1)?.id)
  assert.equal(prompts.length,1)
  await ask('What was the name?')
  await see('Silver Kite')
  assert.equal(prompts.length,2)
  await ask('Prepare a briefing.')
  await see('Preparing the response…')
  const n=prompts.length
  await ask('What are you doing now?')
  await see('Preparing the response.')
  assert.equal(prompts.length,n)
  await ask('What is an overview?')
  await see('What is an overview?')
  pause.resolve()
  await see('A side answer.')
  await see('A complete briefing.')
  assert(!prompts.some(p=>p.includes('What are you doing now?')))
  const side=prompts.findIndex(p=>p.includes('"activeRequest":"Prepare a briefing."'))
  const draft=prompts.findIndex(p=>p.includes('JSON with decision'))
  assert(side>=0&&draft>side)
  assert.equal(await field.inputValue(),'')
  pause=gate()
  await ask('Investigate possible regions.')
  await see('Preparing the response…')
  await field.fill('Only Europe.')
  await button('Update task').click()
  // The text also appears in the composer before the replacement is sent.
  await page.locator('[data-agent=complete]').waitFor({timeout:5500})
  await see('Only Europe.')
  assert(prompts.at(-1)?.includes('Investigate possible regions. — Updated instructions: Only Europe.'))
  pause.resolve()
  assert.equal(await page.getByText('A complete briefing.',{exact:true}).count(),1)
  await page.locator('[data-agent=complete]').waitFor()
  pause=gate()
  await page.evaluate(()=>{
    const w=window as any
    w.audio={events:[],answer:'Prepare an outline.'}
    w.webkit.messageHandlers.planetaryVoice.postMessage=async({op,id,reply}:Record<string,string>)=>{
      const a=w.audio
      a.events.push({op,id,reply})
      if(op==='start'||op==='next'||op==='follow'){a.id=id;a.state='listening'}
      if(a.id!==id)return {state:'idle'}
      if(op==='cancel')a.state='idle'
      if(op==='finish'||op==='pause')a.state='final'
      if(op==='speak')a.state='speaking'
      if(op==='interrupt')a.state='spoken'
      return {state:a.state,played:op==='interrupt'?10:0,text:a.state==='final'?a.answer:'partial'}
    }
  })
  await field.fill('x')
  await field.fill('')
  await button('Voice input').click()
  await button('Hands-free').click()
  await button('Send now').click()
  await see('Preparing the response…')
  await button('Ask while working').click()
  await page.evaluate(()=>{(window as any).audio.answer='What are you doing now?'})
  await button('Send now').click()
  await button('Interrupt').waitFor()
  assert.equal(await page.evaluate(()=>(window as any).audio.events.find((e:any)=>e.op==='speak').reply),'Preparing the response.')
  await button('Interrupt').click()
  await page.evaluate(()=>{(window as any).audio.answer='Continue reading.'})
  await button('Send now').click()
  await button('Interrupt').waitFor()
  assert.equal(await page.evaluate(()=>(window as any).audio.events.filter((e:any)=>e.op==='speak').at(-1).reply),'the response.')
  assert(!prompts.some(p=>p.includes('Continue reading.')))
  await button('End voice').click()
  await button('Stop').click()
  pause.resolve()
  await page.locator('.node-thread').waitFor({state:'detached'})
  assert(!prompts.some(p=>p.includes('partial')))
  await button('New project').click()
  await see('What are we working on?')
  await ask('What was the name?')
  await see('No context')
  assert(!prompts.at(-1)?.includes('Silver Kite'))
  await ask('Prepare a briefing in indigo.')
  await page.locator('[data-agent=failed]').waitFor()
  await page.getByText(/unusable draft/).first().waitFor()
  await app.close()
  app=await launch()
  await page.goto(app.url)
  await see('No answer was saved. The previous request failed.')
  await ask('Which color did I request?')
  await see('Indigo')
  assert(!prompts.at(-1)?.includes('Invalid content'))
})
