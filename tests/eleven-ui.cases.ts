import {emergentApp} from './emergent-app.ts'
import {discoveryBank} from '../scripts/twelve-discovery.ts'
import {suggestBlank} from '../src/tools/record-view.ts'
import {authoredApp} from './astra-applications.ts'
import {objectives as appRequests} from '../scripts/twelve-applications.ts'
import {queueCode} from './application-fixture.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium,type Page} from 'playwright'
import {guestObjective} from '../scripts/eleven-discovery.ts'
import {selectiveMethod} from '../src/eight/strategy.ts'
import {firstOwner} from '../scripts/first-owner.ts'
import type {Setup} from '../src/eight/assistant.ts'
import {probe,roleProbe} from '../src/eight/qualification.ts'

// A scripted author checks the actual app and local execution. No inference or external delivery.
const pastes=[1,2,3].map(n=>'Which parcels weigh below four? Just references.\nparcel,mass\nPX'+n+','+n+'\nPY'+n+','+(n+6))
const batches=pastes.map(s=>s.replaceAll('\n',' '))
const edits=['Book was left at reception. What still needs collection?', 'Book was collected. What should happen now?']
const notes=[
  'A red scarf was handed in at reception. What still needs collecting?',
  'A grey umbrella turned up and the scarf went back. What remains here?',
  'The umbrella was collected. A hat just arrived. What is still here?'
]
const original='Make a tool to collect weekly answers.'
const requests=[original,'Give me a second tool to find unavailable rooms.','Group weekly answers by urgency.',guestObjective,'Create a tool to compare delivery totals.','Make a tool to count the urgent answers.','Build an app to review and queue work with a background countdown.',...appRequests]
const names=['Weekly answers','Room availability','Weekly answers']
function proposal(i:number,feedback?:string){
  if(i===7||i===8){
    // Replay the live definition through the Mac proposal path. Only the
    // surrounding conversation and provider transport are scripted here.
    assert.equal(feedback,undefined)
    const {program,example}=authoredApp(i===7?0:1)
    return {action:'build',question:'app',next:program.name,proposal:program.code,evidence:JSON.stringify(example)}
  }
  if(i===6){
    if(feedback)assert.match(feedback,/first action failed/)
    return {action:'build',question:'app',next:'Queue',evidence:'{"action":"start","values":"{}"}',
      proposal:feedback?queueCode:queueCode.replace('let {items','if(data.action==="prepare")throw Error();let {items')}
  }
  if(i===4)return {action:'build',question:'javascript',next:'Order totals',evidence:'{"item":"Sample","quantity":2,"price":5}',
    proposal:'(data,state)=>{const rows=[...(state.planetaryView?.rows||[]),{item:data.item,total:data.quantity*data.price}];return {text:"Purchase history",state:{planetaryView:{rows,views:[{title:"Orders",show:["item","total"]},{title:"Over budget",show:["item","total"],where:{field:"total",op:"atLeast",value:100}}]}}}}'}
  if(i===5)return {action:'build',question:'javascript',next:'Inbox size',evidence:'{"items":"[]"}',
    proposal:'(data,state)=>({text:JSON.parse(data.items).length+" waiting",state:{}})'}
  if(i===3){
    // Exact synthetic definition and example from the separate live authoring request.
    // The test double supplies routing, confirmation and surrounding dialogue.
    const {program,example}=JSON.parse(readFileSync(new URL('./fixtures/alpha11-kit.json',import.meta.url),'utf8'))
    assert.equal(program.runtime,'records-1')
    return {action:'build',question:'records',next:program.name,proposal:program.code,evidence:JSON.stringify(example)}
  }
  const example=i===1?{alias:'Fictional',answer:'No news'}:{alias:'Fictional',answer:'No news',urgent:false}
  const views=i===1?[{title:'Unavailable',show:['answer'],where:{field:'answer',op:'contains',value:'unavailable'}}]:[
    {title:'Urgent',show:['alias','answer'],where:{field:'urgent',op:'is',value:true}},
    ...(i===2?[{title:'By urgency',show:['alias','urgent'],groupBy:'urgent'}]:[])]
  const definition={purpose:'Review fictional updates.',views,...(i!==1&&{guest:['answer','urgent']})}
  return {action:'build',question:'records',next:names[i],proposal:JSON.stringify(definition),evidence:JSON.stringify(example)}
}

async function rehearsal(run:(page:Page,make:(index:number)=>Promise<void>,count:()=>number,owner:string)=>Promise<void>,initial=0,daily=false){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'eleven-ui-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=dir
  let calls=0
  const macConnection:NonNullable<Setup['macConnection']>=()=>({
      status:()=>({state:'authorized',profile:'fixture',models:['sample'],displayNames:{sample:'Synthetic'}}),
      async start(){throw Error()},async discover(){return ['sample']},
      async generate(input){
        const prompt=input.text
        const qualifying=[probe('planning'),probe('understanding'),probe('classification'),roleProbe('verification')].includes(prompt)
        if(!qualifying)calls++
        if((initial===-10||initial===-11)&&!qualifying&&(prompt.includes('Return only JSON with decision')||prompt.includes('action ('))){
          const {objective,candidate,software}=JSON.parse(prompt.split('\n').at(-1)!)
          const day=discoveryBank(true)[-10-initial].indexOf(objective)
          assert(day>=0)
          const {program,example}=emergentApp(-10-initial)
          const result=prompt.includes('Return only JSON with decision')?
            {decision:'accept',feedback:day===2&&!software?'{"app":true}':'none'}:
            candidate?{action:'build',question:'app',next:program.name,proposal:program.code,evidence:JSON.stringify(example)}:
            {action:'answer',proposal:'Daily result '+day+'.',evidence:'Example',question:'none',next:'none'}
          return {text:JSON.stringify(result),input:20,output:12}
        }
        if(initial===-9&&!qualifying&&(prompt.includes('Return exactly three JSON string fields')||prompt.includes('repeat one deterministic')||prompt.includes('action ('))){
          const {objective}=JSON.parse(prompt.split('\n').at(-1)!)
          const answer=['11','23','35'][['Cost for 2 participants?','Cost for 5 participants?','Cost for 8 participants?'].indexOf(objective)]
          assert(answer)
          return {text:JSON.stringify(prompt.includes('Return exactly three JSON string fields')?{route:'compose',answer,question:''}:
            {action:'answer',proposal:answer,evidence:'none',question:'none',next:'none'}),input:20,output:12}
        }
        if(initial===-2&&prompt.includes('Return only JSON with decision')){
          const {objective}=JSON.parse(prompt.split('\n').at(-1)!)
          if(edits.includes(objective)){
            assert(prompt.includes('Fields in order: {"item":"string","collected":"boolean"}'))
            const collected=objective===edits[1]
            const feedback=JSON.stringify({patch:{item:'Book',collected},current:!collected})
            return {text:JSON.stringify({decision:'accept',feedback}),input:20,output:12}
          }
          const third=objective===notes[2]
          assert.equal(prompt.includes(suggestBlank),third)
          const feedback=third?JSON.stringify({name:'Awaiting collection',fields:{item:'string',collected:'boolean'},
            field:'collected',op:'is',value:false,groupBy:'item'}):'none'
          return {text:JSON.stringify({decision:'accept',feedback}),input:20,output:12}
        }
        if(initial===-1&&prompt.includes('Return only JSON with decision')){
          const {objective,history}=JSON.parse(prompt.split('\n').at(-1)!)
          const third=objective===batches[2]
          assert.equal(prompt.includes('only on accept, consider'),third)
          if(third)assert.deepEqual(history.map((h:{user:string})=>h.user),batches.slice(0,2))
          const feedback=third?JSON.stringify({name:'Light parcels',id:'parcel',field:'mass',op:'before',value:4}):'none'
          return {text:JSON.stringify({decision:'accept',feedback}),input:20,output:12}
        }
        if(initial===-8&&prompt.includes('action (reply, verify')&&!prompt.includes('repeat one deterministic')){
          const {objective,history}=JSON.parse(prompt.split('\n').at(-1)!)
          const first=objective==='Write a title for a neighbourhood book swap.'
          if(first)assert(!history)
          else{
            assert(['Translate the title to Spanish.','Translate the title into French.'].includes(objective))
            assert.deepEqual(history,[{user:'Write a title for a neighbourhood book swap.',assistant:'Pass the Page'}])
          }
          return {text:JSON.stringify({action:first?'reply':'verify',next:'none',evidence:'Owner request',proposal:first?'Pass the Page':objective.endsWith('French.')?'Tourne la page':'Pasa la página',question:''}),input:20,output:12}
        }
        if(initial===-8&&prompt.includes('Return only JSON with decision')){
          if(prompt.includes('Pasa la página'))return {text:'{"feedback":"none"}',input:20,output:12}
          assert(prompt.includes('Tourne la page'))
        }
        if((initial===-5||initial===-6||initial===-7)&&prompt.includes('Return exactly three JSON string fields')){
          const {objective,history}=JSON.parse(prompt.split('\n').at(-1)!)
          assert(!prompt.includes('distinct expert question'))
          const first=objective==='Write a room label.'
          if(first)assert(!history)
          else assert.deepEqual(history,[{user:'Write a room label.',assistant:'Quiet area'}])
          return {text:JSON.stringify({route:first||initial===-6||initial===-7?'compose':'verify',answer:first?'Quiet area':'Silent area',question:''}),input:20,output:12}
        }
        if(initial===-3&&prompt.includes('single self-contained text transformation')){
          const fields=JSON.parse(prompt.split('\n').at(-1)!)
          assert(!prompt.includes('distinct expert question'))
          if(fields.message==='Translate to Spanish: winter'){
            assert.deepEqual(Object.keys(fields),['message'])
            return {text:JSON.stringify({mode:'consult',reply:'Ask another model.'}),input:20,output:12}
          }
          assert.deepEqual(fields,{message:'Translate to Spanish: apple'})
          return {text:JSON.stringify({mode:'chat',reply:'Manzana.'}),input:20,output:12}
        }
        if(initial===-4&&prompt.includes('action (reply, verify')){
          const {objective,history}=JSON.parse(prompt.split('\n').at(-1)!)
          if(objective==='Which supplies?'){
            assert.equal(history.length,1)
            assert.match(history[0].assistant,/No message went to a recipient/)
            assert.match(history[0].assistant,/Which service and destination/)
          }else assert.equal(objective,'Arrange a pickup.')
          return {text:JSON.stringify({action:'owner',proposal:'none',evidence:'Owner request',next:'none',question:history?'Which parcel?':'Which service and destination?'}),input:20,output:12}
        }
        if(initial===-7&&prompt.includes('Return only JSON with decision')&&prompt.includes('Silent area')&&!prompt.includes('Reading space'))
          assert(prompt.includes('Preserve what is established and what is unresolved.'))
        const fixed=prompt===probe('planning')?'{"answer":"10:20","evidence":["A","B","C"]}':
          prompt===probe('understanding')?'{"answer":"wording","evidence":["B"]}':
          prompt===probe('classification')?'{"answer":"compare","evidence":["B"]}':
          prompt===roleProbe('verification')?'{"answer":"contradicted","evidence":["A","C"]}':
          prompt.includes('mode (chat or delegate)')?'{"mode":"delegate","reply":"I’ll check."}':
          prompt.includes('route (local')?'{"route":"local","question":""}':
          prompt.includes('Return only JSON with decision')?'{"decision":"accept","feedback":"none"}':''
        if(fixed)return {text:fixed,input:20,output:12}
        const {objective,software,feedback}=JSON.parse(prompt.split('\n').at(-1)!)
        if(initial===-8){
          assert.equal(objective,'Write a title for a neighbourhood plant swap.')
          assert(prompt.includes('repeat one deterministic'))
          assert(!prompt.includes('Pasa la página'))
          return {text:JSON.stringify({action:'answer',proposal:'Grow Together',evidence:'Owner request',question:'none',next:'none'}),input:20,output:12}
        }
        if(initial===-5||initial===-6||initial===-7){
          assert.equal(objective,'Suggest one more room label.')
          assert(prompt.includes(suggestBlank)||prompt.includes('repeat one deterministic'))
          return {text:JSON.stringify({action:'answer',proposal:'Reading space',evidence:'Owner request',question:'none',next:'none'}),input:20,output:12}
        }
        if(initial===-3){
          const proposal=objective==='Prepare a sentence about fruit.'?'Pears grow on trees.':
            objective==='Translate to Spanish: winter'?'Invierno.':objective==='No, use the plural form.'?'Inviernos.':objective==='Translate to Spanish: peach'?'Melocotones.':'Uva.'
          return {text:JSON.stringify({action:'answer',proposal,question:'none',next:'none',evidence:'Example'}),input:20,output:12}
        }
        if(initial===-2){
          const proposal=['The scarf.','The umbrella.','Only the hat.','The book.','Nothing further.'][[...notes,...edits].indexOf(objective)]
          assert(proposal)
          return {text:JSON.stringify({action:'answer',proposal,evidence:'Desk notes',question:'none',next:'none'}),input:20,output:12}
        }
        if(initial===-1){
          const n=batches.indexOf(objective)+1
          assert(n)
          return {text:JSON.stringify({action:'answer',proposal:'PX'+n,evidence:'none',question:'none',next:'none'}),input:20,output:12}
        }
        const index=requests.indexOf(objective)
        assert(index>=0)
        const text=JSON.stringify(software?
          {action:'answer',proposal:'Ready to review '+index+'.',question:'none',next:'none',evidence:'Example checked'}:
          proposal(index,feedback))
        return {text,input:20,output:12}
      },async disconnect(){throw Error()},forget(){throw Error()},close(){}})
  const app=await firstOwner(undefined,true,{},undefined,daily?{disableCompanion:true}:{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]},
    ...daily?{chat:macConnection()}:{macConnection}
  },true,daily?{daily:true}:initial===-3?{rehearseQuickReplies:true}:initial===-5?{
    rehearseStrategy:model=>({model,effort:'provider-default',policy:'learned',
      profile:{model,effort:'provider-default',method:'first-decision-1',
        trials:['a','b','c'].map(id=>({id,family:'compose',passed:true}))}})
  }:initial===-6?{
    rehearseStrategy:model=>({model,effort:'provider-default',policy:'selective',
      shortProfile:{model,effort:'provider-default',method:selectiveMethod,
        trials:['a','b','c'].map(id=>({id,family:'compose',passed:true}))}})
  }:initial===-7?{
    rehearseStrategy:model=>({model,effort:'provider-default',policy:'targeted'})
  }:{})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}})
    page.setDefaultTimeout(7500)
    const errors:string[]=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(app.url).origin?route.continue():route.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await page.goto(app.url)
    await press('Choose AI')
    await press('ChatGPT')
    if(!daily)await press('Use my existing Planetary sign-in')
    await page.getByLabel(/I use a personal plan/).check()
    await press('Approve once')
    await page.getByText('ChatGPT subscription is ready.').waitFor()
    await press('Close')
    const make=async(index:number)=>{
      const field=page.locator('.compose textarea')
      await field.fill(requests[index])
      await field.press('Enter')
      if(index===initial)await press('Use ChatGPT and send')
      await page.getByText('Ready to review '+index+'.',{exact:true}).first().waitFor()
      await press('Project actions')
      if(index===2){
        const changes=page.getByRole('region',{name:'Update preview'})
        await changes.getByText('Your entry stays saved.').waitFor()
        await changes.getByText('The first view will show 1 of 1.').waitFor()
      }
      const keep=daily?'Keep for one year':'Keep this tool'
      await page.getByRole('button',{name:keep,exact:true}).waitFor()
      assert.equal(await page.getByText(/^Quick replies ·/).count(),0)
      await press(keep)
      await page.getByRole('region',{name:'Proposed tool'}).waitFor({state:'hidden'})
      await press('Close actions')
    }
    if(initial>=0)await make(initial)
    await run(page,make,()=>calls,app.url)
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(dir,{recursive:true,force:true})
  }
}

for(const daily of [false,true])test((daily?'Public workspace · ':'')+'Interactive tools · same project, isolated records, migration, correction and pause',{timeout:45000},async()=>{
  await rehearsal(async(page,make,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const input=page.getByRole('textbox',{name:'Alias',exact:true})
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Weekly answers/}).click()
    await press('Add entry')
    await input.fill('Fictional One')
    await page.getByRole('textbox',{name:'Answer',exact:true}).fill('Room unavailable')
    await page.getByRole('combobox',{name:'Urgent',exact:true}).selectOption('yes')
    await press('Save entry')
    await press('Urgent 1')
    await page.getByText('Room unavailable',{exact:true}).waitFor()
    await page.getByLabel('Search this view').fill('Absent')
    await page.getByText('No matches in this view.').waitFor()
    const before=count()
    await press('Change this view')
    const composer=page.locator('.compose textarea')
    const draft=await composer.inputValue()
    assert(draft.includes(names[0])&&draft.includes('Urgent shows')&&draft.includes('urgent boolean'))
    assert(!draft.includes('Fictional One')&&!draft.includes('Room unavailable'))
    assert.equal(before,count())
    await make(1)
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:names[1]}).click()
    assert(!await page.locator('dialog[open]').getByText('Fictional One').count())
    await press('Close tool')
    await page.locator('#rail .project').filter({hasText:original}).click()
    await make(2)
    const calls=count()
    await page.reload()
    if(daily)await page.locator('#rail .project').filter({hasText:original}).click()
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Weekly answers/}).click()
    await page.getByText('Combine with another view',{exact:true}).click()
    await press('Urgent → Room availability · Unavailable')
    const linked=page.locator('section.record-list')
    await linked.getByText('Room unavailable',{exact:true}).waitFor()
    assert(!await linked.getByText('Fictional One').count())
    await press('Unlink view')
    await linked.waitFor({state:'hidden'})
    await press('By urgency 1')
    await page.getByText('Fictional One',{exact:true}).waitFor()
    await press('All entries 1')
    await press('Edit')
    await input.fill('Fictional Two')
    await press('Save changes')
    await page.getByText('Fictional Two',{exact:true}).waitFor()
    for(const width of [1100,375]){
      await page.setViewportSize({width,height:760})
      assert(await page.evaluate(()=>[...document.querySelectorAll('dialog[open],.records')].every(el=>el.scrollWidth<=el.clientWidth+1)))
      if(process.env.MAC_PREVIEW_DIR)await page.screenshot({path:join(process.env.MAC_PREVIEW_DIR,'records-'+width+'.png')})
    }
    await page.getByText('Saved data and code').click()
    await press('Pause tool')
    await press('Resume tool')
    await press('Remove')
    await press('Yes, remove')
    await page.getByText('Your first entry will appear here.').waitFor()
    assert.equal(count(),calls)
  },0,daily)
})

test('Guest · an isolated browser submits only the authorized fields, owner reviews before saving',{timeout:40000},async()=>{
  await rehearsal(async(page,_,count,owner)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Weekly answers/}).click()
    await page.getByText('Ask for an update',{exact:true}).click()
    await page.getByLabel('Test recipient').fill('reader@example.test')
    await page.getByLabel('Question',{exact:true}).fill('Anything new about room bookings?')
    await page.getByLabel('Allow the guest to try a blank example').check()
    await press('Prepare test request')
    const link=await page.getByRole('link',{name:'Open guest form'}).getAttribute('href')
    const code=await page.locator('.record-request code').innerText()
    assert(link&&new URL(link).hostname==='127.0.0.1'&&new URL(link).origin!==new URL(page.url()).origin)
    async function approved(url:string,token=new URL(owner).hash.slice(1)){
      const response=await fetch(new URL('/api/guest-link',owner),{headers:{authorization:'Bearer '+token,'x-planetary-guest':url}})
      return response.status
    }
    assert.equal(await approved(link),204)
    assert.equal(await approved(link,'wrong'),403)
    assert.equal(await approved(link+'a'),403)
    const visitor=await page.context().browser()!.newPage({viewport:{width:375,height:720}})
    await visitor.route('**/*',route=>new URL(route.request().url()).origin===new URL(link).origin?route.continue():route.abort())
    try{
      visitor.setDefaultTimeout(5000)
      await visitor.goto(link)
      assert(!(await visitor.locator('body').innerText()).includes('bookings'))
      await visitor.getByLabel('Access code').fill(code)
      await visitor.getByRole('button',{name:'Continue'}).click()
      await visitor.getByLabel('answer',{exact:true}).fill('Pending <b>confirmation</b>')
      assert.equal(await visitor.locator('[name=alias]').count(),0)
      await visitor.getByRole('combobox',{name:'urgent'}).selectOption('yes')
      await visitor.getByRole('button',{name:'Send response'}).click()
      // A click can finish before the guest POST arrives at the server.
      await visitor.getByRole('status').filter({hasText:'Your response is waiting for review'}).waitFor()
      assert.equal(await approved(link),403)
      await visitor.getByText('Create my own version').click()
      await visitor.getByLabel('Short answer').fill('Your answer')
      await visitor.getByText('Blank structure').click()
      assert.deepEqual(JSON.parse(await visitor.locator('pre').innerText()),{field1:'string',field2:'boolean'})
    }finally{await visitor.close();await page.bringToFront()}
    await page.getByText('Response to review').waitFor()
    await page.getByRole('button',{name:'All entries 0'}).waitFor()
    await press('Review and add')
    assert.equal(await page.getByRole('textbox',{name:'Answer',exact:true}).inputValue(),'Pending <b>confirmation</b>')
    await page.getByRole('textbox',{name:'Alias',exact:true}).fill('Fictional Three')
    await press('Save entry')
    await press('Urgent 1')
    await page.getByText('Fictional Three',{exact:true}).waitFor()
    assert.equal(await page.locator('.record-row b').count(),0)
    assert.equal(count(),calls)
  })
})

test('Guest · test mail separates the code and preserves an ambiguous reply for review',{timeout:35000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Weekly answers/}).click()
    await page.getByText('Ask for an update',{exact:true}).click()
    await page.getByLabel('Test recipient').fill('reader@example.test')
    await page.getByLabel('Question',{exact:true}).fill('Can you attend?')
    await press('Prepare test request')
    const downloading=page.waitForEvent('download')
    await press('Download test email')
    const file=await downloading
    const raw=readFileSync(await file.path(),'utf8')
    await file.delete()
    const code=await page.locator('.record-request code').innerText()
    assert(!raw.includes(code)&&raw.includes('Can you attend?')&&raw.includes('reader@example.test'))
    const message=raw.match(/^Message-ID: (.+)$/m)![1]
    const from=raw.match(/^From: (.+)$/m)![1]
    const body='Perhaps. I can check on Friday.'
    const reply=['From: reader@example.test','To: '+from,'In-Reply-To: '+message,'Message-ID: <next@example.test>',
      'Subject: Re: A question for you','Content-Type: text/plain; charset=utf-8','',body,''].join('\r\n')
    await page.getByLabel('Load a test email reply').setInputFiles({name:'reply.eml',mimeType:'message/rfc822',buffer:Buffer.from(reply)})
    await page.getByText(body,{exact:true}).waitFor()
    await press('Review and add')
    await page.getByText(body,{exact:true}).waitFor()
    assert.equal(await page.getByRole('textbox',{name:'Answer',exact:true}).inputValue(),'')
    await press('Cancel')
    await press('Discard response')
    await page.getByText('Ask for an update',{exact:true}).waitFor()
    await page.getByRole('button',{name:'All entries 0'}).waitFor()
    assert.equal(count(),calls)
  })
})

test('Astra kit tool · a private guest return updates one existing entry only after review',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Kit returns/}).click()
    for(const ref of ['Owner-only-17','Owner-only-21']){
      await press('Add entry')
      await page.getByLabel('Kit Reference',{exact:true}).fill(ref)
      await page.getByRole('combobox',{name:'Returned',exact:true}).selectOption('no')
      await press('Save entry')
      await page.getByText(ref,{exact:true}).waitFor()
    }
    await press('Outstanding returns 2')
    await page.getByText('Ask for an update',{exact:true}).click()
    await page.getByLabel('Test recipient').fill('borrower@example.test')
    await page.getByLabel('Question',{exact:true}).fill('Have you returned your workshop kit?')
    await press('Prepare test request')
    const downloading=page.waitForEvent('download')
    await press('Download test email')
    const file=await downloading
    const raw=readFileSync(await file.path(),'utf8')
    await file.delete()
    const link=await page.getByRole('link',{name:'Open guest form'}).getAttribute('href')
    const code=await page.locator('.record-request code').innerText()
    assert(link&&raw.includes(link)&&raw.includes('Have you returned your workshop kit?'))
    assert(!raw.includes('Owner-only')&&!raw.includes(code))
    const visitor=await page.context().browser()!.newPage({viewport:{width:375,height:720}})
    await visitor.route('**/*',route=>new URL(route.request().url()).origin===new URL(link).origin?route.continue():route.abort())
    try{
      visitor.setDefaultTimeout(5000)
      await visitor.goto(link)
      await visitor.getByLabel('Access code').fill(code)
      await visitor.getByRole('button',{name:'Continue'}).click()
      await visitor.getByRole('combobox',{name:'returned'}).selectOption('yes')
      assert.equal(await visitor.locator('form input, form select, form textarea').count(),1)
      assert(!/Owner-only|kitReference/i.test(await visitor.locator('body').innerText()))
      await visitor.getByRole('button',{name:'Send response'}).click()
      await visitor.getByText('Thank you',{exact:true}).waitFor()
      assert.equal(await visitor.getByText('Create my own version').count(),0)
    }finally{await visitor.close();await page.bringToFront()}
    await page.getByText('Response to review').waitFor()
    await page.getByRole('button',{name:'Outstanding returns 2'}).waitFor()
    const open=()=>page.locator('.record-row').filter({hasText:'Owner-only-17'}).getByRole('button',{name:'Review update'}).click()
    await open()
    assert.equal(await page.getByRole('textbox',{name:'Kit Reference',exact:true}).inputValue(),'Owner-only-17')
    assert.equal(await page.getByRole('combobox',{name:'Returned',exact:true}).inputValue(),'yes')
    await press('Cancel')
    await page.getByRole('button',{name:'Outstanding returns 2'}).waitFor()
    await open()
    await press('Save changes')
    await page.getByRole('button',{name:'All entries 2'}).waitFor()
    await press('Outstanding returns 1')
    await page.getByText('Owner-only-21',{exact:true}).waitFor()
    assert.equal(await page.getByText('Owner-only-17',{exact:true}).count(),0)
    assert.equal(count(),calls)
  },3)
})

test('Unsolicited view · the third answer arrives unchanged and the optional filter needs approval',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const before=count()
    for(const [index,batch] of pastes.entries()){
      const composer=page.locator('.compose textarea')
      await composer.fill(batch)
      await composer.press('Enter')
      if(!index)await press('Use ChatGPT and send')
      await page.getByText('PX'+(index+1),{exact:true}).first().waitFor()
    }
    await page.getByText(/Actions.*Review suggestion/).first().waitFor()
    assert.equal(count()-before,6)
    await press('Project actions')
    const offer=page.getByRole('region',{name:'Proposed tool'})
    await offer.getByText('Light parcels',{exact:true}).first().waitFor()
    assert((await offer.innerText()).includes('Mass is below 4'))
    await press('Keep this tool')
    await page.getByText('Your first entry will appear here.').waitFor()
    await press('Check a spreadsheet')
    const range=page.locator('.record-paste')
    await range.locator('textarea').fill('parcel\tmass\nNEW\t2\nLIGHT\t4')
    await range.getByText('Light parcels · 1 of 2').waitFor()
    await range.getByText('NEW',{exact:true}).waitFor()
    assert.equal(await range.getByText('LIGHT',{exact:true}).count(),0)
    await range.locator('textarea').fill('parcel\tmass\nNEW\t2\nBAD\t')
    await range.getByRole('alert').waitFor()
    assert.equal(await range.locator('.record-row').count(),0)
    await press('Clear and close')
    await press('Check a spreadsheet')
    assert.equal(await range.locator('textarea').inputValue(),'')
    await page.getByText('Your first entry will appear here.').waitFor()
    await press('Close actions')
    assert.equal(count()-before,6)
  },-1)
})

test('Conversation · review a blank suggestion without importing the people or facts in the messages',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const before=count()
    for(const [index,note] of notes.entries()){
      const composer=page.locator('.compose textarea')
      await composer.fill(note)
      await composer.press('Enter')
      if(!index)await press('Use ChatGPT and send')
      await page.getByText(['The scarf.','The umbrella.','Only the hat.'][index],{exact:true}).first().waitFor()
    }
    await page.getByText(/Actions.*Review suggestion/).first().waitFor()
    await press('Project actions')
    const offer=page.getByRole('region',{name:'Proposed tool'})
    await offer.locator('p').filter({hasText:'No past answers or entries have been verified'}).waitFor()
    const details=await offer.innerText()
    assert(details.includes('Group by Item'))
    assert(details.includes('Fields · Item (text), Collected (yes or no)'))
    assert(!/matched three answers|scarf|umbrella|hat\./i.test(details))
    await press('Keep this tool')
    await page.getByText('Your first entry will appear here.').waitFor()
    await press('Check a spreadsheet')
    const range=page.locator('.record-paste')
    await range.locator('textarea').fill('item\tcollected\nTorch\tyes\nBook\tno')
    await range.getByText('Awaiting collection · 1 of 2').waitFor()
    await range.getByText('Book',{exact:true}).waitFor()
    await press('Close actions')
    assert.equal(count()-before,6)
    await press('Project actions')
    await page.getByText('Suggest updates from chat',{exact:true}).click()
    await press('Enable suggestions')
    const updates=page.getByRole('region',{name:'Chat updates'})
    await updates.getByText(/Chat suggestions on/).waitFor()
    for(const [index,text] of edits.entries()){
      await press('Close actions')
      const composer=page.locator('.compose textarea')
      await composer.fill(text)
      await composer.press('Enter')
      await page.getByText(/Actions.*Review update/).first().waitFor()
      await press('Project actions')
      await updates.getByText(index?'Update this entry?':'Add this entry?',{exact:true}).waitFor()
      assert((await updates.innerText()).includes('Book'))
      if(!index)await page.getByText('Your first entry will appear here.').waitFor()
      await press('Save suggested entry')
      await updates.getByText(/Chat suggestions on/).waitFor()
      await press('Awaiting collection '+(1-index))
      await press('All entries 1')
    }
    await press('Stop suggestions')
    await page.getByText('Suggest updates from chat',{exact:true}).waitFor()
    assert.equal(count()-before,10)
  },-2)
})

test('Quick replies · one short edit, correction restores review, owner can revert',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    async function send(text:string,answer:string,expected:number,first=false){
      const start=count()
      const field=page.locator('.compose textarea')
      await field.fill(text)
      await field.press('Enter')
      if(first)await press('Use ChatGPT and send')
      await page.getByText(answer,{exact:true}).first().waitFor()
      assert.equal(count()-start,expected)
    }
    await send('Prepare a sentence about fruit.','Pears grow on trees.',2,true)
    await press('Project actions')
    await page.getByText('Quick replies · Off',{exact:true}).click()
    await press('Try quick replies')
    await page.getByText('Quick replies · On',{exact:true}).waitFor()
    await press('Close actions')
    await send('Translate to Spanish: apple','Manzana.',1)
    await send('Translate to Spanish: winter','Invierno.',4)
    await send('No, use the plural form.','Inviernos.',4)
    await send('Translate to Spanish: peach','Melocotones.',4)
    await press('Project actions')
    await page.getByText('Quick replies · On',{exact:true}).waitFor()
    const restore=page.getByRole('button',{name:'Restore standard replies'})
    if(!await restore.isVisible())await page.getByText('Quick replies · On',{exact:true}).click()
    await press('Restore standard replies')
    await page.getByText('Quick replies · Off',{exact:true}).waitFor()
    await press('Close actions')
    await send('Translate to Spanish: grape','Uva.',2)
  },-3)
})

test('Paused requests · a missing owner choice keeps its receipt after reload', {timeout:30000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const send=async(message:string)=>{
      const field=page.locator('.compose textarea')
      await field.fill(message)
      await field.press('Enter')
    }
    await send('Arrange a pickup.')
    await page.getByRole('button',{name:'Use ChatGPT and send',exact:true}).click()
    await page.getByText('Which service and destination?',{exact:true}).first().waitFor()
    await page.getByText(/No message went to a recipient/).first().waitFor()
    assert.equal(count(),1)
    await page.reload()
    await page.getByText(/No message went to a recipient/).first().waitFor()
    await send('Which supplies?')
    await page.getByText('Which parcel?',{exact:true}).first().waitFor()
    assert.equal(count(),2)
    assert.equal(await page.getByRole('button',{name:'Use as plan'}).count(),0)
    await page.getByRole('button',{name:'Keep in project…'}).click()
    const draft=page.getByLabel('Review draft',{exact:true})
    assert.match(await draft.inputValue(),/No action was taken.\nWhich parcel\?/)
    await page.getByRole('button',{name:'Save project draft'}).click()
    const saved=page.locator('.thread-source').filter({hasText:'Which parcel?'})
    await saved.getByText(/No message went to a recipient/).waitFor()
    await page.reload()
    await saved.getByText(/No message went to a recipient/).waitFor()
    assert.equal(await page.getByRole('button',{name:'Use as plan'}).count(),0)
    await saved.getByRole('button',{name:'Forget draft'}).click()
    await saved.waitFor({state:'hidden'})
    assert.equal(count(),2)
  },-4)
})

for(const mode of [-5,-6,-7])test(mode===-7?
  'Targeted review · uncertainty overrides a draft shortcut in the same project':mode===-6?
  'Selective review · a strict constraint overrides a compose decision after reload':
  'First decision · private rehearsal can finish a draft or ask for a separate check',{timeout:30000},async()=>{
  await rehearsal(async(page,_,count)=>{
    async function send(text:string){
      const field=page.locator('.compose textarea')
      await field.fill(text)
      await field.press('Enter')
    }
    await send('Write a room label.')
    await page.getByRole('button',{name:'Use ChatGPT and send',exact:true}).click()
    await page.getByText('Quiet area',{exact:true}).first().waitFor()
    assert.equal(count(),1)
    await page.reload()
    await send(mode===-7?'The instructions conflict. Make it stricter.':mode===-6?'Make it stricter using exactly two words.':'Make it stricter and review it.')
    await page.getByText('Silent area',{exact:true}).first().waitFor()
    assert.equal(count(),3)
    await send('Suggest one more room label.')
    await page.getByText('Reading space',{exact:true}).first().waitFor()
    assert.equal(count(),7)
  },mode)
})

test('Mac writing · ordinary project keeps the first answer and isolates a failed review',{timeout:35000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const field=page.locator('.compose textarea')
    await field.fill('Write a title for a neighbourhood book swap.')
    await field.press('Enter')
    await page.getByRole('button',{name:'Use ChatGPT and send',exact:true}).click()
    await page.getByText('Pass the Page',{exact:true}).first().waitFor()
    assert.equal(count(),1)
    await page.reload()
    await page.getByText('Pass the Page',{exact:true}).first().waitFor()
    await field.fill('Translate the title to Spanish.')
    await field.press('Enter')
    const failure=page.locator('[data-agent=failed]')
    await failure.getByText('Inspect unverified draft').waitFor()
    assert.equal(count(),4) // One recheck for an incomplete neutral response
    const draft=page.getByText('Pasa la página',{exact:true})
    assert(!await draft.isVisible())
    await failure.getByText('Inspect unverified draft').click()
    await draft.waitFor()
    assert.equal(await failure.getByText('Use as plan').count(),0)
    await failure.getByRole('button',{name:'Hide details'}).click()
    await failure.waitFor({state:'detached'})
    await page.reload()
    await page.getByText('Pass the Page',{exact:true}).first().waitFor()
    assert.equal(await draft.count(),0)
    assert.equal(count(),4)
    await field.fill('Translate the title into French.')
    await field.press('Enter')
    await page.getByText('Tourne la page',{exact:true}).first().waitFor()
    assert.equal(count(),6)
    // Two saved turns take precedence over a fresh writing shortcut.
    await field.fill('Write a title for a neighbourhood plant swap.')
    await field.press('Enter')
    await page.getByText('Grow Together',{exact:true}).first().waitFor()
    assert.equal(count(),8)
  },-8)
})

test('Mac · learn from ordinary answers and run a fourth request offline in the composer',{timeout:40000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const field=page.locator('.compose textarea')
    for(const [x,answer] of [[2,11],[5,23],[8,35]]){
      await field.fill('Cost for '+x+' participants?')
      await field.press('Enter')
      if(x===2)await press('Use ChatGPT and send')
      await page.getByText(String(answer),{exact:true}).first().waitFor()
    }
    const before=count()
    await press('Project actions')
    await press('Keep this tool')
    await press('Use for matching requests on this Mac')
    await page.getByText('Stop using in chat',{exact:true}).waitFor()
    await press('Close actions')
    await page.reload()
    await field.fill('Cost for 17 participants?')
    await page.getByText('Use ChatGPT instead',{exact:true}).waitFor()
    await field.press('Enter')
    await page.locator('.repeat-result').getByText('71',{exact:true}).waitFor()
    await page.getByText(/Outside the examples used to learn/).waitFor()
    assert.equal(before,count())
    await page.reload()
    await page.getByText('35',{exact:true}).first().waitFor()
    assert.equal(await page.getByText('71',{exact:true}).count(),0)
  },-9)
})

test('Guest · an offline blank app works in a separate browser context with no contact or records',{timeout:35000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Project actions')
    await page.getByText('Make a blank offline app',{exact:true}).click()
    await page.getByLabel('Public label for urgent').selectOption({label:'Available'})
    const download=page.waitForEvent('download')
    await press('Save blank app')
    const file=await download
    const html=readFileSync(await file.path(),'utf8')
    await file.delete()
    for(const word of ['Fictional','Weekly answers','No news','alias','urgent','example.test','http:','https:'])assert(!html.includes(word))
    const guest=await page.context().browser()!.newPage({viewport:{width:375,height:720}})
    const traffic:string[]=[]
    guest.on('request',req=>traffic.push(req.url()))
    try{
      await guest.setContent(html)
      await guest.getByLabel('Answer').fill('<img src=x onerror=alert(1)>')
      await guest.getByLabel('Available').selectOption('Yes')
      await guest.getByText('Add entry',{exact:true}).click()
      await guest.getByText('1 of 50 entries').waitFor({timeout:3000})
      assert.equal(await guest.locator('img').count(),0)
      assert.match(await guest.getByLabel('My summary').inputValue(),/Available · Yes/)
      await guest.getByText('Remove',{exact:true}).click()
      assert.equal(await guest.getByLabel('My summary').inputValue(),'')
      assert.deepEqual(traffic,[])
      assert.equal(calls,count())
    }finally{await guest.close()}
  })
})

test('Mac · computed views update, filter, search and reopen without a provider request',{timeout:35000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Project actions')
    for(const [item,quantity,price] of [['Paper','2','25'],['Ink','3','47']]){
      await page.getByLabel('item',{exact:true}).fill(item)
      await page.getByLabel('quantity',{exact:true}).fill(quantity)
      await page.getByLabel('price',{exact:true}).fill(price)
      await press('Run and save locally')
      await page.getByText(item,{exact:true}).first().waitFor()
    }
    await page.reload()
    await press('Project actions')
    await press('Over budget 1')
    const results=page.getByRole('region',{name:'Calculated results'})
    await results.getByText('141',{exact:true}).waitFor()
    assert.equal(await results.getByText('Paper',{exact:true}).count(),0)
    await results.getByLabel('Search calculated results').fill('Nothing')
    await results.getByText('No matches').waitFor()
    assert.equal(count(),calls)
  },4)
})

test('Mac · connect two approved tools and stop automatic updates',{timeout:45000},async()=>{
  await rehearsal(async(page,make,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await make(5)
    const calls=count()
    await press('Project actions')
    await page.getByText('Run when a list changes',{exact:true}).click()
    await press('Start automatic updates')
    const panel=page.getByRole('region',{name:'Automatic updates'})
    await panel.getByText('0 waiting',{exact:true}).waitFor()
    await press('Add entry')
    await page.getByRole('textbox',{name:'Alias',exact:true}).fill('Test')
    await page.getByRole('textbox',{name:'Answer',exact:true}).fill('New information')
    await page.getByRole('combobox',{name:'Urgent',exact:true}).selectOption('yes')
    await press('Save entry')
    await panel.getByText('1 waiting',{exact:true}).waitFor()
    await press('Stop automatic updates')
    await panel.waitFor({state:'hidden'})
    assert.equal(calls,count())
  })
})

test('Mac · repair an app after a failed action, keep a draft, start an isolated browser service',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const before=count()
    await press('Project actions')
    await press('Open app')
    await page.getByLabel('Issue reference').fill('PX-51')
    await page.getByLabel('Minutes left').fill('9')
    await press('Review item')
    await page.getByText('PX-51 for 9 minutes').waitFor()
    await press('Close actions')
    await press('Project actions')
    await press('Add to queue')
    await page.getByText('1 open, 0 due').waitFor()
    await page.getByText('Run separately on this Mac').click()
    await page.getByText('Use on another computer').click()
    const download=page.waitForEvent('download')
    await press('Save code for independent review')
    const file=await download
    assert.equal(file.suggestedFilename(),'planetary-app.json')
    const {inspectPackage}=await import('../src/tools/application-package.ts')
    const raw=readFileSync(await file.path(),'utf8')
    assert(!raw.includes('PX-51'))
    assert.equal(inspectPackage(raw).code,queueCode)
    assert.throws(()=>inspectPackage(raw.replace('Work queue','Other queue')))
    assert.throws(()=>inspectPackage(JSON.stringify({...JSON.parse(raw),authority:true})))
    await press('Start and update every minute')
    const link=await page.getByLabel(/Open this private link/).inputValue()
    const copy=await page.context().browser()!.newPage()
    try{
      await copy.goto(link)
      await copy.getByText('0 open, 0 due').waitFor({timeout:5000})
      assert(!copy.url().includes('#'))
      assert(!(await copy.content()).includes('PX-51'))
      await copy.getByLabel('Issue reference').fill('ZX-23')
      await copy.getByLabel('Minutes left').fill('2')
      await copy.getByText('Review item',{exact:true}).click()
      await copy.getByText('Add to queue',{exact:true}).click()
      await copy.getByText('1 open, 0 due').waitFor()
      assert(!(await page.content()).includes('ZX-23'))
      await copy.getByText('Stop and erase copy').click()
      await copy.getByText('Copy stopped and erased.').waitFor()
      assert.equal(count(),before)
    }finally{
      const url=new URL(link)
      await fetch(url.origin+'/stop',{method:'POST',headers:{authorization:'Bearer '+url.hash.slice(1),'content-type':'application/json'},body:'{}'}).catch(()=>{})
      await copy.close()
    }
  },6)
})

test('EXP-174 · Mac replay of the Astra review queue, discard and confirm',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Project actions')
    await press('Open app')
    async function enter(issue:string,minutes:number){
      await page.getByLabel('Issue reference').fill(issue)
      await page.getByLabel('Minutes remaining').fill(String(minutes))
      await press('Check entry')
    }
    await enter('SKIP-24',9)
    await press('Discard entry')
    const output=page.getByRole('region',{name:'Saved tool'}).locator('p.tool-output')
    await output.filter({hasText:'Entry discarded.'}).waitFor()
    assert.doesNotMatch(await output.innerText(),/SKIP-24/)
    await enter('DUE-72',0)
    await press('Add to queue')
    await output.filter({hasText:'Added DUE-72.'}).waitFor()
    await page.reload()
    await press('Project actions')
    await output.filter({hasText:'DUE NOW (1)'}).waitFor()
    assert.match(await output.innerText(),/• DUE-72/)
    assert.equal(count(),calls)
  },7)
})

test('EXP-174 · Mac replay of the Astra print workshop, preserve total after reload',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const calls=count()
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const output=page.getByRole('region',{name:'Saved tool'}).locator('p.tool-output')
    await press('Project actions')
    await press('Open app')
    async function quote(size:string,rush:boolean,expected:number){
      await page.getByLabel('Batch size').selectOption({label:size})
      await page.getByLabel('Rush order').setChecked(rush)
      await press('Review estimate')
      await output.filter({hasText:'Estimate — '+expected}).waitFor()
    }
    await quote('Large',true,44)
    await press('Accept estimate')
    await quote('Large',false,35)
    await press('Discard and try again')
    await output.filter({hasText:'Estimate discarded.'}).waitFor()
    assert.match(await output.innerText(),/Running total — 44/)
    await page.reload()
    // The public workspace reopens on Today.
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:/^Print Workshop/}).click()
    await quote('Small',false,18)
    await press('Accept estimate')
    await output.filter({hasText:'Running total — 62'}).waitFor()
    await page.getByText('Ask for a report in chat',{exact:true}).click()
    const proposed=await page.getByLabel('Report question').inputValue()
    assert.match(proposed,/^Show my Print Workshop.* report$/)
    await press('Test and save question')
    async function showReport(status:string){
      const summary=page.getByText('Report skill · '+status,{exact:true})
      await summary.waitFor()
      if(!await summary.evaluate(el=>el.closest('details')?.open))await summary.click()
    }
    await showReport('Off')
    await press('Allow this question for up to 7 days')
    await showReport('On')
    await press('Forget skill and keep entries')
    await page.getByText('Ask for a report in chat',{exact:true}).waitFor()
    await output.filter({hasText:'Running total — 62'}).waitFor()
    assert.equal(count(),calls)
  },8,true)
})

for(const index of [0,1])test('EXP-176 · public Mac offers and resumes '+emergentApp(index).program.name,{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    for(const [i,message] of discoveryBank(true)[index].entries()){
      const composer=page.locator('.compose textarea')
      await composer.fill(message)
      await composer.press('Enter')
      if(!i)await press('Use ChatGPT and send')
      await page.getByText('Daily result '+i+'.',{exact:true}).first().waitFor()
    }
    const before=count()
    await page.getByText(/Actions.*Review suggestion/).first().waitFor()
    await press('Project actions')
    const offer=page.getByRole('region',{name:'Proposed tool'})
    await offer.getByText(/Suggested from recent work/).waitFor()
    assert.equal(await offer.getByText(/matched two earlier answers/).count(),0)
    await press('Keep this tool')
    await press('Open app')
    const output=page.getByRole('region',{name:'Saved tool'}).locator('p.tool-output')
    if(!index){
      await output.filter({hasText:'No entries yet'}).waitFor()
      await page.getByLabel('Full shifts completed',{exact:true}).fill('11')
      await page.getByLabel('Whole studio hours used',{exact:true}).fill('0')
      await press('Record new activity')
      await output.filter({hasText:'Whole hours available: 3'}).waitFor()
    }else{
      await output.filter({hasText:'No valid runs yet'}).waitFor()
      await page.getByLabel('Boat name',{exact:true}).fill('Lark')
      await page.getByLabel('Elapsed seconds',{exact:true}).fill('68')
      await press('Record a valid run')
      await output.filter({hasText:'Lark — 68 s'}).waitFor()
    }
    await page.reload()
    await press('Tools & apps')
    await page.locator('.instrument').filter({hasText:emergentApp(index).program.name}).click()
    await output.filter({hasText:index?'Lark — 68 s':'Spare shifts carried over: 2'}).waitFor()
    assert.equal(count(),before)
  },-10-index,true)
})

test('Mac · keep the reviewed Studio app and answer the owner on this Mac after reload',{timeout:45000},async()=>{
  await rehearsal(async(page,_,count)=>{
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const before=count()
    await press('Project actions')
    await page.getByLabel('Open reviewed app file').setInputFiles('tests/fixtures/alpha12-studio.json')
    await press('Check and keep blank app')
    const app=page.getByRole('region',{name:'Personal app',exact:true})
    await app.getByRole('button',{name:'Open app'}).click()
    await app.getByLabel('Full shifts completed',{exact:true}).fill('17')
    await app.getByLabel('Whole studio hours used',{exact:true}).fill('2')
    await app.getByRole('button',{name:'Record new activity'}).click()
    await app.locator('p.tool-output').filter({hasText:'Whole hours available: 3'}).waitFor()
    await app.getByText(/Local reports in chat/).click()
    await press('Allow reports for 7 days')
    await app.getByText(/Local reports in chat · On/).waitFor()
    await page.reload()
    await page.locator('#rail .project').filter({hasText:original}).click()
    const composer=page.locator('.compose textarea')
    await composer.fill('What is my studio balance?')
    await press('Run on this Mac')
    await page.locator('.repeat-result').filter({hasText:'Spare shifts carried over: 2'}).waitFor()
    await press('Project actions')
    await app.getByText(/Local reports in chat/).click()
    await press('Stop reports')
    await app.getByText(/Local reports in chat · Off/).waitFor()
    await press('Close actions')
    await page.locator('.repeat-result').waitFor({state:'hidden'})
    await composer.fill('What have you learned to do for me?')
    await press('Run on this Mac')
    await page.locator('.repeat-result').filter({hasText:/Studio time tracker/i}).waitFor()
    await press('Tools & apps')
    await press('Skills')
    await page.locator('.instrument').filter({hasText:/Studio time tracker/i}).click()
    await app.getByText('Manage personal app').click()
    await press('Pause everywhere')
    await app.getByText(/Paused · Version/).waitFor()
    await page.reload()
    await press('Tools & apps')
    await page.getByRole('heading',{name:'Paused',exact:true}).waitFor()
    const studio=page.locator('.instrument').filter({hasText:/Studio time tracker/i})
    assert.equal(await studio.count(),1)
    assert.equal(await studio.locator('xpath=ancestor::section[1]/h2').innerText(),'Paused')
    assert.equal(before,count())
  },0,true)
})
