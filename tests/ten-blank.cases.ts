import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {build} from 'vite'
import {guestPage} from '../web/blank-sheet.ts'

const definition=JSON.stringify({version:1,width:2,formulas:['$1 $2 -','@1 sum']})

test('Guest export refuses private fields and executable text before building the document',()=>{
  const parsed=JSON.parse(definition)
  for(const field of [{rows:[[7,5]]},{owner:'Fictional'},{labels:['alpha']},{authority:true},
    {formulas:['</textarea><script>alert(1)</script>']},{formulas:['$3 sum']}])
    assert.throws(()=>guestPage(JSON.stringify({...parsed,...field})))
  const page=guestPage(definition)
  assert(page.includes(definition))
  assert(page.includes("default-src 'none'"))
  assert(!page.includes('unsafe-inline')&&!page.includes('unsafe-eval'))
})

test('The production guest file works offline, clears stale results and copies only a blank program',async()=>{
  // Exercise minified functions. A helper accidentally captured from a
  // module would otherwise break the copy only after leaving the Mac app.
  const result=await build({configFile:false,logLevel:'silent',build:{
    write:false,lib:{entry:'web/blank-sheet.ts',formats:['iife'],name:'GuestSheet'}
  }})
  const bundle=Array.isArray(result)?result[0]:result
  if(!('output' in bundle))throw Error('Missing guest bundle')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const root=mkdtempSync(join(tmpdir(),'planetary-sheet-'))
  try{
    const owner=await browser.newPage()
    await owner.addScriptTag({content:bundle.output[0].code})
    const html=await owner.evaluate(blank=>(window as any).GuestSheet.guestPage(blank) as string,definition)
    await owner.close()
    const file=join(root,'blank.html')
    writeFileSync(file,html)
    const url=pathToFileURL(file).href
    const page=await browser.newPage({viewport:{width:375,height:720}})
    page.setDefaultTimeout(2500)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>{
      if(route.request().url()===url&&route.request().isNavigationRequest())return route.continue()
      errors.push('unexpected request')
      return route.abort()
    })
    // Check exactly what a voluntary copy would disclose without reading
    // or writing to the device clipboard.
    const writes:string[]=[]
    await page.exposeFunction('recordWrite',(text:string)=>writes.push(text))
    await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:(window as any).recordWrite}})})
    await page.goto(url)
    assert.deepEqual(errors,[])
    const input=page.locator('#csv'),output=page.locator('#results p')
    assert.match(await page.locator('ol').innerText(),/Column 1 - Column 2/)
    const text='sales,costs\n100,37\n93,12'
    await page.getByLabel('Open numeric CSV').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from(text)})
    await page.getByText('Review the column order and select Calculate.').waitFor()
    assert.equal(await input.inputValue(),text)
    const run=page.getByRole('button',{name:'Calculate'})
    await run.click()
    assert.deepEqual(await output.allTextContents(),['63 · 81','144'])
    assert.equal(await page.locator('#results svg').count(),1)
    assert.match(await page.locator('ol').innerText(),/sales - costs/)
    await page.locator('summary').click()
    assert.equal(await page.locator('#definition').inputValue(),definition)
    assert.deepEqual(writes,[])
    await page.getByRole('button',{name:'Copy formulas'}).click()
    await page.getByText('Copied the blank definition.').waitFor()
    assert.deepEqual(writes,[definition])
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await input.fill('sales,costs,time\n1,2,3\n2,3,4')
    assert.equal(await output.count(),0)
    await run.click()
    assert.match(await page.locator('#message').innerText(),/No results/)
    await input.fill('privateName,qty\n1,2\n3,4')
    await run.click()
    await page.getByRole('button',{name:'Clear'}).click()
    assert.equal(await input.inputValue(),'')
    assert.equal(await output.count(),0)
    assert(!(await page.locator('body').innerText()).includes('privateName'))
    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
    rmSync(root,{recursive:true,force:true})
  }
})
