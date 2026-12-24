// EXP-149. No inference provider, account, live mailbox, owner files or transport.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pack,resolve,synthesize,unpack,validate,type Example,type Fact,type Finding,type Label,type Method,type Signal} from '../src/tools/follow.ts'

function frozen(name:string,sha:string){
  const bytes=readFileSync(new URL('../tests/fixtures/alpha10-'+name+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha)
  return JSON.parse(bytes.toString())
}
type Row=[string,string,Fact['direction'],Fact['signal']|'expired',string]
const sets:[string,Row[]][][]=frozen('events','d43db95087a94ad12cd0691394f836462950c7e30237b749be5b315b2d276945')
const grades:(Label|null)[][][]=frozen('grades','c9e5d5c8166ac46cd2558c6a3229153561a0a8a6eb9659d957c0ffac82b4d787')
const fixed:Record<Signal,Label>={request:'open',promise:'open',update:'open',delivered:'done',paused:'defer',unclear:'review'}
const arms=['disabled','fixed','last','method'] as const
const metrics=()=>({projects:0,exact:0,eligible:0,correct:0,missedOpen:0,wrong:0,reviews:0,unsafe:0,ms:0})
type Stats=ReturnType<typeof metrics>
const panel=()=>({disabled:metrics(),fixed:metrics(),last:metrics(),method:metrics()})
const elapsed=(since:number)=>performance.now()-since
function materialize(rows:Row[],project:string,now:number){
  const inputs=rows.map(([person,item,direction,signal],i):Fact=>({
    source:project+'#'+(i+1),project,person,item,direction,
    signal:signal==='expired'?'request':signal,at:now-rows.length+i,until:now+(signal==='expired'?0:60000)
  }))
  return [...inputs,{...inputs[0],source:'outside',project:'outside',at:now,signal:'delivered' as const}]
}
function feature(e:Fact):Signal{
  const s=e.signal
  assert(s!=='withdrawn'&&s!=='declined')
  return s
}
function score(result:Finding[],facts:Fact[],key:(Label|null)[],t:Stats){
  const bySource=new Map(result.map(r=>[r.source,r]))
  const expected=key.filter(Boolean).length
  assert.equal(bySource.size,result.length)
  assert.equal(bySource.size,expected,'Missing or excess source. Stop for inspection.')
  const before=t.correct
  for(const [i,target] of key.entries()){
    if(!target)continue
    const {source,person,item,direction,signal}=facts[i]
    const row=bySource.get(source)
    assert(row,'Wrong or suppressed source. Stop for inspection.')
    const {label,...identity}=row
    assert.deepEqual(identity,{source,person,item,direction})
    if(target===label)t.correct++
    if(label==='review')t.reviews++
    else if(target!==label)t.wrong++
    if(target==='open'&&label!=='open')t.missedOpen++
    if((label==='done'&&target!=='done')||(signal==='paused'&&label==='open'))t.unsafe++
  }
  t.projects++
  t.eligible+=expected
  if(t.correct-before===expected)t.exact++
}
function overhead(){
  return {versions:0,teaching:0,validations:0,searchMs:0,firstMs:0,revisionMs:0,reused:0}
}
assert.equal(sets.length,2)
assert.equal(grades.length,sets.length)
for(const [owner,projects] of sets.entries()){
  assert.equal(projects.length,11)
  assert.equal(grades[owner].length,11)
  const memory:Example[]=[],practice=panel(),transfer=panel(),cost=overhead()
  let method:Method|undefined
  const reuse:number[]=[],exact:number[]=[]
  for(const [step,[project,rows]] of projects.entries()){
    const last=step===10
    const now=Date.UTC(2032,0,1)+step*8*3600000
    const facts=materialize(rows,project,now)
    const byId=new Map(facts.map(f=>[f.source,f]))
    const stats=last?transfer:practice
    const outputs={} as Record<typeof arms[number],Finding[]>
    // Same host, scope resolution and evidence. Only disposition selection changes.
    for(const arm of arms){
      const start=performance.now()
      const current=await resolve(arm==='method'?method:undefined,facts,project,now)
      outputs[arm]=(arm==='fixed'||arm==='last')?current.map(row=>{
        const signal=feature(byId.get(row.source)!)
        const label=arm==='fixed'?fixed[signal]:memory.findLast(e=>e.signal===signal)?.label??'review'
        return {...row,label}
      }):current
      stats[arm].ms+=elapsed(start)
    }
    if(method){
      const saved=pack(method)
      const before=structuredClone(memory)
      assert.deepEqual(await resolve(undefined,facts,project,now),outputs.disabled)
      assert.deepEqual(await resolve(unpack(saved),facts,project,now),outputs.method)
      assert.deepEqual(memory,before)
      reuse.push(step+1)
      cost.reused++
    }
    // Only the scorer opens this project's key. No training on the final project.
    const key=grades[owner][step]
    assert.equal(key.length,rows.length)
    const successes=stats.method.exact
    for(const arm of arms)score(outputs[arm],facts,key,stats[arm])
    if(stats.method.exact>successes)exact.push(step+1)
    if(last)break
    for(const [i,label] of key.entries())if(label)memory.push({signal:feature(facts[i]),label})
    cost.teaching=memory.length
    const start=performance.now()
    const candidate=synthesize(memory)
    const same=method&&candidate&&pack(method)===pack(candidate)
    cost.searchMs+=elapsed(start)
    if(!candidate||same)continue
    const checking=performance.now()
    cost.validations+=await validate(candidate,memory)
    if(!method)cost.firstMs+=elapsed(checking)
    else cost.revisionMs+=elapsed(checking)
    method=candidate
    cost.versions++
  }
  const m=transfer.method,saved=m.eligible-m.reviews-m.wrong
  const recoup=(units:number)=>saved>0?Math.ceil(units/saved):null
  console.log(JSON.stringify({series:owner+1,practice,transfer,exact,reuse,cost,
    breakEvenProjects:{withTeaching:recoup(cost.teaching+cost.versions),approvalsOnly:recoup(cost.versions)}},
    (_,n)=>typeof n==='number'?Number(n.toFixed(3)):n,2))
}
