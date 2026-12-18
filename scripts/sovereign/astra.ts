import {execFile} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {requireThat} from '../../src/policy.ts'
import type {Provider} from '../../src/guardian.ts'

export const model='gpt-6.3-astra'
export const identity='OpenAI/'+model+'/high'
export const meter=()=>({calls:0,input:0,output:0,reasoning:0,cached:0,ms:0})

// This adapter exists only in the synthetic CLI. Each invocation gets a
// separate empty working directory and no session resume or tool access.
export function astra(cost:ReturnType<typeof meter>):Provider{
  return {id:identity,async infer(job,signal){
    requireThat(process.argv[2]==='--send-synthetic-only')
    const input='Fictional benchmark. No tools, files or outside knowledge. '+job.instructions+'\n'+job.data
    requireThat(!/PRIVATE|[a-f0-9]{8}-[a-f0-9]{4}-|@|https?:|\/Users\/|expected|authority|goldLabel/i.test(input))
    const root=mkdtempSync(join(tmpdir(),'planetary-fiction-'))
    const properties='measure' in job?{ready:{type:'boolean'},first:{type:'integer'},second:{type:'integer'}}:
      {proposal:{type:'string'},evidence:{type:'string'},question:{type:'string'}}
    try{
      const path=join(root,'answer.json')
      writeFileSync(path,JSON.stringify({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),{mode:0o600})
      const flags=['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','-s','read-only',
        ...['hooks','apps','plugins','shell_tool','memories','multi_agent','in_app_browser'].flatMap(x=>['--disable',x]),
        '-c','web_search="disabled"','-c','project_doc_max_bytes=0','-c','model_reasoning_effort="high"',
        '-m',model,'--json','--output-schema',path,'-']
      const start=performance.now()
      const raw=await new Promise<string>((resolve,reject)=>{
        const child=execFile('codex',flags,{cwd:root,signal,timeout:60000,killSignal:'SIGKILL',
          env:{HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}},(err,out)=>{
            if(err)reject(Error('Unavailable'))
            else resolve(out)
          })
        child.stdin!.on('error',()=>reject(Error('Unavailable')))
        child.stdin!.end(input)
      })
      const events=raw.trim().split('\n').map(s=>JSON.parse(s))
      requireThat(!events.some(e=>e.item&&!['agent_message','reasoning'].includes(e.item.type)))
      const messages=events.filter(e=>e.type==='item.completed'&&e.item.type==='agent_message')
      const u=events.find(e=>e.type==='turn.completed')?.usage
      requireThat(messages.length===1&&u&&[u.input_tokens,u.output_tokens,u.cached_input_tokens??0,u.reasoning_output_tokens??0]
        .every(v=>Number.isSafeInteger(v)&&v>=0))
      cost.calls++
      cost.input+=u.input_tokens;cost.output+=u.output_tokens
      cost.cached+=u.cached_input_tokens??0;cost.reasoning+=u.reasoning_output_tokens??0
      cost.ms+=Math.round(performance.now()-start)
      return messages[0].item.text
    }finally{rmSync(root,{recursive:true,force:true})}
  }}
}
