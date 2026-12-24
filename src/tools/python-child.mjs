// Fixed adapter. The WASM worker has no mounts, host functions or delegated OS.
import {Monty,MontyError} from '@pydantic/monty/wasm'

process.stdin.setEncoding('utf8')
let request=''
for await(const chunk of process.stdin)request+=chunk
const {code,input,state}=JSON.parse(request)
const pool=await Monty.create({maxProcesses:1})
try{
  const session=await pool.checkout({
    limits:{maxMemory:8*1024*1024,maxRecursionDepth:64,maxFeedDurationSecs:0.2,maxSuspensions:8,maxTotalSleepSecs:0},
    osPolicy:{datetime:new Date(0),randomStart:{seed:0},sleep:'zero'}
  })
  try{
    const result=await session.feedRun(code+'\nimport json\njson.dumps(tool(data, state))',{
      inputs:{data:input,state},printCallback:()=>{}
    })
    if(typeof result!=='string')throw Error()
    process.stdout.write(result)
  }catch(error){
    // Report only a small, closed category. Guest exception text may contain inputs.
    const type=error instanceof MontyError?error.exception.typeName:''
    process.exitCode=type==='SyntaxError'?20:
      ['ImportError','ModuleNotFoundError','NameError','AttributeError'].includes(type)?21:
      ['ValueError','TypeError','KeyError','IndexError','ZeroDivisionError'].includes(type)?22:
      ['TimeoutError','MemoryError','RecursionError'].includes(type)?23:1
  }finally{await session.close()}
}finally{await pool.close()}
