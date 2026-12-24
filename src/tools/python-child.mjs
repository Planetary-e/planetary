// Fixed adapter. The WASM worker has no mounts, host functions or delegated OS.
import {Monty} from '@pydantic/monty/wasm'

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
  }finally{await session.close()}
}finally{await pool.close()}
