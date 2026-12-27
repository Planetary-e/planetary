import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,realpathSync,rmSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {connect} from 'node:net'
import {development} from '../src/eight/development.ts'
import {hour} from '../src/policy.ts'

test('Local coding handoff · one selected public task, untrusted reply, expiry and cancellation',async t=>{
  const home=realpathSync(mkdtempSync('/tmp/p-'))
  const root=join(home,'Library/Application Support/Planetary/Daily Public/Personal Node')
  mkdirSync(root,{recursive:true,mode:0o700})
  const start=Date.now()
  let time=start,open=true
  const desk=development(root,id=>open&&id==='one',()=>time)
  t.after(()=>{desk.clear();rmSync(home,{recursive:true,force:true})})
  const sha='a'.repeat(40)
  const brief={version:1 as const,id:'brief',stamp:start,available:true,
    report:{checked:start,gap:false,changes:[],commits:[{sha,title:'untrusted title'}],pulls:[]}}
  const offer={id:'brief',op:'handoff',project:'one',request:'Review the migration',ref:'commit/'+sha}
  const share=()=>desk.share(offer,brief,'one',()=>true)
  async function helper(args:string[],input='',expected=0){
    const child=spawn(process.execPath,['scripts/planetary-work.mjs',...args],{env:{HOME:home},timeout:5000})
    let output=''
    child.stdout.on('data',data=>{output+=data})
    child.stdin.end(input)
    const [code]=await once(child,'close')
    assert.equal(code,expected)
    return output
  }
  await helper(['read'],'',1)
  for(const field of [{ref:'pull/3'},{id:'old'},{project:'two'},{ref:'file:///x'},{request:'line\nbreak'}]){
    await assert.rejects(desk.share({...offer,...field},brief,'one',()=>true))
  }
  await assert.rejects(desk.share(offer,brief,'one',()=>false))
  await share()
  await assert.rejects(share())
  const id=desk.view('one').task!.id
  assert.equal(desk.view('two').task,undefined)
  await helper(['report',id],'Before reading',1)
  const data=JSON.parse(await helper(['read']))
  assert.deepEqual(data,{id,source:'https://github.com/Planetary-e/planetary/'+offer.ref,
    checked:start,base:sha,request:offer.request,until:start+8*hour})
  for(const text of ['\u202edirection','x'.repeat(4001)])await helper(['report',id],text,1)
  const report='Proposed change\nNo test run'
  await helper(['report',id],report)
  assert.equal(desk.view('one').task?.result,report)
  await helper(['report',id],report,1)
  desk.dismiss({op:'dismiss',ticket:id})
  await share()
  const next=JSON.parse(await helper(['read']))
  assert.notEqual(next.id,id)
  await helper(['report',id],'stale',1)
  assert.throws(()=>desk.dismiss({op:'dismiss',ticket:id}))
  const dir=join(root,'d')
  const old=connect(join(dir,readdirSync(dir)[0]))
  old.on('error',()=>{})
  await once(old,'connect')
  const closed=once(old,'close')
  desk.dismiss({op:'dismiss',ticket:next.id})
  await closed
  await helper(['read'],'',1)
  await share()
  time+=8*hour
  await helper(['read'],'',1)
  assert.deepEqual(desk.view('one'),{})
  await share()
  time--
  assert.deepEqual(desk.view('one'),{})
  await share()
  open=false
  await helper(['read'],'',1)
  assert.deepEqual(desk.view('one'),{})
})
