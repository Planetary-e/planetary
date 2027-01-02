import assert from 'node:assert/strict'
import type {Page} from 'playwright'

// Only the native microphone/speaker and remote provider are test doubles.
export async function exerciseVoice(page:Page,sent:{text:string}[]){
  const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  const field=page.locator('.compose textarea')
  const mic=page.getByRole('button',{name:'Voice input'})
  assert.equal(await mic.count(),0)
  await page.evaluate(()=>{
    const w=window as any
    w.audio={events:[],answer:'Suggest a name for our fictional studio.',deny:true}
    w.webkit.messageHandlers.planetaryVoice={async postMessage({op,id,lang,reply}:Record<string,string>){
      const a=w.audio
      a.events.push({op,id,lang,reply})
      if(op==='start'&&a.deny)return {state:'denied'}
      if(op==='start'||op==='next'){a.id=id;a.state='listening'}
      if(a.id!==id)return {state:'idle'}
      if(op==='cancel')a.state='idle'
      if(op==='finish'||op==='pause')a.state=a.caution?'draft':'final'
      if(op==='speak')a.state='speaking'
      if(op==='interrupt')a.state='spoken'
      return {state:a.state,ready:a.quiet,original:a.original,caution:a.caution,listening:a.state==='speaking'&&!a.manual,
        text:a.state==='final'||a.state==='draft'?a.answer:'partial words'}
    }}
  })
  const before=sent.length
  await field.fill('Do not overwrite')
  assert.equal(await mic.count(),0)
  await field.fill('')
  await press('Voice input')
  await page.getByText(process.platform==='win32'?/Allow desktop apps to use your microphone in Windows privacy settings/:/Allow Planetary in System Settings/).waitFor()
  await page.evaluate(()=>{(window as any).audio.deny=false})
  await press('Voice input')
  await press('Done')
  await page.waitForFunction(()=>document.querySelector<HTMLTextAreaElement>('.compose textarea')?.value.includes('fictional studio'))
  assert.equal(sent.length,before)
  await field.fill('')
  await press('Voice input')
  await press('Hands-free')
  await page.getByText('Mic stays on during replies',{exact:false}).waitFor()
  await page.waitForFunction(()=>(window as any).audio.events.some((e:any)=>e.op==='warm'))
  await page.evaluate(()=>{(window as any).audio.quiet=true})
  await page.getByRole('button',{name:'Interrupt'}).waitFor()
  const spoken=()=>page.evaluate(()=>(window as any).audio.events.filter((e:any)=>e.op==='speak').map((e:any)=>e.reply))
  await page.getByText('Mic on · Speak to interrupt').waitFor()
  assert.match((await spoken())[0],/Private example notes/)
  assert(sent.slice(before).some(s=>s.text.includes('fictional studio')))
  assert(!sent.some(s=>s.text.includes('partial words')))
  await page.evaluate(()=>{Object.assign((window as any).audio,{manual:true,quiet:false,answer:'Give me another alternative.'})})
  await page.getByText('Mic off · Tap Interrupt to speak').waitFor()
  await press('Interrupt')
  await page.evaluate(()=>{(window as any).audio.manual=false})
  await press('Send now')
  await page.getByRole('button',{name:'Interrupt'}).waitFor()
  assert.equal((await spoken()).length,2)
  assert(sent.some(s=>s.text.includes('another alternative')&&s.text.includes('Private example notes')))
  await page.evaluate(()=>{(window as any).audio.state='spoken'})
  await page.getByRole('button',{name:'Send now'}).waitFor()
  const count=sent.length
  await page.evaluate(()=>{Object.assign((window as any).audio,{quiet:true,answer:'Mark task 1 done.'})})
  await page.getByText('Review this message before sending.').waitFor()
  assert.equal(await field.inputValue(),'Mark task 1 done.')
  assert.equal(sent.length,count)
  await field.fill('')
  await page.evaluate(()=>{Object.assign((window as any).audio,{quiet:true,answer:'Fifty euros',original:'Fifteen euros',caution:'check'})})
  await press('Voice input')
  await press('Hands-free')
  await page.getByText('Compare live caption').click()
  assert.equal(await field.inputValue(),'Fifty euros')
  await press('Use live caption')
  assert.equal(await field.inputValue(),'Fifteen euros')
  assert.equal(sent.length,count)
  await field.fill('')
  await page.evaluate(()=>{Object.assign((window as any).audio,{quiet:false,original:'',caution:''})})
  await press('Voice input')
  await press('Hands-free')
  await press('New project')
  await mic.waitFor()
  assert.equal(await page.evaluate(()=>(window as any).audio.state),'idle')
  await press('Voice input')
  await press('Hands-free')
  await page.keyboard.press('Escape')
  await mic.waitFor()
  assert.equal(await page.evaluate(()=>(window as any).audio.state),'idle')
  assert.equal(sent.length,count)

  // A sustained interruption can stop playback but must never auto-send echo.
  await page.evaluate(()=>{Object.assign((window as any).audio,{quiet:true,answer:'Suggest a name for a fictional park.'})})
  await press('Voice input')
  await press('Hands-free')
  await page.getByRole('button',{name:'Interrupt'}).waitFor()
  const sentBeforeOverlap=sent.length
  await page.evaluate(()=>{Object.assign((window as any).audio,{
    state:'listening',quiet:true,answer:'Overlapping test words.',caution:'overlap'
  })})
  await page.getByText('Check what I heard during playback before sending.').waitFor()
  assert.equal(await field.inputValue(),'Overlapping test words.')
  assert.equal(sent.length,sentBeforeOverlap)
  assert(!sent.some(r=>r.text.includes('Overlapping test words.')))
}
