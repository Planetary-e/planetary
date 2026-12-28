import assert from 'node:assert/strict'
import {X509Certificate} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {initialize,pin,loadIdentity,unpin} from '../src/identity.ts'
import {loopback} from '../src/peer-route.ts'

// The phone owns both private keys. Only public material crosses the
// trusted development-device channel. A pin is unique to one trial.
export function phonePair(dir:string,offer:Buffer,route?:{address:string,name:string,port:number}){
  assert(offer.length>0&&offer.length<=2048)
  const cert=new X509Certificate(offer)
  assert(cert.raw.equals(offer))
  const file=join(dir,'client.pem')
  writeFileSync(file,cert.toString(),{mode:0o600,flag:'wx'})
  const name=route?.name??'default'
  initialize('b',false,name,route?'enclave':'software')
  pin('b',file,cert.fingerprint256,name,route?.port,route?.address)
  try{
    const host=loadIdentity('b',name)!
    assert(host.allowed&&host.active())
    const code=(fingerprint:string)=>fingerprint.replaceAll(':','').slice(0,16)
    return {host,codes:{phone:code(host.fingerprint),mac:code(host.localFingerprint)},
      response:(port:number,expires:number)=>JSON.stringify({address:route?.address??loopback,port,expires,
        client:host.fingerprint,server:host.localFingerprint,peerSigningKey:host.publicKey.toString('base64')}),
      retire(){if(host.active())unpin('b',name)}}
  }catch(error){unpin('b',name);throw error}
}
