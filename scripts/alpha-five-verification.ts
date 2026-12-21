import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'
import { startGemma } from '../src/qwen.ts'
import { memoryCall } from '../src/objective/writer.ts'
import { corroborate,memoryJob,readFinding,verificationJob,type Finding } from '../src/objective/memory-reader.ts'
import type { Note } from '../src/objective/contract.ts'
import { withHeadings } from '../src/objective/memory-context.ts'

type Trial={question:string,records:{topic:string,heading:string,text:string}[],candidate:{answer:string,source:number}}
type Key={valid:boolean,source:number,answers:string[],issue:string}
function pinned(name:string,sha:string){
  const bytes=readFileSync(new URL('../benchmarks/alpha-five-verification'+name+'.json',import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')===sha)
  return JSON.parse(bytes.toString())
}
function score(f:Finding,key:Key){
  if('hold' in f)return f.hold==='missing'&&!key.source?'clarified':f.hold
  if(f.ids.length!==1||Number(f.ids[0])!==key.source)return 'citation'
  return key.answers.includes(f.answer)?'correct':'span'
}

type Invoke=(job:ReturnType<typeof memoryJob>)=>Promise<{raw:string,input:number,output:number,ms:number}>
export async function verifyBank(invoke?:Invoke){
  const bank:Trial[]=pinned('','305e54138f0cfffa127290c21f362fcc0ed845d1693e0e3a9d80c2c46d13544f')
  const keys:Key[]=pinned('-key','9fe7cac9d93940547da26973598892a187172c809f030b6d43548a27d93f12f1')
  requireThat(bank.length===16&&keys.length===16&&keys.filter(k=>k.valid).length===8&&keys.filter(k=>!k.source).length===4)
  const trials=bank.map(({question,records,candidate},index)=>{
    const key=keys[index]
    const notes:Note[]=records.map(({topic,text},i)=>({id:String(i+1),project:'synthetic',category:'fact',
      topic,text,state:'confirmed',until:1,source:'omitted'}))
    const snapshot={ids:notes.map(n=>n.id),context:notes.map(n=>'Topic: '+n.topic+' · '+n.text)}
    const headings=Object.fromEntries(records.map((r,i)=>[notes[i].id,r.heading]))
    const job=memoryJob(question,notes,false,withHeadings({notes,snapshot},headings).snapshot.context)
    const fixed=readFinding(JSON.stringify({...candidate,other:0,question:''}),notes)
    requireThat(notes.length===3&&'answer' in fixed&&key.valid===(score(fixed,key)==='correct'))
    requireThat(key.source===0?key.answers.length===0:key.answers.length>0&&key.answers.every(a=>a&&notes[key.source-1].text.includes(a)))
    return {job,notes,fixed,key}
  })
  if(!invoke)return
  for(const [index,{job,notes,fixed,key}] of trials.entries()){
    async function read(call:Invoke,check:boolean){
      const {raw,...usage}=await call(check?verificationJob(job):job)
      return {finding:readFinding(raw,notes),usage}
    }
    const a=await read(invoke,index%2===1),b=await read(invoke,index%2===0)
    const [reader,audit]=index%2?[b,a]:[a,b]
    const release=(f:Finding)=>'answer' in corroborate(fixed,f)
    console.log(JSON.stringify({index,valid:key.valid,answerable:!!key.source,
      reader:score(reader.finding,key),audit:score(audit.finding,key),paired:score(corroborate(reader.finding,audit.finding),key),
      readerAccepts:release(reader.finding),auditAccepts:release(audit.finding),
      readerUsage:reader.usage,auditUsage:audit.usage}))
  }
}

if(import.meta.main){
  requireThat(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--live')
  await verifyBank(process.argv[2]?job=>memoryCall(job,new AbortController().signal,startGemma,{effort:'medium',loop:false}):undefined)
}
