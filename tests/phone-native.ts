// Isolated Network.framework interoperability. Only brand new synthetic
// identities, only a loopback socket. No real owner, session or inference.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {X509Certificate,generateKeyPairSync} from 'node:crypto'
import {closeSync,constants,existsSync,fstatSync,openSync,readSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {listenMobile} from '../src/mobile-review.ts'
import {initialize,pin,loadIdentity,serverName} from '../src/identity.ts'
import {commitment,publicSize} from '../src/signer.ts'

// Only the --agent trial. The caller creates the new disposable Mac
// runtime and launches the isolated simulator before authorizing a grant.
export async function nativeSession(store:Parameters<typeof listenMobile>[0],project:string,dir:string,container:string){
  assert(store.agent&&dir===process.env.PLANETARY_RUNTIME&&/^\/private\/tmp\/planetary-seven-mobile\.[a-zA-Z0-9]{8}\/test-owner$/.test(dir))
  initialize('b',false,'default','software')
  const offer=join(container,'agent-public')
  for(let i=0;i<100&&!existsSync(offer);i++)await wait(80)
  const fd=openSync(offer,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  const keyBytes=Buffer.alloc(publicSize)
  try{
    const stat=fstatSync(fd)
    assert(stat.isFile()&&stat.nlink===1&&stat.size===publicSize)
    assert.equal(readSync(fd,keyBytes),publicSize)
  }finally{closeSync(fd)}
  const hash=commitment(keyBytes)
  const config=join(dir,'client.cnf')
  writeFileSync(config,'[req]\nprompt=no\ndistinguished_name=subject\nx509_extensions=ext\n[subject]\nCN='+serverName+
    '\nOU=planetary1-'+hash+'\n[ext]\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=clientAuth\nsubjectAltName=DNS:'+serverName+'\n')
  // Generate a disposable test-only client certificate. Never use a
  // desktop identity or a persistent keychain for this test.
  const key=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'pem',type:'pkcs8'})
  function openssl(args:string[],input:string){
    const result=spawnSync('/usr/bin/openssl',args,{input,env:{PATH:'/usr/bin:/bin'}})
    assert.equal(result.status,0,'Fixture generation failed')
    return result.stdout
  }
  const cert=openssl(['req','-new','-x509','-days','1','-sha256','-key','/dev/stdin','-config',config],key.toString())
  const file=join(dir,'client.pem')
  writeFileSync(file,cert,{mode:0o600})
  const p12=openssl(['pkcs12','-export','-in',file,'-inkey','/dev/stdin','-passout','pass:fixture'],key.toString())
  pin('b',file,new X509Certificate(cert).fingerprint256)
  const host=loadIdentity('b')!
  const server=await listenMobile(store,project,host)
  let open=true
  try{
    // The test fixture delivers the disposable client TLS identity once.
    // The independent signing key never leaves the simulated phone.
    const dest=join(container,'agent-pair')
    writeFileSync(dest+'.part',JSON.stringify({port:server.port,identity:p12.toString('base64'),client:host.fingerprint,
      server:host.localFingerprint,peerSigningKey:host.publicKey.toString('base64')}),{mode:0o600,flag:'wx'})
    renameSync(dest+'.part',dest)
  }catch(error){server.close();throw error}
  return {active:()=>open&&host.active(),async close(){open=false;server.close()}}
}
