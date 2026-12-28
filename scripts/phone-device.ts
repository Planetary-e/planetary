// Separate development entry point. Never imported by the installed app.
// A trusted Xcode pairing carries only the two public enrollment files.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {randomBytes,randomInt} from 'node:crypto'
import {once} from 'node:events'
import {lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {homedir,networkInterfaces} from 'node:os'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {firstOwner} from './first-owner.ts'
import {phonePair} from './phone-pair.ts'
import {listenPrivateMobile} from '../src/mobile-review.ts'
import {peerHost,loopback} from '../src/peer-route.ts'
import {macPlan} from '../src/eight/mac-plan.ts'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {nodeDirectory} from '../src/runtime.ts'

function tool(path:string,...args:string[]){
  return execFileSync(path,args,{timeout:15000,maxBuffer:1024*1024,encoding:'utf8',
    env:{PATH:'/usr/bin:/bin',HOME:homedir()},stdio:['ignore','pipe','ignore']}).trim()
}
function developer(...args:string[]){return tool('/usr/bin/xcrun','devicectl',...args)}
function connectedPhone(){
  const {devices}=JSON.parse(developer('list','devices','--json-output','-')).result
  const phones=devices.filter((d:{hardwareProperties:{marketingName:string},connectionProperties:{tunnelState:string}})=>
    d.hardwareProperties.marketingName==='iPhone 16 Pro'&&d.connectionProperties.tunnelState==='connected')
  assert.equal(phones.length,1)
  const id=phones[0].identifier
  assert.match(id,/^[a-f0-9-]{36}$/i)
  return id as string
}
function wifi(){
  const address=peerHost(tool('/usr/sbin/ipconfig','getifaddr','en0'))
  assert(address!==loopback&&networkInterfaces().en0?.some(row=>!row.internal&&row.address===address))
  assert(/Hardware Port: Wi-Fi\nDevice: en0\n/.test(tool('/usr/sbin/networksetup','-listallhardwareports')))
  return address
}
function ownerFolder(path:string){
  mkdirSync(path,{recursive:true,mode:0o700})
  const stat=lstatSync(path)
  assert(stat.isDirectory()&&stat.uid===process.getuid!()&&!(stat.mode&0o077)&&realpathSync(path)===path)
  return path
}
let step='Check the development launch options.'
async function trial(){
  process.umask(0o077)
  const [binary,...flags]=process.argv.slice(2)
  assert(process.platform==='darwin'&&process.arch==='arm64')
  assert.deepEqual(flags,['--private-network','--included-chatgpt'])
  assert.match(binary,/^\/private\/tmp\/planetary-device\.[A-Za-z0-9]{8}\/PlanetaryTrial$/)
  assert(realpathSync(binary)===binary&&lstatSync(binary).uid===process.getuid!())
  process.env.PLANETARY_PRIVATE_NETWORK='1'
  step='Use trusted private Wi-Fi on en0.'
  const address=wifi()
  step='Connect one trusted iPhone 16 Pro to Xcode.'
  const id=connectedPhone()
  const domain=['--device',id,'--domain-type','appDataContainer','--domain-identifier','org.planetary.preview.projects']
  const folder=mkdtempSync('/private/tmp/planetary-pair.')
  const base=join(homedir(),'Library/Application Support/Planetary')
  const root=ownerFolder(join(base,'Phone Fictional Trial'))
  process.env.PLANETARY_RUNTIME=root
  delete process.env.PLANETARY_RECOVERY_STATION
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witnesses')
  process.env.PLANETARY_RECOVERY_DIR=join(root,'recovery')
  const name='phone-'+randomBytes(8).toString('hex')
  const port=randomInt(49152,65536)
  const offer=join(folder,'offer.der')
  const response=join(folder,'response.json')
  let credentials:ReturnType<typeof phonePair>|undefined
  let owner:Awaited<ReturnType<typeof firstOwner>>|undefined
  let chat:ReturnType<typeof macPlan>|undefined
  const stop=new AbortController()
  for(const signal of ['SIGINT','SIGHUP','SIGTERM'] as const)process.once(signal,()=>stop.abort())
  try{
    step='Choose Start pairing on your unlocked phone and keep Planetary open.'
    developer('device','copy','from',...domain,'--source','tmp/agent-public','--destination',offer)
    const stat=lstatSync(offer)
    assert(stat.isFile()&&stat.nlink===1&&stat.size<=2048)
    const until=Date.now()+285000
    const end=performance.now()+285000
    const valid=()=>!stop.signal.aborted&&Date.now()<until&&performance.now()<end
    step='Check the phone offer and Mac Secure Enclave.'
    const pair=credentials=phonePair(folder,readFileSync(offer),{name,address,port})
    const book=firstStore('first-owner',Date.now,true,true)
    try{
      const now=Date.now()
      if(!book.workspace())book.saveWorkspace(await change(fresh(now,true),
        {kind:'new',goal:'Draft a fictional developer guide for a demo project',criterion:''},now,stop.signal))
    }finally{book.close()}
    step='Check that the existing Mac ChatGPT connection is available. Another Planetary window may hold it.'
    chat=macPlan(join(base,'Mac Preview/workspace/node-a/peer-first-owner'))
    assert(chat.status().state==='authorized')
    step='Check the temporary Mac workspace and start a fresh pairing.'
    let consumed=false
    owner=await firstOwner(undefined,true,{},undefined,{disableCompanion:true,simulator:{
      until,codes:pair.codes,async begin(store,project){
        assert(valid()&&!consumed&&store.agent&&connectedPhone()===id&&wifi()===address)
        consumed=true
        const server=await listenPrivateMobile(store,project,pair.host,until)
        try{
          writeFileSync(response,pair.response(server.port,until),{mode:0o600,flag:'wx'})
          developer('device','copy','to',...domain,'--source',response,'--destination','tmp/agent-pair')
          assert(valid())
          console.log('Mac granted one project. Compare both codes on the devices.')
          return {active:()=>valid()&&pair.host.active(),async close(){
            server.close()
            pair.retire()
            stop.abort()
          }}
        }catch(error){server.close();pair.retire();throw error}
      }
    }},undefined,{chat,device:{os:'darwin',arch:'arm64',cpu:'Mac',ram:0,free:0,accelerator:'unavailable',local:[]}},true,{daily:true})
    assert(valid())
    const app=spawn(binary,[],{stdio:['pipe','ignore','ignore'],env:{PATH:'/usr/bin:/bin'}})
    const gone=once(app,'exit').catch(()=>undefined)
    void gone.then(()=>stop.abort())
    app.stdin.on('error',()=>stop.abort())
    app.stdin.write(owner.url+'\n')
    console.log('Check the iPhone code in the temporary Mac window. No project is shared yet.')
    while(valid())await wait(250)
    app.stdin.end()
    const kill=setTimeout(()=>app.kill(),1500)
    await gone
    clearTimeout(kill)
  }finally{
    stop.abort()
    try{if(owner)await owner.close();else chat?.close()}finally{
      credentials?.retire()
      if(credentials)rmSync(nodeDirectory('b',name),{recursive:true})
      rmSync(folder,{recursive:true})
    }
  }
}
trial().catch(()=>{
  console.error('Phone trial unavailable.',step,'No fallback.')
  process.exitCode=1
})
