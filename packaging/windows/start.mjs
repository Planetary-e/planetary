import {join} from 'node:path'
import {unlinkSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const test=process.argv.includes('--smoke')
const root=test?mkdtempSync(join(tmpdir(),'planetary-')):join(process.env.LOCALAPPDATA,'Planetary','Personal Node')
process.env.PLANETARY_RUNTIME=join(root,'workspace')
process.env.PLANETARY_RECOVERY_DIR=join(root,'recovery')
process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witness')
const {firstOwner}=await import('../../scripts/first-owner.ts')
async function start(){
  const app=await firstOwner(undefined,true,{},undefined,{disableCompanion:true},undefined,{},true,{})
  unlinkSync(app.launcher)
  return app
}
if(test){
  const {piLoop}=await import('../../src/eight/pi-loop.ts')
  const operations=[]
  await piLoop(AbortSignal.timeout(30000),()=>{},async()=>operations.length?'complete':'review',async op=>{operations.push(op)})
  assert.deepEqual(operations,['review'])
  for(let n=0;n<2;n++){
    const app=await start()
    try {
      const url=new URL(app.url)
      assert.equal((await fetch(url)).status,200)
      if(!n&&process.argv.includes('--browser')){
        const {chromium}=await import('playwright')
        const browser=await chromium.launch({channel:'msedge'})
        try{
          const page=await browser.newPage({serviceWorkers:'block'})
          await page.route('**/*',route=>new URL(route.request().url()).origin===url.origin?route.continue():route.abort())
          await page.goto(app.url)
          await page.getByRole('button',{name:'Choose AI',exact:true}).click()
          await page.getByRole('button',{name:'ChatGPT',exact:true}).click()
          await page.getByRole('button',{name:'Sign in with ChatGPT',exact:true}).waitFor()
        } finally {await browser.close()}
      }
      const endpoint=url.origin+'/api/objectives'
      const headers={authorization:'Bearer '+url.hash.slice(1),origin:url.origin,'content-type':'application/json'}
      const res=await fetch(endpoint,{headers})
      assert.equal(res.status,200)
      const state=await res.json()
      assert.equal(state.node.daily,undefined)
      assert.equal(state.eight.device.os,process.platform)
      assert.equal(state.eight.auth.state,'disconnected')
      if(!n){
        const created=await fetch(endpoint,{headers,method:'POST',body:JSON.stringify({revision:state.revision,expires:null,command:{kind:'new',goal:'Plan a public exhibition',criterion:'Check lift access'}})})
        assert.equal(created.status,200)
      }else assert(JSON.stringify(state.view).includes('Plan a public exhibition'))
    } finally {await app.close()}
  }
  rmSync(root,{recursive:true,force:true})
  console.log('Project saved and reopened')
}else{
  const app=await start()
  console.log('Planetary - use fictional or public data only. Keep the browser link private. Press Enter to quit.')
  execFileSync(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command','Start-Process ([Console]::In.ReadToEnd())'],{input:app.url,timeout:15000})
  process.stdin.once('data',async()=>{await app.close();process.exit(0)})
}
