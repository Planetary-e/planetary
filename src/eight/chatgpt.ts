// Sign in with ChatGPT, open-source public client. This module has no API-key,
// environment credential, agent runtime, custom origin or paid fallback path.
import { createCipheriv, createDecipheriv, createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import {windowsKey} from '../windows-key.ts'
import { join, resolve, sep } from 'node:path'
import { _iterSSEMessages } from 'openai/core/streaming'
import {checkImages} from './vision.ts'
import { repo } from '../runtime.ts'

const issuer = 'https://auth.openai.com'
const auth = issuer + '/api/accounts/authorize'
const tokens = issuer + '/api/accounts/oauth/token'
const revoke = issuer + '/api/accounts/oauth/revoke'
const keys = issuer + '/.well-known/jwks.json'
const resource = 'https://api.openai.com/v1'
const initial = 'dynamic_agent_client'
const scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct'
const unavailable = () => new Error('ChatGPT could not complete this request. Review the connection or continue locally.')
function check(ok: unknown): asserts ok { if (!ok) throw unavailable() }
function opaque() { return randomBytes(32).toString('base64url') }
function present(x:unknown): x is string { return typeof x === 'string' && x.length > 0 && x.length <= 32768 }
type Identity = {profile:string, client:string, subject:string}
type Session = {profile:string, access:string, refresh?:string, expires:number, scopes:string[], exhausted?:boolean}
type Saved = {host:string, accounts:Identity[], active?:Session}
type State = 'disconnected'|'pending'|'identity'|'authorized'|'exhausted'|'unavailable'
type Priority = 'foreground'|'background'
export type ChatGPTRequest = {images?:string[],profile:string, includedOnly:true, model:string, text:string, signal:AbortSignal,
  priority?:Priority,recheck?:()=>void}
export type ChatGPTStatus = {
  state:State, profile?:string, models:string[], displayNames:Record<string,string>,
  diagnostic?:{stage:string,http?:number,code?:string,param?:string,requestId?:string},
  accounts?:{label:string,profile:string}[], usageUrl?:string
}

// The owner process holds the workspace lock. Use a separate key and file
// outside the project database, never included in an owner export or restore.
function credentials(root:string) {
  const dir = resolve(root,'chatgpt')
  const file = join(dir,'session')
  const secret = join(dir,'key')
  const uid = process.getuid?.()
  const windows=process.platform==='win32'
  let cached:Buffer|undefined
  function key(){
    if(!windows)return readFileSync(secret)
    return cached??=windowsKey(dir,true,'chat')
  }
  function privatePath(path:string, directory=false) {
    const stat = lstatSync(path)
    check((windows || (uid !== undefined && stat.uid === uid && !(stat.mode & 0o077))) &&
      (directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1))
  }
  function load():Saved {
    const real = realpathSync(root)
    const stat = lstatSync(root)
    check(stat.isDirectory() && (windows || (uid !== undefined && stat.uid === uid && !(stat.mode & 0o022))))
    for (const project of [resolve(repo),resolve(repo,'../resonance')])
      check(!(real + sep).startsWith(project + sep))
    if (!lstatSync(dir,{throwIfNoEntry:false})) return {host:'urn:uuid:' + randomUUID(),accounts:[]}
    privatePath(dir,true)
    privatePath(secret)
    privatePath(file)
    const data = readFileSync(file)
    const box = createDecipheriv('aes-256-gcm',key(),data.subarray(0,12))
    box.setAAD(Buffer.from('planetary/chatgpt/v1/' + real))
    box.setAuthTag(data.subarray(-16))
    return JSON.parse(Buffer.concat([box.update(data.subarray(12,-16)),box.final()]).toString())
  }
  function save(saved:Saved) {
    if (!lstatSync(dir,{throwIfNoEntry:false})) {
      mkdirSync(dir,{mode:0o700})
      if(windows)cached=windowsKey(dir,false,'chat')
      else writeFileSync(secret,randomBytes(32),{flag:'wx',mode:0o600,flush:true})
    }
    privatePath(dir,true)
    privatePath(secret)
    const iv = randomBytes(12)
    const box = createCipheriv('aes-256-gcm',key(),iv)
    box.setAAD(Buffer.from('planetary/chatgpt/v1/' + realpathSync(root)))
    const tmp = join(dir,randomUUID())
    writeFileSync(tmp,Buffer.concat([iv,box.update(JSON.stringify(saved)),box.final(),box.getAuthTag()]),
      {flag:'wx',mode:0o600,flush:true})
    renameSync(tmp,file)
  }
  return {load,save}
}

function verifyIdentity(jwt:string, client:string, nonce:string, jwks:{keys:(JsonWebKey & {kid?:string})[]},now:number) {
  check(present(jwt))
  const parts = jwt.split('.')
  check(parts.length === 3 && parts.every(p=>/^[\w-]+$/.test(p)))
  const [header,payload,signature] = parts
  const head = JSON.parse(Buffer.from(header,'base64url').toString())
  check(head.alg === 'RS256' && present(head.kid) && !head.crit)
  const key = jwks.keys.find(k=>k.kid === head.kid && k.kty === 'RSA' &&
    (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256'))
  check(key && verify('RSA-SHA256',Buffer.from(header+'.'+payload),
    createPublicKey({key,format:'jwk'}),Buffer.from(signature,'base64url')))
  const claims = JSON.parse(Buffer.from(payload,'base64url').toString())
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  check(claims.iss === issuer && aud.includes(client) && (aud.length === 1 || claims.azp === client) &&
    (claims.azp === undefined || claims.azp === client) && claims.nonce === nonce && present(claims.sub) &&
    Number.isFinite(claims.exp) && claims.exp > now/1000 &&
    (claims.nbf === undefined || claims.nbf <= now/1000) && (claims.iat === undefined || claims.iat <= now/1000 + 60))
  return String(claims.sub)
}

function session(profile:string, body:Record<string,unknown>,now:number,prior?:Session):Session {
  check(present(body.access_token) && String(body.token_type).toLowerCase() === 'bearer' &&
    typeof body.expires_in === 'number' && Number.isSafeInteger(body.expires_in) && body.expires_in > 0)
  const scopes = body.scope === undefined && prior ? prior.scopes :
    typeof body.scope === 'string' ? body.scope.split(/\s+/) : []
  check(scopes.includes('openid'))
  const refresh = body.refresh_token
  if (prior || scopes.includes('offline_access')) check(present(refresh))
  return {profile,scopes,access:body.access_token,refresh:present(refresh) ? refresh : undefined,
    expires:now + body.expires_in * 1000}
}
function permitted(s?:Session) {
  return !!s && ['resource.invoke','chatgpt.tokens.use.direct'].every(p=>s.scopes.includes(p))
}

export function chatgpt(root:string, request:typeof fetch = fetch, now = Date.now) {
  const vault = credentials(root)
  let saved:Saved|undefined, fault=false, closed=false, busy=false, offline=false
  let pending:Server|undefined, timeout:NodeJS.Timeout|undefined
  let lifetime = new AbortController()
  let catalog = new Map<string,string>()
  // Only explicitly scheduled inference may wait. No replay, persistent
  // prompts or concurrent use of the rotating subscription grant.
  type Ticket = {priority:Priority,start:()=>void}
  const queue:Ticket[]=[]
  const stale=Symbol('stale approval')
  // Session only. Never return response bodies, untrusted error strings,
  // authentication headers, prompts, model output or partial stream data.
  let diagnostic:ChatGPTStatus['diagnostic']
  function received(response:Response,stage:string){
    const id=response.headers.get('x-request-id')
    diagnostic={stage,http:response.status,...(id&&/^(?:req_)?[a-f0-9-]{16,64}$/i.test(id)?{requestId:id}:{})}
  }
  function read() {
    check(!closed && !fault)
    try { return saved ??= vault.load() } catch { fault=true; throw unavailable() }
  }
  function write(next:Saved) {
    check(!closed && !fault)
    try { vault.save(next); saved = next } catch { fault=true; throw unavailable() }
  }
  function status():ChatGPTStatus {
    try {
      const {active,accounts} = read()
      const state = pending ? 'pending' : !active ? 'disconnected' : !permitted(active) ? 'identity' :
        active.exhausted ? 'exhausted' : offline ? 'unavailable' : 'authorized'
      return {state,...(offline&&diagnostic?{diagnostic:{...diagnostic}}:{}),profile:active?.profile,models:[...catalog.keys()],displayNames:Object.fromEntries(catalog),
        accounts:accounts.map(({profile},i)=>({profile,label:'ChatGPT '+(i+1)})),
        usageUrl:'https://chatgpt.com/settings/usage'}
    } catch {return {state:'unavailable',models:[],displayNames:{}}}
  }

  function cancel() {
    diagnostic=undefined
    clearTimeout(timeout)
    pending?.close()
    pending?.closeAllConnections()
    pending = undefined
    lifetime.abort()
    lifetime = new AbortController()
    catalog.clear()
  }
  function issue(url:string, signal:AbortSignal, options:RequestInit={}) {
    signal.throwIfAborted()
    return request(url,{...options,signal,redirect:'error',credentials:'omit',cache:'no-store'})
  }
  async function get(url:string,signal:AbortSignal) {
    const res = await issue(url,signal)
    check(res.ok)
    return res.json()
  }
  async function exchange(form:Record<string,string>,signal:AbortSignal,refreshing=false) {
    const res = await issue(tokens,signal,{method:'POST',body:new URLSearchParams({...form,resource})})
    const data = await res.json()
    signal.throwIfAborted()
    if (refreshing && !res.ok && (res.status===401 || ['invalid_grant','invalid_refresh_token','token_expired',
      'refresh_token_expired','refresh_token_invalidated','refresh_token_reused'].includes(data.error))) {
      write({...read(),active:undefined})
      catalog.clear()
    }
    check(res.ok)
    return data
  }

  async function start(profile?:string) {
    const current = read()
    const prior = current.accounts.find(a=>a.profile === profile)
    check(!pending && !busy && (profile===undefined || prior) &&
      (!current.active || (!permitted(current.active) && profile === current.active.profile)))
    if (!prior) write(current)
    const state = opaque(), nonce = opaque(), verifier = opaque()
    const signal = AbortSignal.any([lifetime.signal,AbortSignal.timeout(300000)])
    let callback:URL
    let used = false
    const server = createServer(async (req,res)=>{
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'")
      res.setHeader('Content-Type','text/plain; charset=utf-8')
      if (!callback || used || req.method !== 'GET' || req.headers.host !== callback.host ||
        !req.url?.startsWith('/auth/callback?')) return res.writeHead(400).end('Invalid callback.')
      const params = new URLSearchParams(req.url.slice(req.url.indexOf('?')+1))
      if (params.getAll('state').length !== 1 || params.get('state') !== state)
        return res.writeHead(400).end('Invalid callback.')
      used = true
      try {
        const client = params.get('client_id') ?? prior?.client, code = params.get('code')
        check(!params.has('error') && params.getAll('code').length === 1 && present(code) &&
          params.getAll('client_id').length <= 1 && present(client) && client !== initial &&
          (prior ? prior.client === client : !current.accounts.some(a=>a.client === client)))
        const data = await exchange({grant_type:'authorization_code',client_id:client,code,
          redirect_uri:callback.href,code_verifier:verifier},signal)
        const subject = verifyIdentity(data.id_token,client,nonce,await get(keys,signal),now())
        signal.throwIfAborted()
        check(!prior || prior.subject === subject)
        const account = prior ?? {client,subject,profile:randomUUID()}
        const active = session(account.profile,data,now())
        write({...current,accounts:prior ? current.accounts : [...current.accounts,account],active})
        catalog.clear()
        offline=false
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
          '<title>Signed in · Planetary</title><main><h1>Signed in with ChatGPT</h1>'+
          '<p>You can close this tab. Return to the original Planetary tab to review your connection.</p>'+
          '<p>If it still shows a pending sign-in, choose <strong>Check sign-in</strong>.</p>'+
          '<p>Signing in does not send a prompt.</p></main></html>')
      } catch { res.writeHead(400).end('Sign-in did not complete. Return to Planetary.') }
      finally {
        if (pending === server) {clearTimeout(timeout); pending=undefined}
        server.close()
      }
    })
    pending = server
    timeout = setTimeout(()=>{if (pending===server) cancel()},300000).unref()
    try {
      await new Promise<void>((success,fail)=>server.once('error',fail).listen(0,'127.0.0.1',success))
      signal.throwIfAborted()
      const bound = server.address()
      check(bound && typeof bound !== 'string')
      callback = new URL('http://127.0.0.1:'+bound.port+'/auth/callback')
      const params = new URLSearchParams({response_type:'code',client_id:prior?.client ?? initial,
        ext_agent_host_id:current.host,scope,resource,state,nonce,redirect_uri:callback.href,
        code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
      if (!prior) params.set('agent_name_hint','Planetary')
      if (current.active) params.set('prompt','consent')
      return auth+'?'+params
    } catch { if(pending===server) cancel(); throw unavailable() }
  }

  function failure(code:string|undefined,http?:number,param?:string):never {
    if(diagnostic){
      if(typeof code==='string'&&/^(subscription_sharing_(user_not_eligible|usage_limit_exceeded|usage_unavailable|unsupported_capability|route_not_supported|invalid_user|user_unavailable)|chatpass_v2_(scope_not_authorized|invalid_authorization_context)|invalid_token|invalid_request_error|model_not_found|server_error|rate_limit_exceeded|unsupported_parameter|invalid_value|missing_required_parameter)$/.test(code))diagnostic.code=code
      if(typeof param==='string'&&['model','input','store','stream','instructions','service_tier'].includes(param))diagnostic.param=param
    }
    const current = read()
    catalog.clear()
    if (http===401) write({...current,active:undefined})
    else if (current.active && (http===429 || code==='subscription_sharing_usage_limit_exceeded'))
      write({...current,active:{...current.active,exhausted:true}})
    throw unavailable()
  }

  function schedule<T>(priority:Priority|undefined,stop:AbortSignal,begin:()=>Promise<T>):Promise<T>{
    if(!busy||!priority)return begin()
    // Bound the lifetime of the queued projection independently of the
    // request timeout. Owner cancellation or disconnect wins in either lane.
    const waiting=AbortSignal.any([stop,lifetime.signal,AbortSignal.timeout(120000)])
    check(!waiting.aborted)
    return new Promise((resolve,reject)=>{
      function cancel(){
        const index=queue.indexOf(ticket)
        if(index!==-1)queue.splice(index,1)
        reject(unavailable())
      }
      const ticket:Ticket={priority,start(){
        waiting.removeEventListener('abort',cancel)
        try { check(!waiting.aborted); resolve(begin()) }
        catch { reject(unavailable()) }
      }}
      waiting.addEventListener('abort',cancel,{once:true})
      queue.push(ticket)
    })
  }
  // One owner operation at a time, including renewal of a rotating grant.
  async function run<T>(op:(headers:{authorization:string},signal:AbortSignal)=>Promise<T>,abort?:AbortSignal) {
    const current = read()
    let active = current.active
    // A model listing cannot establish that an exhausted allowance reset.
    // Keep the hold across restarts and prohibit renewal until disconnected.
    check(active && !active.exhausted && permitted(active) && !pending && !busy)
    const lifetimeAtStart = lifetime.signal
    const signal = AbortSignal.any([lifetimeAtStart,AbortSignal.timeout(120000),...(abort?[abort]:[])])
    busy=true
    diagnostic={stage:'connection'}
    try {
      signal.throwIfAborted()
      if (active.expires <= now()+30_000) {
        const account = current.accounts.find(a=>a.profile === active!.profile)
        check(account && active.refresh)
        const data = await exchange({grant_type:'refresh_token',client_id:account.client,refresh_token:active.refresh},signal,true)
        signal.throwIfAborted()
        active = session(active.profile,data,now(),active)
        write({...current,active})
        check(permitted(active))
      }
      const result = await op({authorization:'Bearer '+active.access},signal)
      signal.throwIfAborted()
      offline=false
      diagnostic=undefined
      return result
    } catch (error) {
      if(error===stale)diagnostic=undefined
      else if (!closed && !lifetimeAtStart.aborted) { offline=true; catalog.clear() }
      throw unavailable()
    } finally {
      busy=false
      // Grant the next slot synchronously. Invalidated tickets never start
      // a provider call and must not strand the rest of the queue.
      while(queue.length&&!busy){
        const next=queue.findIndex(t=>t.priority==='foreground')
        queue.splice(next<0?0:next,1)[0].start()
      }
    }
  }

  async function discover() {
    return run(async(headers,signal)=>{
      const response = await issue(resource+'/models',signal,{headers})
      received(response,'catalog')
      const body = await response.json().catch(()=>({}))
      signal.throwIfAborted()
      if (!response.ok) failure(body.error?.code,response.status)
      const choices = new Map<string,string>()
      check(Array.isArray(body.models))
      for (const model of body.models) if (model.visibility === 'list' && present(model.slug) &&
        /^[\w.-]{1,120}$/.test(model.slug) && present(model.display_name)) choices.set(model.slug,model.display_name)
      check(choices.size)
      catalog = choices
      return [...catalog.keys()]
    })
  }
  async function generate(input:ChatGPTRequest) {
    const {profile,model,text,signal:stop,images,priority,recheck} = input
    if(images!==undefined)checkImages(images)
    const content=images?[{type:'input_text',text},
      ...images.map(image_url=>({type:'input_image',image_url,detail:'auto'}))]:text
    const eligible=()=>status().state==='authorized' && read().active?.profile===profile && catalog.has(model)
    check(input.includedOnly===true && stop instanceof AbortSignal && !stop.aborted && present(text) && !!text.trim() && eligible())
    return schedule(priority,stop,()=>{
      check(eligible()&&!stop.aborted)
      return run(generateOnce,stop)
    })
    async function generateOnce(headers:{authorization:string},signal:AbortSignal){
      // Re-read host policy even when renewal delayed the request. A stale
      // approval stops this turn without invalidating the owner's connection.
      try { recheck?.() } catch { throw stale }
      const controller = new AbortController()
      try {
        const response = await issue(resource+'/responses',AbortSignal.any([signal,controller.signal]),{
          method:'POST',headers:{...headers,'content-type':'application/json',accept:'text/event-stream'},
          body:JSON.stringify({model,input:[{role:'user',content}],store:false,stream:true})})
        received(response,'response headers')
        signal.throwIfAborted()
        if (!response.ok) {
          const error = await response.json().catch(()=>({}))
          signal.throwIfAborted()
          diagnostic!.stage=error?.error?'request rejected':typeof error?.detail==='string'?'access check':'HTTP error'
          failure(error?.error?.code,response.status,error?.error?.param)
        }
        // The plan endpoint can return HTTP 200 without an SSE media type.
        // Bound raw bytes before decoding (including unterminated frames).
        // Only accept an actual stream with a validated completion event.
        check(response.body)
        const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        diagnostic!.stage=type==='text/event-stream'?'stream':!type?'stream without media type':
          type==='application/json'?'stream labeled JSON':'unexpected stream type'
        let bytes = 0
        const bounded=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
          transform(chunk,sink){
            bytes+=chunk.byteLength
            check(bytes<=4*1024*1024)
            sink.enqueue(chunk)
          }
        }))
        for await (const event of _iterSSEMessages(new Response(bounded),controller)) {
          signal.throwIfAborted()
          if (!event.data) continue
          diagnostic!.stage='stream event'
          const item = JSON.parse(event.data)
          if (['error','response.failed','response.incomplete'].includes(item.type) || item.error)
            failure(item.response?.error?.code ?? item.error?.code ?? item.code,undefined,item.response?.error?.param??item.error?.param??item.param)
          if (item.type !== 'response.completed') continue
          const {status,output,usage,error} = item.response
          diagnostic!.stage='completion'
          check(status==='completed' && !error && Array.isArray(output))
          diagnostic!.stage='model identity'
          check(item.response.model===model)
          diagnostic!.stage='output'
          const parts:string[]=[]
          for (const message of output) {
            if (message.type==='reasoning') continue
            check(message.type==='message' && message.role==='assistant' && Array.isArray(message.content))
            for (const part of message.content) {
              check(part.type==='output_text' && present(part.text))
              parts.push(part.text)
            }
          }
          const answer = parts.join('\n')
          // SIWC disallows max_output_tokens. This bound only limits what
          // enters Planetary. It cannot limit provider work or expenditure.
          check(present(answer) && answer.length<=8000 && answer.trim())
          diagnostic!.stage='usage'
          check([usage.input_tokens,usage.output_tokens].every(n=>Number.isSafeInteger(n)&&n>=0))
          return {text:answer,input:Number(usage.input_tokens),output:Number(usage.output_tokens)}
        }
        throw unavailable()
      } finally { controller.abort() }
    }
  }

  async function disconnect() {
    cancel()
    const current = read()
    const active = current.active
    if (!active) return true
    write({...current,active:undefined})
    const account = current.accounts.find(a=>a.profile===active.profile)
    if (!active.refresh || !account) return false
    const signal = AbortSignal.any([lifetime.signal,AbortSignal.timeout(10000)])
    try {
      const metadata = await get(issuer+'/.well-known/openid-configuration',signal)
      check(metadata.issuer===issuer && metadata.revocation_endpoint===revoke)
      const res = await issue(revoke,signal,{method:'POST',body:new URLSearchParams({
        client_id:account.client,token:active.refresh,token_type_hint:'refresh_token'})})
      return res.status===200
    } catch {return false}
  }
  function forget(){
    cancel()
    // Forget locally even when offline. This makes no revocation request.
    const current=read()
    if(current.active||current.accounts.length)write({host:current.host,accounts:[]})
  }
  return {status,start,discover,generate,disconnect,forget,close(){closed=true;cancel();saved=undefined}}
}
