import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { writeFileSync, chmodSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chatgpt, type ChatGPTRequest } from '../src/eight/chatgpt.ts'

// Only the ephemeral callback goes over HTTP. The provider double has no
// general HTTP fallback and generates its own JOSE fixtures for this process.
const issuer = 'https://auth.openai.com', resource = 'https://api.openai.com/v1'
const full = 'offline_access resource.invoke chatgpt.tokens.use.direct openid profile email'
const { privateKey,publicKey } = generateKeyPairSync('rsa',{modulusLength:2048})
const revoke = issuer+'/api/accounts/oauth/revoke'
function encode(x:unknown) { return Buffer.from(JSON.stringify(x)).toString('base64url') }
function fixture(t:TestContext) {
  const root = mkdtempSync(join(tmpdir(),'planetary-chatgpt-'))
  let now = 2200000000000
  let query:URLSearchParams
  let grants = 0, calls = 0, lists = 0, renewals = 0, revoked = 0
  const mock = {
    expected:'Approved fiction' as unknown, scope:full, subject:'synthetic-subject', client:'workspace1', override:{} as Record<string,unknown>,
    terminal:false, invalidSignature:false, fallback:'', refreshError:'', unavailable:false, revokedError:false,
    responseOverride:{} as Record<string,unknown>,mediaType:'text/event-stream',raw:'',http:200,
    revokeTarget:revoke, abortAtReply:()=>{}, hold:undefined as Promise<void>|undefined,
    get counts(){return {grants,calls,lists,renewals,revoked}},
    advance(){now+=3_590_000},
  }
  function jwt() {
    const header = encode({alg:'RS256',kid:'test'})
    const payload = encode({iss:issuer,aud:mock.client,nonce:query.get('nonce'),sub:mock.subject,exp:now/1000+3600,...mock.override})
    const data = header+'.'+payload
    const signature = sign('RSA-SHA256',Buffer.from(data),privateKey)
    if (mock.invalidSignature) signature[0]^=1
    return data+'.'+signature.toString('base64url')
  }
  const provider:typeof fetch = async(url,init)=>{
    assert.equal(init?.redirect,'error')
    assert.equal(init.credentials,'omit')
    assert.equal(init.cache,'no-store')
    assert.equal(init.signal?.aborted,false)
    const form = init.body as URLSearchParams
    if (url===issuer+'/.well-known/jwks.json')
      return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test'}]})
    if (url===issuer+'/.well-known/openid-configuration')
      return Response.json({issuer,revocation_endpoint:mock.revokeTarget})
    if (url===issuer+'/api/accounts/oauth/token') {
      assert.equal(init.method,'POST')
      assert.equal(form.get('resource'),resource)
      assert.equal(form.get('client_id'),mock.client)
      assert.equal(form.has('client_secret'),false)
      const refreshing = form.get('grant_type') === 'refresh_token'
      if (!refreshing) {
        grants++
        assert.equal(form.get('grant_type'),'authorization_code')
        assert.equal(form.get('redirect_uri'),query.get('redirect_uri'))
        assert.equal(form.get('code'),'only-once')
        assert.equal(createHash('sha256').update(form.get('code_verifier')!).digest('base64url'),query.get('code_challenge'))
      } else {
        renewals++
        assert.equal(form.has('scope'),false)
        assert.equal(form.get('refresh_token'),'fixture-refresh-'+(renewals-1))
        if (mock.refreshError) return Response.json({error:mock.refreshError},{status:400})
      }
      return Response.json({id_token:jwt(),scope:mock.scope,token_type:'Bearer',expires_in:3600,
        access_token:'fixture-access-'+renewals,refresh_token:'fixture-refresh-'+renewals})
    }
    if (url===revoke) {
      assert.equal(init.method,'POST')
      assert.equal(form.get('token_type_hint'),'refresh_token')
      assert.equal(form.get('token'),'fixture-refresh-'+renewals)
      assert.equal(form.get('client_id'),mock.client)
      revoked++
      return new Response(null,{status:mock.revokedError?503:200})
    }
    assert.equal(new Headers(init.headers).get('authorization'),'Bearer fixture-access-'+renewals)
    if(url===resource+'/models') {
      lists++
      if (mock.terminal) return Response.json({error:{code:'invalid_token'}},{status:401})
      if (mock.unavailable) throw Error('private upstream details')
      return Response.json({models:[
        {visibility:'list',slug:'test-model',display_name:'Current model'},
        {visibility:'hidden',slug:'secret',display_name:'Invisible model'}]})
    }
    assert.equal(url,resource+'/responses')
    calls++
    assert.equal(init.method,'POST')
    assert.equal(new Headers(init.headers).get('accept'),'text/event-stream')
    assert.deepEqual(JSON.parse(String(init.body)),{model:'test-model',input:[{role:'user',content:mock.expected}],store:false,stream:true})
    mock.abortAtReply()
    if(mock.hold)await mock.hold
    const delta = {type:'response.output_text.delta',delta:'discard'}
    const response = {type:'response.completed',response:{status:'completed',model:'test-model',output:[{type:'reasoning'},
      {type:'message',role:'assistant',content:[{type:'output_text',text:'Fictional answer'}]}],
      usage:{input_tokens:30,output_tokens:8},...mock.responseOverride}}
    const events = mock.fallback==='interrupted' ? [delta] : [delta,mock.fallback ?
      {type:'response.failed',response:{error:{code:mock.fallback}}}:response]
    return new Response(new TextEncoder().encode(mock.raw||events.map(e=>'event: '+e.type+'\ndata: '+JSON.stringify(e)+'\n\n').join('')),
      {status:mock.http,headers:mock.mediaType?{'content-type':mock.mediaType}:{}})
  }
  const open=()=>chatgpt(root,provider,()=>now)
  let api = open()
  t.after(()=>{api.close();rmSync(root,{recursive:true,force:true})})
  async function begin(profile?:string) {
    const url = new URL(await api.start(profile))
    assert.equal(url.origin+url.pathname,issuer+'/api/accounts/authorize')
    query=url.searchParams
    assert.equal(query.get('client_id'),profile?mock.client:'dynamic_agent_client')
    assert.equal(query.get('agent_name_hint'),profile?null:'Planetary')
    assert.match(query.get('ext_agent_host_id')!,/^urn:uuid:/)
    assert.equal(query.get('code_challenge_method'),'S256')
    assert.equal(query.get('resource'),resource)
    assert.equal(query.get('response_type'),'code')
    assert.deepEqual(query.get('scope')!.split(' ').sort(),full.split(' ').sort())
    const callback = new URL(query.get('redirect_uri')!)
    assert.equal(callback.hostname,'127.0.0.1')
    assert.equal(callback.protocol,'http:')
    assert.equal(callback.pathname,'/auth/callback')
    callback.search = new URLSearchParams({state:query.get('state')!,client_id:mock.client,code:'only-once',scope:full}).toString()
    return {callback,query}
  }
  async function login(profile?:string) {
    const {callback} = await begin(profile)
    assert.equal((await fetch(callback)).status,200)
  }
  function approval():ChatGPTRequest {
    return {includedOnly:true,model:'test-model',text:'Approved fiction',profile:api.status().profile!,signal:new AbortController().signal}
  }
  return {root,mock,begin,login,approval,get api(){return api},restart(){api.close();api=open()}}
}

test('loopback public client rejects CSRF, malformed callbacks, denied consent and unverified identities',async t=>{
  const f=fixture(t)
  assert.deepEqual(readdirSync(f.root),[])
  const {callback}=await f.begin()
  assert.equal(f.api.status().state,'pending')
  await assert.rejects(f.api.start())
  const wrong=new URL(callback)
  wrong.searchParams.set('state','another')
  assert.equal((await fetch(wrong)).status,400)
  assert.equal((await fetch(callback+'&state=another')).status,400)
  assert.equal((await fetch(callback+'&error=access_denied')).status,400)
  for(const key of ['client_id','code']) {
    const {callback}=await f.begin()
    callback.searchParams.delete(key)
    assert.equal((await fetch(callback)).status,400)
  }
  assert.equal(f.mock.counts.grants,0)
  for(const patch of [{nonce:'wrong'},{iss:'https://invalid.example'},{exp:1},{aud:'different'},{sub:''},{}]) {
    f.mock.override=patch
    f.mock.invalidSignature=!Object.keys(patch).length
    const {callback}=await f.begin()
    assert.equal((await fetch(callback)).status,400)
    assert.equal(f.api.status().state,'disconnected')
  }
  assert.equal(f.mock.counts.grants,6)
})

test('identity alone never funds inference, re-consent binds subject and issued workspace registration',async t=>{
  const f=fixture(t)
  f.mock.scope='openid profile email'
  const {query,callback}=await f.begin()
  const returned=await fetch(callback)
  assert.equal(returned.status,200)
  assert.equal(returned.headers.get('cache-control'),'no-store')
  assert.equal(returned.headers.get('referrer-policy'),'no-referrer')
  assert.match(returned.headers.get('content-security-policy')!,/default-src 'none'/)
  const html=await returned.text()
  assert.match(html,/close this tab/)
  assert.doesNotMatch(html,/only-once|<script|href=|src=/i)
  assert(!html.includes(query.get('state')!))
  const {state,profile}=f.api.status()
  assert.equal(state,'identity')
  await assert.rejects(f.api.discover())
  await assert.rejects(f.api.generate(f.approval()))
  f.mock.scope=full
  const retry=await f.begin(profile)
  assert.equal(retry.query.get('prompt'),'consent')
  assert.equal(retry.query.get('ext_agent_host_id'),query.get('ext_agent_host_id'))
  for (const key of ['nonce','state','code_challenge']) assert.notEqual(query.get(key),retry.query.get(key))
  retry.callback.searchParams.set('client_id','wrong')
  assert.equal((await fetch(retry.callback)).status,400)
  assert.equal(f.mock.counts.grants,1)
  f.mock.subject='another'
  assert.equal((await fetch((await f.begin(profile)).callback)).status,400)
  assert.equal(f.api.status().state,'identity')
  f.mock.subject='synthetic-subject'
  await f.login(profile)
  assert.equal(f.api.status().state,'authorized')
  assert.equal(f.api.status().profile,profile)
  assert.equal(f.mock.counts.calls,0)
})

test('only approved input and current visible model can run, private session survives restart and rotates once',async t=>{
  const f=fixture(t)
  await f.login()
  await assert.rejects(f.api.generate(f.approval()))
  assert.deepEqual(await f.api.discover(),['test-model'])
  const request=f.approval()
  await assert.rejects(f.api.generate({...request,profile:'unrelated'}))
  await assert.rejects(f.api.generate({...request,model:'secret'}))
  await assert.rejects(f.api.generate({...request,includedOnly:false as true}))
  await assert.rejects(f.api.generate({...request,signal:AbortSignal.abort()}))
  assert.equal(f.mock.counts.calls,0)
  await f.api.discover()
  assert.deepEqual(await f.api.generate(request),{text:'Fictional answer',input:30,output:8})
  assert.doesNotMatch(JSON.stringify(f.api.status()),/fixture|workspace1|synthetic-subject|Approved fiction/)
  const file=join(f.root,'chatgpt','session')
  if(process.platform!=='win32')assert.equal(lstatSync(file).mode&0o777,0o600)
  assert.doesNotMatch(readFileSync(file).toString(),/fixture|workspace1|synthetic-subject|Approved fiction/)
  f.restart()
  assert.equal(f.api.status().state,'authorized')
  await assert.rejects(f.api.generate(request))
  f.mock.advance()
  const [a,b]=await Promise.allSettled([f.api.discover(),f.api.discover()])
  assert.equal(a.status,'fulfilled')
  assert.equal(b.status,'rejected')
  assert.equal(f.mock.counts.renewals,1)
  f.restart()
  assert.equal(await f.api.disconnect(),true)
  assert.equal(f.mock.counts.revoked,1)
  assert.equal(f.api.status().state,'disconnected')
  f.mock.client='workspace2'
  await f.login()
  await f.api.discover()
  assert.equal(f.api.status().accounts?.length,2)
  await assert.rejects(f.api.generate(request))
  assert.equal(f.mock.counts.calls,1)
})

test('conversation gets the next slot, preserving FIFO per lane and rotating the grant once',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  f.mock.advance()
  const order:string[]=[]
  const submit=(name:string,priority:'foreground'|'background')=>f.api.generate({
    ...f.approval(),priority,recheck:()=>{order.push(name)}
  })
  const jobs=[submit('running','background'),submit('step 2','background'),submit('hello','foreground'),
    submit('step 3','background'),submit('follow-up','foreground')]
  await assert.rejects(f.api.generate(f.approval())) // unprioritized still fails fast
  await Promise.all(jobs)
  assert.deepEqual(order,['running','hello','follow-up','step 2','step 3'])
  assert.equal(f.mock.counts.renewals,1)
  assert.equal(f.mock.counts.calls,5)
})

test('queued cancellation releases promptly, stale approval skips transmission without blocking later work',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  let release!:()=>void
  f.mock.hold=new Promise<void>(resolve=>{release=resolve})
  const task={...f.approval(),priority:'background' as const}
  const first=f.api.generate(task)
  const controller=new AbortController()
  const cancelled=assert.rejects(f.api.generate({...task,signal:controller.signal}))
  let valid=true
  const stale=assert.rejects(f.api.generate({...task,priority:'foreground',
    recheck:()=>{if(!valid)throw Error('private reason')}}),{message:/^ChatGPT could not complete/})
  const last=f.api.generate(task)
  controller.abort()
  valid=false
  await cancelled
  assert.equal(f.mock.counts.calls,1)
  release()
  await Promise.all([first,stale,last])
  assert.equal(f.mock.counts.calls,2)
  assert.equal(f.api.status().state,'authorized')
})

test('disconnect, erasure and provider failures discard scheduled prompts without retry',async t=>{
  for(const reason of ['disconnect','forget','exhausted','unavailable']){
    const f=fixture(t)
    await f.login()
    await f.api.discover()
    if(reason==='exhausted')f.mock.fallback='subscription_sharing_usage_limit_exceeded'
    if(reason==='unavailable')f.mock.fallback='interrupted'
    const current=assert.rejects(f.api.generate({...f.approval(),priority:'background'}))
    const pending=assert.rejects(f.api.generate({...f.approval(),priority:'foreground'}))
    if(reason==='disconnect')await f.api.disconnect()
    if(reason==='forget')f.api.forget()
    await Promise.all([current,pending])
    assert.equal(f.mock.counts.calls,1)
    assert.equal(f.api.status().state,reason==='disconnect'||reason==='forget'?'disconnected':reason)
  }
})

test('revoked plan scope during a queued renewal prevents all further dispatch',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  const first=f.api.generate({...f.approval(),priority:'background'})
  const jobs=['foreground','background'] as const
  const pending=jobs.map(priority=>assert.rejects(f.api.generate({...f.approval(),priority})))
  f.mock.advance()
  f.mock.scope='openid profile email offline_access'
  await Promise.all([first,...pending])
  assert.equal(f.mock.counts.renewals,1)
  assert.equal(f.mock.counts.calls,1)
  assert.equal(f.api.status().state,'identity')
})

test('unavailable, interrupted and exhausted plan use cannot return partial output or retry',async t=>{
  const f=fixture(t)
  await f.login()
  f.mock.unavailable=true
  await assert.rejects(f.api.discover(),{message:/^ChatGPT could not complete/})
  assert.equal(f.api.status().state,'unavailable')
  f.mock.unavailable=false
  for(const error of ['interrupted','subscription_sharing_usage_unavailable','subscription_sharing_usage_limit_exceeded']) {
    f.mock.fallback=error
    await f.api.discover()
    await assert.rejects(f.api.generate(f.approval()))
    assert.equal(f.api.status().state,error.endsWith('exceeded')?'exhausted':'unavailable')
    await assert.rejects(f.api.generate(f.approval()))
  }
  f.restart()
  assert.equal(f.api.status().state,'exhausted')
  const before=f.mock.counts
  f.mock.advance()
  await assert.rejects(f.api.discover())
  await assert.rejects(f.api.generate(f.approval()))
  await assert.rejects(f.api.start(f.api.status().profile))
  assert.equal(f.api.status().state,'exhausted')
  assert.deepEqual(f.mock.counts,before)
  assert.equal(f.mock.counts.calls,3)
  f.mock.revokedError=true
  assert.equal(await f.api.disconnect(),false)
  f.restart()
  assert.equal(f.api.status().state,'disconnected')
})

test('reviewing allowance then disconnecting and signing in again requires fresh discovery',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  f.mock.fallback='subscription_sharing_usage_limit_exceeded'
  await assert.rejects(f.api.generate(f.approval()))
  const {profile}=f.api.status()
  assert.equal(await f.api.disconnect(),true)
  await f.login(profile)
  assert.equal(f.api.status().state,'authorized')
  await assert.rejects(f.api.generate(f.approval()))
  assert.deepEqual(await f.api.discover(),['test-model'])
  assert.equal(f.mock.counts.calls,1)
})

test('revocation cancels in-flight use and never sends tokens to another origin',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  f.mock.revokeTarget='https://invalid.example/revoke'
  let stopped:Promise<boolean>|undefined
  f.mock.abortAtReply=()=>{stopped=f.api.disconnect()}
  await assert.rejects(f.api.generate(f.approval()))
  assert.equal(await stopped,false)
  assert.equal(f.mock.counts.revoked,0)
  f.restart()
  assert.equal(f.api.status().state,'disconnected')
})

test('validate actual SSE regardless of media type, reject JSON, oversized frames and private errors',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  for(const type of ['', 'application/json','text/event-stream; charset=utf-8']){
    f.mock.mediaType=type
    assert.equal((await f.api.generate(f.approval())).text,'Fictional answer')
  }
  for(const value of ['{"type":"response.completed"}','data: '+'x'.repeat(4194304)]){
    f.mock.raw=value
    await f.api.discover()
    await assert.rejects(f.api.generate(f.approval()))
  }
  f.mock.http=403
  f.mock.raw=JSON.stringify({error:{code:'private_code',param:'private_field',message:'private_message'}})
  await f.api.discover()
  await assert.rejects(f.api.generate(f.approval()))
  assert.deepEqual(f.api.status().diagnostic,{stage:'request rejected',http:403})
  assert(!JSON.stringify(f.api.status()).includes('private'))
  await f.api.discover()
  assert(!f.api.status().diagnostic)
})

test('completed events require the selected model, bounded text and measured usage',async t=>{
  const f=fixture(t)
  await f.login()
  for (const patch of [{model:'another-model'},{model:undefined},{usage:undefined},{status:'incomplete'},
    {output:[{type:'function_call'}]},
    {output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'x'.repeat(8001)}]}]}]) {
    f.mock.responseOverride=patch
    await f.api.discover()
    await assert.rejects(f.api.generate(f.approval()))
    assert.equal(f.api.status().state,'unavailable')
  }
  assert.equal(f.mock.counts.calls,6)
})

test('loss of plan permissions on refresh blocks the approved prompt before transmission', async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  f.mock.advance()
  f.mock.scope='openid profile email offline_access'
  await assert.rejects(f.api.generate(f.approval()))
  assert.equal(f.api.status().state,'identity')
  assert.equal(f.mock.counts.calls,0)
  assert.equal(f.mock.counts.renewals,1)
})

test('terminal refresh and model discovery failures discard credentials, preserving registration',async t=>{
  const f=fixture(t)
  await f.login()
  const profile=f.api.status().profile
  f.mock.advance()
  f.mock.refreshError='invalid_grant'
  await assert.rejects(f.api.discover())
  f.restart()
  assert.equal(f.api.status().state,'disconnected')
  await f.login(profile)
  f.mock.terminal=true
  await assert.rejects(f.api.discover())
  assert.equal(f.api.status().state,'disconnected')
})

test('linked or broadly readable credential files fail closed',async t=>{
  const f=fixture(t)
  symlinkSync(f.root,join(f.root,'chatgpt'),process.platform==='win32'?'junction':'dir')
  assert.equal(f.api.status().state,'unavailable')
  await assert.rejects(f.api.start())
  const g=fixture(t)
  await g.login()
  if(process.platform==='win32')writeFileSync(join(g.root,'chatgpt','key'),'invalid')
  else chmodSync(join(g.root,'chatgpt','key'),0o644)
  g.restart()
  assert.equal(g.api.status().state,'unavailable')
})

test('erasing a workspace forgets account registrations and credentials locally across restart',async t=>{
  const f=fixture(t)
  await f.login()
  f.api.forget()
  f.restart()
  assert.equal(f.api.status().state,'disconnected')
  assert.deepEqual(f.api.status().accounts,[])
  await assert.rejects(f.api.discover())
})

test('ChatGPT accepts only inline images on the approved call and sends no file references',async t=>{
  const f=fixture(t)
  await f.login()
  await f.api.discover()
  const image='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/wAARCAAEAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9sAQwACAgICAgIDAgIDBQMDAwUGBQUFBQYIBgYGBgYICggICAgICAoKCgoKCgoKDAwMDAwMDg4ODg4PDw8PDw8PDw8P/9sAQwECAgIEBAQHBAQHEAsJCxAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQ/90ABAAB/9oADAMBAAIRAxEAPwD9v7TTTa31ze/a7iXzznypH3RJnsi44H41pZ9qB3pK6b6I2rpKWnkf/9k='
  const request=f.approval()
  for(const images of [[],['file:///example'],['https://example.invalid/x.png'],[image.repeat(2)]]){
    await assert.rejects(f.api.generate({...request,images}))
  }
  assert.equal(f.mock.counts.calls,0)
  f.mock.expected=[{type:'input_text',text:request.text},{type:'input_image',image_url:image,detail:'auto'}]
  assert.equal((await f.api.generate({...request,images:[image]})).text,'Fictional answer')
  assert.equal(f.mock.counts.calls,1)
  assert(!JSON.stringify(f.api.status()).includes(image))
})
