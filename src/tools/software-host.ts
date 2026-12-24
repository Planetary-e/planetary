import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {requireThat} from '../policy.ts'

const runtimes=new Map([
  ['quickjs-1',{file:'software-child.mjs',modules:['@jitl','quickjs-emscripten-core'],flags:[]}],
  ['monty-1',{file:'python-child.mjs',modules:['@pydantic/monty','@opentelemetry','@bytecodealliance/preview2-shim'],flags:['--allow-worker']}]
])

// Only installed host adapters can execute a definition. Nothing in a tool
// supplies a command, package, permission, storage path or host callback.
export async function run(runtime:string,request:string,signal:AbortSignal){
  const adapter=runtimes.get(runtime)
  requireThat(adapter,'This tool needs an unavailable runtime.')
  const paths=['./'+adapter.file,...adapter.modules.map(name=>'../../node_modules/'+name)]
    .map(p=>fileURLToPath(new URL(p,import.meta.url)))
  const child=spawn(process.execPath,['--permission',...adapter.flags,'--max-old-space-size=64',...paths.map(p=>'--allow-fs-read='+p),paths[0]],{
    cwd:paths[1],env:{},stdio:['pipe','pipe','ignore'],signal,killSignal:'SIGKILL'
  })
  const finished=new Promise<boolean>(resolve=>{
    child.once('error',()=>resolve(false))
    child.once('close',code=>resolve(code===0))
  })
  child.stdin.on('error',()=>child.kill('SIGKILL'))
  child.stdin.end(request)
  const chunks:Buffer[]=[]
  let size=0
  try{
    for await(const part of child.stdout){
      size+=part.length
      requireThat(size<=32768)
      chunks.push(part)
    }
    requireThat(await finished,'This tool did not finish safely. Nothing was saved.')
    return Buffer.concat(chunks).toString('utf8')
  }finally{if(child.exitCode===null)child.kill('SIGKILL')}
}
