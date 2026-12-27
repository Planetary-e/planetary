import {createServer} from 'node:http'
import {randomBytes,randomInt,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {layout,checkedInput} from '../tools/record-view.ts'
import type {Definition,Inputs} from '../tools/software.ts'
import type {GuestAction} from './software.ts'
import {readReply,wireId} from './mail-reply.ts'

export type Invitation={id:string,to:string,question:string,url:string,pin:string,until:number,email:string,reply?:Inputs,body?:string}
type Options={now:()=>number,valid:()=>boolean,changed:()=>void,until:number}
const from='alex@example.test'
const secret=()=>randomBytes(32).toString('hex')

// This page runs on a separate, temporary loopback origin. The application
// definition never supplies markup, script, URLs, defaults or owner records.
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Private response</title><style>body{background:#f6f7f1;color:#193e32;font:17px/1.5 system-ui;margin:6vh auto;padding:1rem;max-width:31rem}
main{background:white;border:1px solid #d5dcd7;padding:6%;border-radius:1.3rem}h1{font:2rem Georgia;overflow-wrap:anywhere}
label,input,button,select{display:block;font:inherit;width:100%;box-sizing:border-box}
input,select,button{padding:.75rem;border-radius:.65rem;border:1px solid #abb8ae;margin:.4rem 0 1rem}
button{color:white;background:#14513b;cursor:pointer}small{color:#425a4d}pre{white-space:pre-wrap}</style>
<main><small>Private response · Fictional rehearsal</small><h1>One question for you</h1>
<form><label>Access code<input name="pin" inputmode="numeric" autocomplete="off" required></label><button>Continue</button></form>
<p role="status"></p><small>You can also reply by email or decline. No account needed.</small></main>
<script>
const key=location.hash.slice(1),form=document.querySelector('form'),title=document.querySelector('h1'),notice=document.querySelector('p')
history.replaceState(null,'','/')
let fields,proof
function add(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
form.onsubmit=async e=>{
  e.preventDefault()
  const data=new FormData(form),button=form.querySelector('button')
  button.disabled=true
  try{
    const input={}
    if(fields)for(const [i,[k,type]] of Object.entries(fields).entries()){
      const value=data.get('answer'+i)
      input[k]=type==='number'?Number(value):type==='boolean'?value==='yes':value
    }
    const r=await fetch('/',{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',credentials:'omit',
      redirect:'error',body:JSON.stringify(fields?{key,proof,input}:{key,pin:data.get('pin')})})
    if(!r.ok)throw Error()
    const result=await r.json()
    form.replaceChildren()
    if(fields){
      title.textContent='Thank you'
      notice.textContent='Your response is waiting for review. Reply by email if you need to correct it.'
      if(result.sample){
        const details=add(form,'details','')
        add(details,'summary','Create my own version')
        add(details,'p','A blank example for your own workspace. Rename the fields and decide who may respond. No entries or access are included.')
        add(details,'p','Try changing the labels below. This example stays in this tab and sends nothing.')
        for(const [key,type] of Object.entries(result.sample)){
          const label=add(details,'label',type==='boolean'?'Yes or no':type==='number'?'Number':'Short answer')
          const name=add(label,'input','')
          name.value=key;name.maxLength=50;name.autocomplete='off'
        }
        const structure=add(details,'details','')
        add(structure,'summary','Blank structure')
        add(structure,'pre',JSON.stringify(result.sample,null,2))
      }
      return
    }
    notice.textContent='Only these answers go to the organizer for review. No automatic decision. Saved entries last at most seven days.'
    title.textContent=result.question
    fields=result.fields;proof=result.proof
    for(const [i,[k,type]] of Object.entries(fields).entries()){
      const label=add(form,'label',k),el=add(label,type==='boolean'?'select':'input','')
      el.required=true;el.name='answer'+i
      if(type==='boolean')for(const s of ['','yes','no'])add(el,'option',s)
      else if(type==='number'){el.type='number';el.step='any'}
      else el.maxLength=500
    }
    add(form,'button','Send response')
  }catch{notice.textContent='Check your code and answers. The invitation may have ended.';button.disabled=false}
}
</script></html>`

export async function invite(program:Definition,action:Extract<GuestAction,{kind:'invite'}>,options:Options){
  shape(action,'blank,id,kind,question,to')
  const {id,to,blank}=action,question=line(action.question,240)
  const {guest}=layout(program)
  requireThat(guest&&typeof blank==='boolean'&&typeof to==='string'&&/^[A-Za-z0-9._+-]{1,48}@example\.test$/.test(to)&&
    to.toLowerCase()!==from&&!/\p{Cf}/u.test(question))
  const fields=Object.fromEntries(guest.map(k=>[k,program.fields[k]]))
  const key=secret(),pin=String(randomInt(10000000,100000000)),message=randomUUID()
  const start=options.now(),until=Math.min(start+30*60_000,options.until)
  let origin='',proof='',attempts=0,ended=false,claimed=false
  let view:Invitation
  const valid=()=>!ended&&options.now()>=start&&options.now()<until&&options.valid()
  const accept=(response:Pick<Invitation,'body'|'reply'>)=>{
    requireThat(valid()&&!claimed)
    claimed=true
    proof=''
    Object.assign(view,response)
    options.changed()
  }
  const server=createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:4096},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    try{
      requireThat(req.url==='/'&&'http://'+req.headers.host===origin&&valid()&&!claimed)
      if(req.method==='GET'){
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.end(page)
        return
      }
      requireThat(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json')
      const chunks:Buffer[]=[]
      let size=0
      for await(const b of req){size+=b.length;requireThat(size<=8192);chunks.push(b)}
      const body=JSON.parse(Buffer.concat(chunks).toString())
      requireThat(valid()&&!claimed&&body.key===key)
      res.setHeader('Content-Type','application/json')
      if('pin' in body){
        shape(body,'key,pin')
        requireThat(!proof&&++attempts<=5&&body.pin===pin)
        proof=secret()
        res.end(JSON.stringify({proof,question,fields}))
        return
      }
      shape(body,'input,key,proof')
      requireThat(proof&&body.proof===proof)
      checkedInput(fields,body.input)
      accept({reply:body.input})
      const sample=blank?Object.fromEntries(Object.values(fields).map((type,i)=>['field'+(i+1),type])):undefined
      res.end(JSON.stringify({received:true,sample}))
    }catch{res.writeHead(403);res.end()}
  })
  server.maxConnections=8
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const addr=server.address()
  requireThat(addr&&typeof addr!=='string')
  origin='http://127.0.0.1:'+addr.port
  const url=origin+'/#'+key
  const email=['From: '+from,'To: '+to,'Message-ID: '+wireId(message,from),'Subject: A question for you',
    'Content-Type: text/plain; charset=utf-8','Content-Transfer-Encoding: 8bit','',question,'',
    'Please reply in plain text, or use this optional local form with the separate code:',
    url,'No account is needed. You can decline or correct by email. Fictional test only.',''].join('\r\n')
  view={id,to,question,pin,url,until,email}
  const timer=setTimeout(close,Math.max(1,until-start))
  function close(){
    if(ended)return
    ended=true
    clearTimeout(timer)
    server.close()
    server.closeAllConnections()
  }
  return {close,valid,view,async mail(raw:string,current:()=>boolean){
    const reply=await readReply(raw,message,to,{from,ancestors:[],seen:[]})
    requireThat(!reply.attachment&&current())
    accept({body:reply.body})
  }}
}
