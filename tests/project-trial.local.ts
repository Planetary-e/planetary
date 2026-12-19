import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import { projectTrial } from '../scripts/project-trial.ts'
import { manual, reply } from './workshop-mail.ts'
import { resultRequest } from '../src/result-mail.ts'

const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
async function submit(p:Page,name:string){
  const done=p.waitForResponse(r=>r.request().method()==='POST')
  await button(p,name).click()
  const response=await done
  if(!response.ok())throw Error(name+' · '+(await response.json()).error)
}
const marker='PRIVATE_BRIEF_SENTINEL'
const labels=['Library lab','Studio annex']
for(const letter of ['A','B'])test('Alpha 3 · existing owner, two nodes and ordinary reply '+letter,{timeout:210000},async()=>{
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
      await submit(a,'I support these options · Save privately')
      assert.equal(network.mail.box.inbox().length,0)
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
      assert(!(await b.locator('body').innerText()).includes(marker))
      for(const label of labels)await b.getByRole('checkbox',{name:new RegExp('^[AB] · '+label)}).check()
      await b.getByRole('checkbox',{name:/I checked that every selected/}).check()
      await b.getByRole('checkbox',{name:/Let Alex email Sam/}).check()
      await submit(b,'Send my choices')
      await submit(a,'Send one email')
      const invitation=network.mail.box.inbox()[0].body
      assert(invitation.includes(goal)&&labels.every(v=>invitation.includes(v)))
      for(const value of [marker,'Foundry hall','650','Inés'])assert(!invitation.includes(value))
      assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
      await reply(join(dir,'venue'),network.mail,'I checked and support '+letter+'. You may share the choice.'+resultRequest)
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
      if(process.env.ALPHA_PREVIEW)await a.screenshot({path:join(process.env.ALPHA_PREVIEW,'connected-'+letter+'.png')})
      await submit(a,'Withdraw shared goal')
      await result.waitFor({state:'hidden',timeout:5000})
      await b.getByText('Closed',{exact:false}).first().waitFor()
      assert(!(await post({kind:'checkGroup'})).ok)
      const baseline=await manual(join(dir,'manual'),'AB','AB',letter,false,{goal,labels})
      assert.equal(baseline.result,letter)
      assert.deepEqual(problems,[])
      assert(!JSON.stringify(network.logs).includes(marker))
      console.log(JSON.stringify({letter,elapsed,actions:counts,email:baseline.elapsed,manualActions:baseline.actions}))
      await a.close()
      await b.close()
    })
    process.env.PLANETARY_RUNTIME=home
    const resumed=await firstOwner()
    try{
      const page=await browser.newPage()
      await page.goto(resumed.url)
      await page.getByText(marker,{exact:true}).waitFor()
      assert.equal(await page.getByText(/Group recommendation/).count(),0)
      await page.close()
    }finally{await resumed.close()}
  }finally{await browser.close();rmSync(root,{recursive:true,force:true})}
})
