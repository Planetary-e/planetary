// Isolated Network.framework interoperability. Only brand new synthetic
// identities, only a loopback socket. No real owner, session or inference.
import assert from 'node:assert/strict'
import {phonePair} from '../scripts/phone-pair.ts'
import {closeSync,constants,existsSync,fstatSync,openSync,readSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {listenMobile} from '../src/mobile-review.ts'
// Only the --agent trial. The caller creates the new disposable Mac
// runtime and launches the isolated simulator before authorizing a grant.
export async function nativeSession(store:Parameters<typeof listenMobile>[0],project:string,dir:string,container:string){
  assert(store.agent&&dir===process.env.PLANETARY_RUNTIME&&/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/test-owner$/.test(dir))
  const offer=join(container,'agent-public')
  for(let i=0;i<100&&!existsSync(offer);i++)await wait(80)
  const fd=openSync(offer,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  let offerBytes:Buffer
  try{
    const stat=fstatSync(fd)
    assert(stat.isFile()&&stat.nlink===1&&stat.size>0&&stat.size<=2048)
    offerBytes=Buffer.alloc(stat.size)
    assert.equal(readSync(fd,offerBytes),stat.size)
  }finally{closeSync(fd)}
  const pair=phonePair(dir,offerBytes)
  const {host}=pair
  const server=await listenMobile(store,project,host)
  let open=true
  try{
    const dest=join(container,'agent-pair')
    writeFileSync(dest+'.part',pair.response(server.port,Date.now()+290000),{mode:0o600,flag:'wx'})
    renameSync(dest+'.part',dest)
  }catch(error){server.close();throw error}
  return {active:()=>open&&host.active(),async close(){open=false;server.close();pair.retire()}}
}
