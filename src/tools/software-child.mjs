// Fixed adapter. Only the guest interpreter parses generated source.
import variant from '@jitl/quickjs-wasmfile-release-sync'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'

process.stdin.setEncoding('utf8')
let request=''
for await(const chunk of process.stdin)request+=chunk
const {code,input,state}=JSON.parse(request)
const engine=await newQuickJSWASMModuleFromVariant(variant)
const runtime=engine.newRuntime()
runtime.setMemoryLimit(8*1024*1024)
runtime.setMaxStackSize(256*1024)
const until=performance.now()+150
runtime.setInterruptHandler(()=>performance.now()>=until)
const guest=runtime.newContext()
try{
  const args=JSON.stringify(JSON.stringify([input,state]))
  const result=guest.evalCode('"use strict";delete globalThis.Date;delete Math.random;JSON.stringify(('+code+'\n)(...JSON.parse('+args+')))')
  // Never traverse a guest object, error, getter or proxy in the parent.
  if(result.error){
    result.error.dispose()
    process.exitCode=1
  }else{
    try{
      if(guest.typeof(result.value)!=='string')process.exitCode=1
      else process.stdout.write(guest.getString(result.value))
    }finally{result.value.dispose()}
  }
}finally{guest.dispose();runtime.dispose()}
