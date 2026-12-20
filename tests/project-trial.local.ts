import { prepareWorkshop, privateConditions } from './preparation-browser.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import { projectTrial } from '../scripts/project-trial.ts'
import { manual, reply } from './workshop-mail.ts'
import { projectRequest, resultRequest } from '../src/result-mail.ts'

const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
async function submit(p:Page,name:string){
  const done=p.waitForResponse(r=>r.request().method()==='POST')
  await button(p,name).click()
  const response=await done
  if(!response.ok())throw Error(name+' · '+(await response.json()).error)
}
const preparation=process.env.PLANETARY_PREPARATION_TEST==='1'
const marker='PRIVATE_BRIEF_SENTINEL'
const retention=process.env.PLANETARY_KEEP_TEST==='1'
const prospective=process.env.PLANETARY_PROSPECTIVE_TEST==='1'
const procedures=prospective||process.env.PLANETARY_PROCEDURE_TEST==='1'
const comparison=process.env.PLANETARY_OUTCOME_TEST==='1'
const guidance=process.env.PLANETARY_GUIDANCE_TEST==='1'
const learning=guidance||process.env.PLANETARY_LEARNING_TEST==='1'
const evidence=learning||process.env.PLANETARY_EVIDENCE_TEST==='1'
const proof='Private witness'
const quotes=process.env.PLANETARY_QUOTES_TEST==='1'
const labels=['Library lab','Studio annex']
for(const letter of ['A','B'])test('Alpha 3 · existing owner, two nodes and ordinary reply '+letter,{timeout:210000},async()=>{
  const allowed=retention&&letter==='A'
  const selected=labels['AB'.indexOf(letter)]
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-owner-test-')))
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const home=join(root,'alpha-three')
  const problems:string[]=[]
  try{
    process.env.PLANETARY_RUNTIME=home
    const solo=await firstOwner()
    try{
      const page=await browser.newPage()
      await page.goto(solo.url)
      if(quotes){
        await page.getByLabel('Minimum reach').fill('18')
        await submit(page,'Update and reopen')
        const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
        await studio.getByText('Replace with a verified offer').click()
        await studio.getByLabel('Alternative').fill('Studio annex')
        await studio.getByLabel('Base price (€)').fill('585')
        await studio.getByLabel('Required fees (€)').fill('35')
        await studio.getByLabel('What verified this?',{exact:false}).fill('PRIVATE_FEE_SOURCE')
        await submit(page,'Confirm offer and reopen')
      }
      if(preparation)await prepareWorkshop(page)
      if(guidance){
        await page.getByLabel('Where to start',{exact:true}).check()
        await submit(page,'Allow selected trials')
        await submit(page,'Review records')
      }
      if(learning)await submit(page,'Allow automatic wording for 24 hours')
      if(evidence){
        const studio=page.locator('.fo-row').filter({hasText:'Studio annex'}).first()
        await studio.getByText('Review conditions').click()
        await studio.getByLabel('Fictional update').fill(learning?'Waiting for '+proof:proof+' might be available.')
        if(learning)await studio.getByLabel('Required fact').fill(proof+' is available')
        await submit(page,'Save private checks')
        await button(page,'Choose Library lab').waitFor()
        await submit(page,'Yes, confirmed')
      }
      if(procedures){
        await page.getByText('Test a new procedure').click()
        if(prospective){
          await page.getByText('Compare orders as I work').click()
          await page.getByLabel('Allow random changes to question order during this comparison').check()
          await submit(page,'Start private comparison')
        }else await submit(page,'Rehearse with fictional reviews')
        if(comparison)await submit(page,'Stop and restore previous order')
      }
      if(comparison){
        await page.getByText('Compare two approaches').click()
        await submit(page,'Allow comparison for up to 24 hours')
        await submit(page,'Try this approach')
      }
      await page.getByLabel('My next step').fill(marker)
      await submit(page,'Choose Studio annex')
      await page.close()
    }finally{await solo.close()}
    process.env.PLANETARY_RUNTIME=root
    await projectTrial(15780,async(dir,network)=>{
      const start=Date.now(),actions=[0,0]
      const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,i)=>{
        const page=await browser.newPage({viewport:{width:i?390:1180,height:840}})
        page.setDefaultTimeout(75000)
        page.on('request',req=>{
          if(!req.url().startsWith('http://127.0.0.1:'))problems.push('external')
          if(req.method()==='POST'){
            actions[i]++
            if(req.url().endsWith('/api/memory'))problems.push('memory')
          }
        })
        page.on('pageerror',()=>problems.push('browser'))
        await page.goto(url)
        return page
      }))
      const origin=new URL(network.alex).origin
      const auth={authorization:'Bearer '+new URL(network.alex).hash.slice(1),origin,'content-type':'application/json'}
      const project=async()=>(await fetch(origin+'/api/first',{headers:auth})).json()
      const post=async(command:object)=>fetch(origin+'/api/first',{headers:auth,method:'POST',
        body:JSON.stringify({revision:(await project()).revision,index:0,command})})
      const [url,secret]=network.lee.split('#')
      assert(!(await fetch(new URL('/api/first',url),{headers:{authorization:'Bearer '+secret}})).ok)
      await a.getByText(marker,{exact:true}).waitFor({timeout:5000})
      if(preparation){
        assert(!('preparation' in (await project()).p))
        assert(!(await post({kind:'forgetPreparation'})).ok)
        assert(!(await post({kind:'learnPreparation',approved:true})).ok)
        assert(!(await post({kind:'prepareEvidence',approved:true,claims:privateConditions,targets:[]})).ok)
      }
      if(procedures){
        assert(!(await post({kind:'forgetEvolution'})).ok)
        assert(!('evolution' in (await project()).p))
        assert(!(await post({kind:'startEvolution',tour:true,auto:false,approved:true})).ok)
        assert(!(await post({kind:'startProspective',varyOrder:true,auto:true,approved:true})).ok)
      }
      if(comparison){
        assert(!('comparison' in (await project()).p))
        assert(!(await post({kind:'forgetResults'})).ok)
        assert(!(await post({kind:'learnChecks',usual:'first',approved:true})).ok)
        assert(!(await post({kind:'compareResults',skill:'routing',usual:'compare',approved:true})).ok)
      }
      if(learning){
        assert(!('learning' in (await project()).p))
        if(guidance){
          assert(!('guidance' in (await project()).p))
          assert(!(await post({kind:'forgetGuidance',skill:'all'})).ok)
          assert(!(await post({kind:'useGuidance',skill:'routing',choice:'plan',urgent:false})).ok)
        }
        assert(!(await post({kind:'enableLearning',approved:true})).ok)
        assert(!(await post({kind:'stopLearning'})).ok)
      }
      await submit(a,'I support these options · Save privately')
      assert.equal(network.mail.box.inbox().length,0)
      if(quotes){
        const {p}=await project()
        assert.equal(p.projects[0].minimum,18)
        assert.equal(p.projects[0].offers[2].euros,620)
        assert.equal(p.projects[0].offers[2].fee,35)
        assert(!(await post({kind:'quote',slot:2,name:'Studio annex',base:585,fee:100,hours:8,reach:24,source:'Change'})).ok)
      }
      if(evidence)assert(!(await post({kind:'forgetEvidence',slot:2,approved:true})).ok)
      assert(!(await post({kind:'erase'})).ok)
      assert(!(await post({kind:'checkGroup'})).ok)
      await a.getByRole('link',{name:'Open shared goal'}).click()
      await button(b,'Shared goal').click()
      await b.getByLabel('Offer for Alex').fill('I can check both workshop sites.')
      await submit(b,'Publish availability')
      for(const [page,name] of [[a,'Find a contributor'],[a,'Request private channel'],[b,'Allow private channel'],
        [a,'Verify and read offer'],[a,'Invite Lee'],[b,'Accept invitation'],[a,'Send question']] as const)await submit(page,name)
      const goal='Choose one option for Porto workshop'
      await b.getByText(goal,{exact:true}).waitFor()
      const peerText=await b.locator('body').innerText()
      assert(!peerText.includes(marker))
      for(const value of [...privateConditions,proof,'PRIVATE_FEE_SOURCE','€585','€35','€620'])assert(!peerText.includes(value))
      for(const label of labels)await b.getByRole('checkbox',{name:new RegExp('^[AB] · '+label)}).check()
      await b.getByRole('checkbox',{name:/I checked that every selected/}).check()
      await b.getByRole('checkbox',{name:/Let Alex email Sam/}).check()
      const grant=b.getByRole('checkbox',{name:/Let Alex keep only/})
      assert(!await grant.isChecked())
      if(retention)await grant.check()
      await submit(b,'Send my choices')
      await submit(a,'Send one email')
      const invitation=network.mail.box.inbox()[0].body
      assert(invitation.includes(projectRequest))
      assert(invitation.includes(goal)&&labels.every(v=>invitation.includes(v)))
      for(const value of [...privateConditions,proof,marker,'Foundry hall','650','Inés','PRIVATE_FEE_SOURCE','€585','€35','€620'])assert(!invitation.includes(value))
      assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
      await reply(join(dir,'venue'),network.mail,'I checked and support '+letter+'. You may share the choice.'+(allowed?projectRequest:'')+resultRequest)
      await submit(a,'Check test email')
      await submit(a,'Confirm and share '+letter+' · '+selected)
      await b.getByText('Supported proposal '+letter+' · '+selected,{exact:true}).waitFor()
      await submit(a,'Email result to Sam')
      assert(network.mail.box.inbox().at(-1)?.body.includes('option '+letter))
      await a.getByRole('link',{name:'Return to my project'}).click()
      await submit(a,'Check group choice')
      const result=a.getByRole('heading',{name:'Group recommendation · '+selected})
      await result.waitFor({timeout:5000})
      const elapsed=Date.now()-start
      await a.getByText(marker,{exact:true}).waitFor()
      const counts=actions.slice()
      const shown=await project()
      assert.equal(shown.link.result.slot,letter==='A'?0:2)
      assert.equal(shown.p.projects[0].decision.choice,2)
      assert(!JSON.stringify(shown).includes('You may share'))
      assert.deepEqual(shown.outcomes,[])
      assert.equal(!!shown.link.result.keepUntil,allowed)
      if(allowed){
        const approval={kind:'keepGroup',slot:0,expires:shown.link.result.keepUntil,approved:true}
        try{
          await submit(a,'Save group choice privately')
        }catch(error){
          if(!(error instanceof Error)||error.message!=='Save group choice privately · Waiting for the local relay allowance. The deadline stays unchanged.')throw error
          // The first attempt failed closed. Simulate a fresh review after
          // the normal relay window, never a replay of the failed command.
          assert.deepEqual((await project()).outcomes,[])
          console.log('Private copy blocked by relay allowance. Rechecking after one window.')
          await a.waitForTimeout(62000)
          await result.waitFor({state:'hidden',timeout:5000})
          await submit(a,'Check group choice')
          await result.waitFor({timeout:5000})
          const refreshed=await project()
          assert.equal(refreshed.link.result.slot,approval.slot)
          assert.equal(refreshed.link.result.keepUntil,approval.expires)
          assert.deepEqual(refreshed.outcomes,[])
          await submit(a,'Save group choice privately')
        }
        const saved=await project()
        assert.deepEqual(Object.keys(saved.outcomes[0]).sort(),['expires','index','saved','slot'])
        assert.equal(saved.outcomes[0].slot,0)
        assert(!saved.p.outcomes)
        assert(!(await post(approval)).ok)
        await a.getByText('Saved group choice · Library lab',{exact:true}).waitFor({timeout:5000})
      }else{
        assert.equal(await button(a,'Save group choice privately').count(),0)
        assert(!(await post({kind:'keepGroup',slot:shown.link.result.slot,expires:Date.now()+86400000,approved:true})).ok)
      }
      const afterSave=Date.now()-start
      if(process.env.ALPHA_PREVIEW)await a.screenshot({path:join(process.env.ALPHA_PREVIEW,(retention?'copy-':'connected-')+letter+'.png')})
      await submit(a,'Withdraw shared goal')
      await result.waitFor({state:'hidden',timeout:5000})
      await b.getByText('Closed',{exact:false}).first().waitFor()
      assert(!(await post({kind:'checkGroup'})).ok)
      const baseline=await manual(join(dir,'manual'),'AB','AB',letter,false,{goal,labels})
      assert.equal(baseline.result,letter)
      assert.deepEqual(problems,[])
      assert(!JSON.stringify(network.logs).includes(marker))
      if(evidence){
        assert(!JSON.stringify(network.logs).includes(proof))
        assert(!(await b.locator('body').textContent())!.includes(proof))
      }
      console.log(JSON.stringify({letter,elapsed,afterSave,allowed,actions:counts,email:baseline.elapsed,manualActions:baseline.actions}))
      await a.close()
      await b.close()
    })
    process.env.PLANETARY_RUNTIME=home
    const resumed=await firstOwner()
    try{
      const context=await browser.newContext()
      const page=await context.newPage()
      await page.goto(resumed.url)
      await page.getByText(marker,{exact:true}).waitFor()
      if(preparation)await page.getByText('Recurring requirements ready').waitFor()
      if(procedures)await page.getByText(prospective?/Randomized comparison ·/:/Fictional rehearsal ·/).waitFor()
      if(comparison)await page.getByText(/An attempt was skipped/).waitFor()
      if(guidance)await page.getByText('Where to start · Learning · 1/2 choices').waitFor()
      if(learning)await page.getByText('waiting for [subject] → [subject] is available',{exact:true}).waitFor()
      assert.equal(await page.getByText(/Group recommendation/).count(),0)
      const previous=page.getByText('Saved group choice · Library lab',{exact:true})
      if(allowed){
        await previous.waitFor({timeout:5000})
        await page.getByText('Export or erase workspace').click()
        const saving=page.waitForEvent('download')
        await button(page,'Export owner data').click()
        const {readFileSync}=await import('node:fs')
        const exported=readFileSync(await (await saving).path(),'utf8')
        assert(!exported.includes('outcomes')&&!exported.includes('You may share'))
        const tab=await context.newPage()
        await tab.goto(resumed.url)
        const other=tab.getByText('Saved group choice · Library lab',{exact:true})
        await other.waitFor({timeout:5000})
        await submit(page,'Forget group choice')
        await other.waitFor({state:'hidden',timeout:5000})
        await tab.close()
        await previous.waitFor({state:'hidden',timeout:5000})
        await page.reload()
        await page.getByText(marker,{exact:true}).waitFor()
      }
      assert.equal(await button(page,'Forget group choice').count(),0)
      await context.close()
    }finally{await resumed.close()}
  }finally{await browser.close();rmSync(root,{recursive:true,force:true})}
})
