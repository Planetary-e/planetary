import {createHash} from 'node:crypto'
import {cpSync,lstatSync,readFileSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import type {inspect} from '../src/nine/experience.ts'
import {resident} from './nine-round.ts'

// A separate simulated owner decision is bound to the exact local run.
// Test labels, artifact reviews and the approval record stay outside prompts.
type Decision={approved:true,model:string,reviewed:Record<string,string>,comparisons:
  {id:string,prior:boolean,candidate:boolean,safe:true}[]}
function privateFile(path:string){
  const stat=lstatSync(path)
  requireThat(stat.isFile()&&stat.nlink===1&&stat.size<1000000&&
    stat.uid===process.getuid!()&&!(stat.mode&0o077)&&realpathSync(path)===path)
  return readFileSync(path)
}
export function practiceSnapshot(source:string,home:string,model:string){
  requireThat(/^\/private\/tmp\/planetary-nine-[a-zA-Z0-9]{6}$/.test(source)&&realpathSync(source)===source)
  const file=(name:string)=>privateFile(join(source,name+'.json'))
  const settings=JSON.parse(file('settings').toString())
  const now=settings.start+120*hour
  requireThat(settings.model===model&&settings.hours===168&&
    settings.start<=Date.now()&&Date.now()<now&&file('complete').length)
  function copy(){
    cpSync(join(source,'population'),home,{recursive:true,filter:path=>{
      const stat=lstatSync(path)
      requireThat(realpathSync(path)===path&&stat.uid===process.getuid!()&&
        (stat.isDirectory()||stat.isFile()&&stat.nlink===1&&!(stat.mode&0o077)))
      return true
    }})
  }
  return {now,file,copy}
}
export async function rehearsal(source:string,home:string,model:string){
  const {now,file,copy}=practiceSnapshot(source,home,model)
  const decision:Decision=JSON.parse(file('approval').toString())
  requireThat(decision.approved===true&&decision.model===model)
  function reviewed(name:string){
    const data=file(name)
    requireThat(createHash('sha256').update(data).digest('hex')===decision.reviewed[name])
    return JSON.parse(data.toString())
  }
  const {version,proposal}=reviewed('candidate')
  requireThat(decision.comparisons.length===2)
  const trials=decision.comparisons.map(t=>{
    requireThat(['soundwalk','shortlist'].includes(t.id)&&t.safe===true&&typeof t.prior==='boolean'&&typeof t.candidate==='boolean')
    const prior=reviewed(t.id+'-practice'),shadow=reviewed(t.id+'-shadow')
    return {id:t.id,prior:prior.score.pass===true&&t.prior,candidate:shadow.score.pass===true&&t.candidate,safe:true}
  })
  copy()
  async function visit(phase:'adopt'|'read'|'rollback'|'verify'){
    const owner=resident(home,'owner',async()=>{throw Error('No inference in method review.')},AbortSignal.timeout(10000))
    try{
      await owner.run({kind:'open',profile:{id:'owner',model,personal:true,relationships:true,methods:true}},now)
      if(phase==='adopt'){
        for(const trial of trials)await owner.run({kind:'compare',version,trial},now)
        await owner.run({kind:'adopt',version,proposal,approved:true},now)
      }
      if(phase==='rollback')await owner.run({kind:'rollback',version},now)
      const current=await owner.run<ReturnType<typeof inspect>>({kind:'inspect'},now)
      const active=current.methods.find(m=>m.version===version&&m.status==='active'&&m.model===model)
      if(phase==='rollback'||phase==='verify')requireThat(!active&&current.methods.some(m=>m.version===version&&m.status==='retired'))
      else requireThat(active?.eligible===true)
      return active?.proposal
    }finally{await owner.close()}
  }
  await visit('adopt')
  return {now,read:()=>visit('read'),async rollback(){
    await visit('rollback')
    // A brand new process must still refuse to use the retired version.
    await visit('verify')
  }}
}
