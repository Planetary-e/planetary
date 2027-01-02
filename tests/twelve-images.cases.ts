import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'
import {probe,roleProbe} from '../src/eight/qualification.ts'

import {exerciseVoice} from './mac-voice.fixture.ts'
import {checkImages} from '../src/eight/vision.ts'

for(const voice of [false,true])test(voice?'Mac voice · draft, continuous conversation and revocation':'Mac images · explicit attachment, one scoped call, local OCR and text-only continuity',{timeout:35000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-review-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const sent:{text:string,images?:string[]}[]=[]
  const models=['sample']
  const launch=()=>firstOwner(undefined,true,{},undefined,{disableCompanion:true},undefined,{
    device:{...(process.platform==='win32'?{os:'win32',arch:'x64'}:{os:'darwin',arch:'arm64'}),cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]},
    macConnection:()=>({status:()=>({state:'authorized',profile:'fixture',models,displayNames:{sample:'Synthetic'}}),
      async start(){throw Error()},async discover(){return models},async disconnect(){throw Error()},forget(){throw Error()},close(){},
      async generate(input){
        assert(input.includedOnly)
        const prompt=input.text
        sent.push({text:prompt,images:input.images})
        if(input.images)return {text:'Fictional answer 482',input:120,output:12}
        const text=prompt===probe('planning')?'{"answer":"10:20","evidence":["A","B","C"]}':
          prompt===probe('understanding')?'{"answer":"wording","evidence":["B"]}':
          prompt===probe('classification')?'{"answer":"compare","evidence":["B"]}':
          prompt===roleProbe('verification')?'{"answer":"contradicted","evidence":["A","C"]}':
          prompt.includes('mode (chat or delegate)')?'{"mode":"delegate","reply":""}':
          prompt.includes('route (local')?'{"route":"local","question":""}':
          prompt.includes('Return only JSON with decision')?'{"decision":"accept","feedback":"none"}':
          JSON.stringify({action:'draft',next:'none',proposal:'Private example notes.',evidence:'Suggested plan',question:'none'})
        return {text,input:20,output:12}
      }})
  },true)
  let app=await launch()
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=async(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(app.url)
    await press('Choose AI')
    await press('ChatGPT')
    await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    await press('Check and use ChatGPT')
    await page.getByRole('button',{name:'Send to ChatGPT'}).waitFor()
    const field=page.locator('.compose textarea')

    if(voice)return await exerciseVoice(page,sent)

    const slide=await browser.newPage({viewport:{width:840,height:460}})
    await slide.setContent('<style>body{background:#f4f4f7;font:24px system-ui;color:#17233a;padding:50px}section{border-radius:20px;background:white;padding:28px 36px}b{color:#5d6472;font-size:16px;letter-spacing:2px}h1{font-size:30px;margin:6px 0 24px}div{margin:15px 0;background:#3865c8;color:white;border-radius:6px;padding:8px 18px;font-weight:600}</style><section><b>FICTIONAL DEMO</b><h1>Workshop registrations</h1><div style="width:60%">Raven &nbsp; 48</div><div style="width:85%;background:#8142ac">Orchid &nbsp; 73</div><div style="width:40%;background:#cc5424">Kite &nbsp; 31</div></section>')
    const image={name:'private-name.png',mimeType:'image/png',buffer:await slide.screenshot({path:process.env.PLANETARY_SAMPLE_SCREEN})}
    await slide.close()
    const upload=page.locator('.compose input[type=file]')
    const tray=page.getByRole('group',{name:'Attached images'})
    const initial=sent.length
    await upload.setInputFiles({...image,buffer:Buffer.from('<svg></svg>')})
    await page.getByText('This file is not a supported image.').waitFor()
    await upload.setInputFiles([image,image])
    await tray.getByRole('img').nth(1).waitFor()
    await press('Remove image 2')
    assert.equal(sent.length,initial)
    const preview=await tray.getByRole('img').getAttribute('src')
    assert(preview&&preview.startsWith('data:image/jpeg;base64,'))
    checkImages([preview])
    assert.throws(()=>checkImages([preview,preview,preview,preview]))
    assert.throws(()=>checkImages(['https://example.invalid/x.png']))
    assert.throws(()=>checkImages(['data:image/jpeg;base64,AAAA']))
    await field.fill('Which workshop received the most interest?')
    if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'image-preview.png')})
    await press('Send images to ChatGPT')
    await page.getByText('Fictional answer 482',{exact:true}).first().waitFor()
    assert.equal(sent.filter(s=>s.images).length,1)
    assert.deepEqual(sent.find(s=>s.images)?.images,[preview])
    assert(!sent.some(s=>s.text.includes('private-name')||s.text.includes('base64')))
    await tray.waitFor({state:'hidden'})
    const url=new URL(app.url)
    const state=await (await fetch(url.origin+'/api/objectives',{headers:{authorization:'Bearer '+url.hash.slice(1)}})).text()
    assert(state.includes('Fictional answer 482')&&!state.includes('data:image/'))
    assert(state.includes('[1 image] Which workshop received the most interest?'))
    await app.close()
    app=await launch()
    await page.goto(app.url)
    await page.getByText('[1 image] Which workshop received the most interest?',{exact:true}).first().waitFor()
    await field.fill('Remind me of that number')
    await field.press('Enter')
    await page.getByText('Private example notes.',{exact:true}).first().waitFor()
    assert(sent.some(s=>!s.images&&s.text.includes('Fictional answer 482')))
    assert.equal(sent.filter(s=>s.images).length,1)
    const count=sent.length
    await page.evaluate(()=>{
      Object.assign((window as any).webkit.messageHandlers,{planetaryOCR:{postMessage:async()=> 'Local words'}})
      const canvas=document.createElement('canvas')
      const data=new DataTransfer()
      const bytes=Uint8Array.from(atob(canvas.toDataURL().split(',')[1]),x=>x.charCodeAt(0))
      data.items.add(new File([bytes],'shot.png',{type:'image/png'}))
      document.querySelector('.compose textarea')!.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}))
    })
    await press('Use text only')
    await tray.waitFor({state:'hidden'})
    assert.equal(await field.inputValue(),'Local words')
    assert.equal(sent.length,count)
  }catch(error){
    // This test uses fictional data only.
    console.error((await browser.contexts()[0]?.pages()[0]?.locator('body').innerText())?.slice(-650))
    throw error
  }finally{
    await browser.close()
    await app.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
