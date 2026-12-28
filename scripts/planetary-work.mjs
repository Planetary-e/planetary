// Run from the trusted Planetary checkout in an owner-directed local coding
// session. Never launch an agent, contact a provider or load workspace files.
import {lstatSync,readdirSync,realpathSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {connect} from 'node:net'

async function exchange(){
  const [op,id,...extra]=process.argv.slice(2)
  if(extra.length||!(op==='read'&&id===undefined||op==='report'&&/^[a-f0-9-]{36}$/.test(id)))throw Error()
  const dir=join(homedir(),'Library/Application Support/Planetary/Daily Public/Personal Node/d')
  const info=lstatSync(dir)
  if(!info.isDirectory()||realpathSync(dir)!==dir||info.uid!==process.getuid()||(info.mode&0o077))throw Error()
  const paths=readdirSync(dir).filter(name=>/^[0-9a-f]{8}$/.test(name)).map(name=>join(dir,name))
  const active=[]
  for(const path of paths){
    const stat=lstatSync(path)
    if(!stat.isSocket()||stat.uid!==process.getuid()||Buffer.byteLength(path)>103)continue
    // A Mac crash may leave an inactive socket name. Never delete or replace it.
    const available=await new Promise(resolve=>{
      const peer=connect(path)
      const finish=value=>{peer.destroy();resolve(value)}
      peer.once('error',()=>finish(false)).once('connect',()=>finish(true)).setTimeout(500,()=>finish(false))
    })
    if(available)active.push(path)
  }
  if(active.length!==1)throw Error()
  const message={op}
  if(op==='report'){
    if(process.stdin.isTTY)throw Error()
    let text=''
    for await(const part of process.stdin.setEncoding('utf8')){
      text+=part
      if(text.length>4001)throw Error()
    }
    message.id=id
    message.text=text.trim()
  }
  const socket=connect(active[0])
  socket.setTimeout(3000,()=>socket.destroy())
  socket.end(JSON.stringify(message))
  let raw=''
  for await(const part of socket.setEncoding('utf8')){
    raw+=part
    if(raw.length>8192)throw Error()
  }
  const answer=JSON.parse(raw)
  if(op==='report'){
    if(answer.received!==true)throw Error()
    console.log('Report available for owner review in Planetary. It has not been saved to the project.')
  }else{
    const {id,ref,checked,base,request,until}=answer
    if(!/^[a-f0-9-]{36}$/.test(id)||!/^([a-f0-9]{40})$/.test(base)||
      !/^(pull\/[1-9][0-9]{0,15}|commit\/[a-f0-9]{40})$/.test(ref)||
      typeof request!=='string'||request.length>400||!Number.isSafeInteger(checked)||!Number.isSafeInteger(until)||Date.now()>=until)throw Error()
    console.log(JSON.stringify({id,source:'https://github.com/Planetary-e/planetary/'+ref,checked,base,request,until}))
  }
}
exchange().catch(()=>{
  console.error('No matching open request. Check Today in the public Mac workspace and the report ID and length.')
  process.exitCode=1
})
