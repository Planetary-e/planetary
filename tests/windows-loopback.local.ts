import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer,request} from 'node:http'
import {once} from 'node:events'
import {sendToWorker} from '../src/windows-loopback.ts'

test('Windows local model traffic only leaves the client for the exact child process',{skip:process.platform!=='win32'},async t=>{
  const received:string[]=[]
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const data of req)body+=data
    received.push([req.headers.authorization,body].join(' '))
    res.end('done')
  })
  t.after(()=>server.close())
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  assert(address&&typeof address!=='string')
  const port=address.port
  async function check(pid:number,alive=true){
    const req=request({host:'127.0.0.1',port,agent:false,method:'POST',
      signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer synthetic'}})
    const result=once(req,'response')
    sendToWorker(req,{port,pid,key:'synthetic',alive:()=>alive},'example')
    const [res]=await result
    res.resume()
  }
  await assert.rejects(check(process.pid+1),/Cannot verify/)
  await assert.rejects(check(process.pid,false),/Cannot verify/)
  await check(process.pid)
  assert.deepEqual(received,['Bearer synthetic example'])
})
