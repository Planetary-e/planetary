import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {requireThat} from '../policy.ts'

export const author=' To create a reusable interactive tool use build with proposal a single JavaScript function expression (input,state)=>({text:"...",state:{...}}) under 6000 bytes, no markdown. Set next to its short name, evidence to a JSON string containing one realistic example input object (1-5 simple ASCII field names, max 24 chars, string/number/boolean values, defines field types), question to none. State starts as {} and carries over. Synchronous, pure, no APIs, time or random. Handle missing data. After seeing the preview finish with a separate answer or correct the tool.'

// Only installed host adapters can execute a definition. Nothing in a tool
// supplies a command, package, permission, storage path or host callback.
export async function run(request:string,signal:AbortSignal){
  const paths=['./software-child.mjs','../../node_modules/@jitl','../../node_modules/quickjs-emscripten-core']
    .map(p=>fileURLToPath(new URL(p,import.meta.url)))
  const child=spawn(process.execPath,['--permission','--max-old-space-size=64',...paths.map(p=>'--allow-fs-read='+p),paths[0]],{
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
