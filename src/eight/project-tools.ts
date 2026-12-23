import {readFileSync,lstatSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import nodemailer from 'nodemailer'
import {requireThat,line} from '../policy.ts'
import {isMessageBody} from '../mail.ts'

export type Source={title:string,url:string,summary:string}
export type Letter={to:string,subject:string,body:string}
export type Outbox={from:string,recipients:string[],version:string,send:(letter:Letter,id:string,signal:AbortSignal)=>Promise<void>}
export type Catalog='Wikipedia'|'Crossref'
export type Lookup=(catalog:Catalog,query:string,signal:AbortSignal)=>Promise<Source[]>
const plain=(text:unknown,n:number)=>typeof text==='string'?text.slice(0,8000)
  .replace(/<[^>]*>/gu,' ').replace(/&(?:amp|lt|gt|quot|#39);/g,' ')
  .replace(/[\p{C}\s]+/gu,' ').trim().slice(0,n):''

// Only fixed public search endpoints. Results are citations, never fetch targets.
export function searchIndex(request:typeof fetch=fetch):Lookup{
  return async(catalog,query,signal)=>{
    const wiki=catalog==='Wikipedia'
    requireThat(wiki||catalog==='Crossref')
    const url=new URL(wiki?'https://en.wikipedia.org/w/api.php':'https://api.crossref.org/works')
    const term=line(query,200)
    url.search=wiki?new URLSearchParams({action:'query',list:'search',srsearch:term,srlimit:'4',format:'json'}).toString():
      new URLSearchParams({query:term,rows:'4',select:'DOI,title,abstract,published,publisher'}).toString()
    const response=await request(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      headers:{Accept:'application/json','User-Agent':'Planetary/0.1 (https://github.com/Planetary-e/planetary)'}})
    requireThat(response.ok&&response.body&&response.headers.get('content-type')?.includes('application/json'))
    const reader=response.body.getReader(),blocks:Buffer[]=[]
    let size=0
    try{
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        size+=value.length
        requireThat(size<=256000)
        blocks.push(Buffer.from(value))
      }
    }finally{await reader.cancel()}
    signal.throwIfAborted()
    const raw=JSON.parse(Buffer.concat(blocks).toString())
    const hits=wiki?raw?.query?.search:raw?.message?.items
    requireThat(Array.isArray(hits))
    const sources:Source[]=[]
    for(const entry of hits.slice(0,4)){
      const title=plain(wiki?entry?.title:entry?.title?.[0],160)
      if(!title)continue
      if(wiki&&Number.isSafeInteger(entry.pageid)&&entry.pageid>0)
        sources.push({title,url:'https://en.wikipedia.org/?curid='+entry.pageid,summary:plain(entry.snippet,320)})
      if(!wiki&&typeof entry.DOI==='string'&&/^10\.\d{4,9}\/[a-z\d._()/-]{1,140}$/i.test(entry.DOI)&&!entry.DOI.includes('..'))
        sources.push({title,url:'https://doi.org/'+entry.DOI,summary:plain(entry.abstract??entry.publisher,320)})
    }
    return sources
  }
}

export function address(value:unknown){
  const email=line(value,254)
  requireThat(/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(email))
  return email
}

// Only the owner can provision a relay and individual contacts outside the
// workspace. Re-read before dispatch so removing or changing it revokes work.
export function personalMail(root:string):Outbox|undefined{
  try{
    const file=join(root,'outreach.json')
    const stat=lstatSync(file)
    requireThat(stat.isFile()&&stat.nlink===1&&stat.size<=16384&&!(stat.mode&0o077)&&stat.uid===process.getuid?.())
    const raw=readFileSync(file,'utf8')
    const {host,from,user,password,recipients}=JSON.parse(raw)
    requireThat(typeof host==='string'&&/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(host)&&
      typeof user==='string'&&user&&typeof password==='string'&&password&&Array.isArray(recipients)&&recipients.length<=64)
    const sender=address(from),allowed=recipients.map(address)
    return {from:sender,recipients:allowed,version:createHash('sha256').update(raw).digest('hex'),
      async send(letter,id,signal){
        requireThat(allowed.includes(address(letter.to))&&isMessageBody(letter.body))
        const transport=nodemailer.createTransport({host,port:465,secure:true,tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},
          connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000,disableFileAccess:true,disableUrlAccess:true,auth:{user,pass:password}})
        signal.throwIfAborted()
        const stop=()=>transport.close()
        signal.addEventListener('abort',stop,{once:true})
        try{
          const info=await transport.sendMail({envelope:{from:sender,to:[letter.to]},from:sender,to:letter.to,
            messageId:'<'+id+'@'+sender.split('@')[1]+'>',subject:line(letter.subject,160),text:letter.body})
          requireThat(info.accepted.length===1&&!info.rejected.length)
        }finally{signal.removeEventListener('abort',stop);stop()}
      }}
  }catch{return}
}
