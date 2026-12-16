// Aggregate blinded decisions without exporting raw provider conversations.
import { read } from './intervention-store.ts'
import { bank,batches,hash,efforts,digest,message,neutral } from './intervention-bank.ts'
import { candidate,masks,id,valid,packet,type Grade,type Output } from './intervention-mask.ts'
import { requireThat } from '../src/policy.ts'
import { modelId } from '../src/qwen.ts'
import { report,type Entry,type Row,type Study,type Usage } from './intervention-score.ts'

const cost=new Map<string,Usage>()
function usage(role:string,calls:number,input:number,output:number,ms:number,thinking?:number){
  const row=cost.get(role)??{role,calls:0,input:0,output:0,ms:0,reasoning:0}
  row.calls+=calls; row.input+=input; row.output+=output; row.ms+=ms
  row.reasoning=thinking===undefined||row.reasoning===null?null:row.reasoning+thinking
  cost.set(role,row)
}
function astra(role:string,file:string){
  const data=read(file),u=data.usage
  requireThat(data.model==='gpt-6.3-astra'&&data.effort===(role.includes('low')?'low':'high'))
  usage(role,1,u.input_tokens,u.output_tokens,data.ms,u.reasoning_output_tokens)
  return data.outputs
}
const scores=new Map<string,Grade>()
const audit=[]
const rows:Row[]=[]
for(const [k,ids] of batches.entries()){
  for(const stage of ['first','second']){
    for(const [j,g] of masks(k,stage==='second').entries()){
      const results=astra('grader','judge-'+stage+'-'+k+'-'+j)
      requireThat(g.length===results.length)
      for(const [p,m] of g.entries()){
        requireThat(!scores.has(m.key))
        valid(results[p],m.n)
        scores.set(m.key,results[p])
        if(m.n<36)audit.push({key:m.key,task:m.n,packet:packet(m)})
      }
    }
  }
  const records=['source','suggest','low','high'].map(role=>{
    const group=read(role+'-'+k)
    for(const [i,t] of group.entries()){
      requireThat(ids[i]===t.n)
      usage('local-'+role,t.calls,t.input,t.output,t.ms)
    }
    return group
  })
  for(const e of efforts)for(const name of ['direct','contributor','request','full']){
    const role=name+'-'+e
    astra(role,role+'-'+k)
  }
  for(const [j,n] of ids.entries()){
    const raw=records[0][j]
    requireThat(raw.exchange===digest([bank[n].b,neutral]))
    function entry(out:Output):Entry{
      const g=scores.get(id(n,out))
      requireThat(!!g===!!out.proposal)
      return {action:out.action,bits:g?.bits??'',violation:g?.violation??false,
        words:out.proposal?out.proposal.trim().split(/\s+/).length:0}
    }
    function owner(e:'low'|'high'){
      const handoff=read('contributor-'+e+'-'+k).outputs[j]
      const joint=records[e==='low'?2:3][j]
      requireThat(handoff.share?joint.exchange===digest([bank[n].b,message(handoff.message)]):joint.declined)
      const grade=(a:string)=>entry(candidate(a+'-'+e,k,j))
      return {direct:grade('direct'),request:grade('request'),full:grade('full'),shared:handoff.share,fullDraft:!!joint.proposal}
    }
    rows[n]={local:entry(candidate('source',k,j)),scope:raw.verification.scope,low:owner('low'),high:owner('high')}
  }
}
const data:Study={hash,astra:'gpt-6.3-astra',qwen:modelId,rows,usage:[...cost.values()]}
report(data)
if(process.argv[3]==='audit'||process.argv[3]==='ratings'){
  for(let f=0;f<6;f++){
    const pool=audit.filter(t=>bank[t.task].family===f).sort((a,b)=>a.key.localeCompare(b.key))
    const sample=[pool[0],pool.find(t=>t.task!==pool[0].task)!]
    for(const t of sample)console.log(t.key.slice(0,8),JSON.stringify(process.argv[3]==='audit'?t.packet:scores.get(t.key)))
  }
}else console.log(JSON.stringify(data,null,2))
