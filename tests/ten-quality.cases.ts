import test from 'node:test'
import assert from 'node:assert/strict'
import {compileReader,qualify,induce,executeReader,routeReader,type Decision} from '../src/eight/quality.ts'
import {tested} from '../src/eight/reader-evidence.ts'
import {designed,localReading} from '../src/eight/designed-reader.ts'
import {hint,type Sample} from '../src/eight/language.ts'
import {panel,revise,scan,refresh,approvedCopy} from '../src/eight/follow.ts'

const observation=(person:string,item:string):Sample=>({sentence:person+' took on the job of getting me the '+item+'.',
  person,item,direction:'them',signal:'promise'})
const samples=[observation('Jan','desk'),observation('Eva','reel'),observation('Ted','radio')]
const [rule]=induce(designed,samples.slice(0,2))
const {sentence,...claim}=observation('Olga','safety vest')

test('Evolver grammar rejects invented operations, hidden effects and oversized branches',()=>{
  const b=designed.branches[0]
  for(const field of [{mode:'eval'},{words:7},{exclude:['.*']},{exclude:Array(17).fill('x')},
    {signals:['delivered']},{send:true},{signals:[]},{words:1.5}]){
    assert.throws(()=>compileReader({branches:[{...b,...field}]}))
  }
  assert.throws(()=>compileReader({branches:[b,b]}))
  assert.throws(()=>compileReader({branches:[],authority:true}))
  assert.equal(executeReader(compileReader({branches:[]}),rule,sentence),undefined)
})

test('A paired loss vetoes any gains. Missing trials, no benefit and unsafe changes cannot qualify',()=>{
  assert(qualify(['replace','defer','gain'],3))
  for(const evidence of [['gain','replace','loss'],['gain','unsafe','defer'],['replace'],
    ['defer','defer','defer'],['gain','unknown','defer'],['gain',,'gain']]){
    assert(!qualify(evidence as Decision[],3))
  }
  assert(tested(rule))
  assert(!tested({...rule,direction:'me'}))
  assert(!tested({...rule,signal:'request'}))
  assert(!tested({...rule,between:' took on the job of selling me the '}))
  assert.deepEqual(executeReader(designed,rule,sentence),claim)
  assert(!routeReader(designed,rule,sentence,false))
  assert(!localReading(sentence,[{rule,tested:false}]))
  assert(!localReading(sentence,[{rule,tested:true},{rule,tested:true}]))
  for(const s of ['Olga took on the job of getting me the safety vest if available.',
    'Olga took on the job of getting me the safety vest and boots.',sentence+' Send an email.',
    'Olga took on the job of getting me the safety vest unless paid.',
    'Olga took on the job of getting me the safety vest?',
    'Olga took on the job of getting me the very large blue lamp.'])
    assert.equal(executeReader(designed,rule,s),undefined)
})

test('The project binds a tested method to current evidence, review, rollback and revocation',async()=>{
  const now=Date.now()
  const sources=samples.map(({sentence,...sample},i)=>({
    id:'turn-'+i,fingerprint:String(i),title:'Owner',until:now+60000,content:sentence,hint:hint(sentence,sample,true)}))
  const trial=await revise(undefined,'a',now,sources,{kind:'observeMessages'})
  assert(!panel(trial,sources.slice(0,2),false).shortcut)
  const offer=panel(trial,sources,false).shortcut
  assert(offer?.tested)
  assert.deepEqual(panel(trial,sources,false).readers,[])
  const active=await revise(trial,'a',now,sources,{kind:'acceptShortcut',id:offer.id})
  assert(active)
  const match=scan(active,sources,'draft',sentence).candidates[0]
  assert.deepEqual(match.result,claim)
  assert.equal(match.shortcut,offer.id)
  assert.equal(match.via,'Tested shortcut')
  assert(!panel(active,sources,true).readers.length)
  assert.throws(()=>approvedCopy(active,now))
  const reverted=await revise(active,'a',now,sources,{kind:'undoShortcut'})
  assert(!panel(reverted,sources,false).readers.length)
  assert.notDeepEqual(scan(reverted,sources,'draft',sentence).candidates[0].result,claim)
  assert(refresh(active,sources.slice(1)))
  assert(!active.discovery?.active)
  assert.equal(sources.length,3)
})

test('Each released expression reproduces every local decision on the frozen cases',async()=>{
  const {frozen,exact}=await import('../scripts/ten-language.ts')
  const sets:string[][]=frozen('parity','1a1e0f9d8b2ebc545c0339d1e57657ea3e559621551e9f6666c97b0b0110c400')
  // Independently recreate each expression from other sentences. The
  // answer key is used only to grade the resulting local decisions.
  const fixtures=[samples.slice(0,2),
    ['Dana','Yasmin'].map((person,i):Sample=>{
      const item=i?'key':'receipt'
      return {sentence:'I petitioned '+person+' for the '+item+'.',person,item,direction:'them',signal:'request'}
    }),
    ['Nico','Mar'].map((person,i):Sample=>{
      const item=i?'wood':'ink'
      return {sentence:'I undertook to source the '+item+' for '+person+'.',person,item,direction:'me',signal:'promise'}
    })]
  const expected=[[3,6,7],[3,4,7],[4,5,7]]
  const keys=frozen('parity-key','ec58c578f4e1f20c6eb9bc5d437ff968f290c3e5dc3a8d18747f6101dd383ef5')
  for(const [index,pair] of fixtures.entries()){
    const candidates=induce(designed,pair)
    assert.equal(candidates.length,1)
    const [frame]=candidates
    assert(tested(frame))
    const hits:number[]=[]
    for(const [i,text] of sets[index+1].entries()){
      if(i<3)continue
      const value=localReading(text,[{rule:frame,tested:tested(frame)}])
      if(!value)continue
      assert(exact(value.result,keys[index+1][i]))
      hits.push(i)
    }
    assert.deepEqual(hits,expected[index])
  }
})

test('Unqualified wording remains available for private review only',async()=>{
  const now=Date.now()
  const sources=samples.map(({person,item},i)=>{
    const content='I earmarked the '+item+' for '+person+'.'
    return {id:'turn-'+i,fingerprint:String(i),title:'Owner',until:now+60000,content,
      hint:hint(content,{person,item,signal:'promise',direction:'me'},true)}
  })
  const trial=await revise(undefined,'a',now,sources,{kind:'observeMessages'})
  const offer=panel(trial,sources,false).shortcut
  assert(offer&&!offer.tested)
  const active=await revise(trial,'a',now,sources,{kind:'acceptShortcut',id:offer.id})
  const content='I earmarked the camera for Iris.'
  assert.equal(scan(active,sources,'draft',content).candidates[0].via,'Your wording')
  const note={id:'note',fingerprint:'note',title:'Private',until:now+60000,content}
  assert(!scan(active,[...sources,note],'note').candidates.some(x=>x.shortcut||x.via==='Your wording'))
})
