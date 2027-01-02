import {lstatSync,readFileSync,openSync,fstatSync,closeSync,constants} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {shape} from '../tools/contract.ts'
import {isMessageId,isMessageBody} from '../mail.ts'
import {mailId,wireId} from './mail-reply.ts'
import {dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import nodemailer from 'nodemailer'
import {requireThat,line} from '../policy.ts'

export type Source={title:string,url:string,summary:string}
export type Letter={to:string,subject:string,body:string,thread?:string[]}
export type Outbox={from:string,recipients:string[],version:string,send:(letter:Letter,id:string,signal:AbortSignal,current?:()=>boolean)=>Promise<void>}
export type Catalog='Wikipedia'|'Crossref'|'GitHub'|'Hacker News'
export type Lookup=(catalog:Catalog,query:string,signal:AbortSignal)=>Promise<Source[]>
const plain=(text:unknown,n:number)=>typeof text==='string'?text.slice(0,8000)
  .replace(/<[^>]*>/gu,' ').replace(/&(?:amp|lt|gt|quot|#39);/g,' ')
  .replace(/[\p{C}\s]+/gu,' ').trim().slice(0,n):''

export const slug=/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9_.-]{0,99}$/iu
// Keep a short introduction and the practical entry points even when a long
// release history comes first. Never fetch linked files or split a code fence.
function readmeExcerpt(text:string){
  const max=1800
  if(text.length<=max)return plain(text,max)
  const sections=[{title:'',body:[] as string[]}]
  let fence='',code:string[]=[]
  for(const row of text.split(/\r?\n/u)){
    const marker=/^ {0,3}(`{3,}|~{3,})/.exec(row)?.[1]
    if(fence){
      code.push(row)
      if(marker?.startsWith(fence)&&row.trim()===marker){
        sections.at(-1)!.body.push(code.join(' ↵ '))
        fence=''
      }
    }else if(marker){fence=marker;code=[row]}
    else if(/^ {0,3}#{1,6}\s/u.test(row))sections.push({title:plain(row,120),body:[]})
    else if(row.trim())sections.at(-1)!.body.push(row)
  }
  const excerpt=({title,body}:typeof sections[number],limit:number)=>{
    let value=title
    for(const block of body){
      if(block.length>limit&&/^ {0,3}(`{3,}|~{3,})/.test(block))break
      const line=plain(block,limit+1)
      if(!line)continue
      const next=[value,line].filter(Boolean).join(' ')
      if(next.length<=limit){value=next;continue}
      if(!/^ {0,3}(```|~~~)/.test(block)&&(!value||value===title))value=next.slice(0,limit).replace(/\s*\S+$/u,'')||value
      break
    }
    return value
  }
  const intro=sections.find(s=>s.body.length)
  const chosen=new Set([intro,
    sections.find(s=>/\b(contribut\w*|development|developers?)\b/i.test(s.title)),
    sections.find(s=>/\b(install\w*|start\w*|quickstart|setup|set up|getting started|prerequisites|usage)\b/i.test(s.title)),
    sections.find(s=>/\b(run|example\w*|demo|testing|evaluate)\b/i.test(s.title))])
  const parts:string[]=[]
  for(const section of sections){
    if(chosen.has(section))parts.push(excerpt(section,section===intro?360:470))
  }
  return parts.filter(Boolean).join(' […] ')
}
// Only fixed public search endpoints. Results are citations, never fetch targets.
export function searchIndex(request:typeof fetch=fetch):Lookup{
  return async(catalog,query,signal)=>{
    const wiki=catalog==='Wikipedia'
    const github=catalog==='GitHub',news=catalog==='Hacker News'
    requireThat(wiki||github||news||catalog==='Crossref')
    const term=line(query,200)
    const repo=term.replace(/^(?:https:\/\/)?github\.com\//iu,'').replace(/\/$/,'')
    const readme=github&&slug.test(repo)
    const url=new URL(github?'https://api.github.com/'+(readme?'repos/'+repo+'/readme':'search/repositories'):
      news?'https://hn.algolia.com/api/v1/search':wiki?'https://en.wikipedia.org/w/api.php':'https://api.crossref.org/works')
    url.search=readme?'':github?new URLSearchParams({q:term,per_page:'4'}).toString():
      news?new URLSearchParams({query:term,tags:'story',hitsPerPage:'4'}).toString():
      wiki?new URLSearchParams({action:'query',list:'search',srsearch:term,srlimit:'4',format:'json'}).toString():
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
    if(readme){
      requireThat(raw?.encoding==='base64'&&typeof raw.content==='string')
      const summary=readmeExcerpt(Buffer.from(raw.content,'base64').toString('utf8'))
      return summary?[{url:'https://github.com/'+repo+'#readme',title:repo+' README',summary}]:[]
    }
    const hits=github?raw?.items:news?raw?.hits:wiki?raw?.query?.search:raw?.message?.items
    requireThat(Array.isArray(hits))
    const sources:Source[]=[]
    for(const entry of hits.slice(0,4)){
      if(github){
        if(typeof entry?.full_name==='string'&&slug.test(entry.full_name)&&entry.private===false)
          sources.push({title:entry.full_name,url:'https://github.com/'+entry.full_name,summary:plain(entry.description,320)})
        continue
      }
      if(news){
        const title=plain(entry?.title,160)
        if(title&&typeof entry.objectID==='string'&&/^\d{1,15}$/u.test(entry.objectID))
          sources.push({title,url:'https://news.ycombinator.com/item?id='+entry.objectID,summary:plain(entry.story_text,320)})
        continue
      }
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

type Credential=(service:string,account:string,signal:AbortSignal)=>Promise<string>
const keychain:Credential=async(service,account,signal)=>{
  requireThat(process.platform==='darwin')
  const result=await promisify(execFile)('/usr/bin/security',
    ['find-generic-password','-s',service,'-a',account,'-w'],
    {shell:false,env:{PATH:'/usr/bin:/bin'},maxBuffer:4096,timeout:12000,signal})
  return result.stdout.replace(/\r?\n$/u,'')
}

export class BeforeHandoff extends Error {}

// Polling reads only non-secret settings. Recheck the file and live permission
// after any Keychain prompt, immediately before starting the mail transport.
export function personalMail(root:string,credential:Credential=keychain):Outbox|undefined{
  try{
    const windows=process.platform==='win32'&&process.argv.includes('--desktop')&&credential===keychain
    if(credential===keychain&&process.platform!=='darwin'&&!windows)return
    const path=join(root,windows?'outreach.windows.json':'outreach.json')
    if(windows&&!lstatSync(path,{throwIfNoEntry:false})?.isFile())return
    const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
    let raw:string
    try{
      const stat=fstatSync(fd)
      requireThat(stat.isFile()&&stat.nlink===1&&stat.size<=(windows?32768:16384)&&
        (windows||!(stat.mode&0o077)&&stat.uid===process.getuid?.()))
      raw=readFileSync(fd,'utf8')
    }finally{closeSync(fd)}
    const settings=JSON.parse(windows?JSON.parse(raw).settings:raw)
    shape(settings,'from,host,recipients,user')
    const {host,from,user,recipients}=settings
    requireThat(typeof host==='string'&&host.length<=253&&/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(host)&&
      typeof user==='string'&&user===line(user,254)&&!user.startsWith('-')&&Array.isArray(recipients)&&recipients.length<=64)
    const sender=address(from),allowed=recipients.map(address)
    const version=createHash('sha256').update('keychain-v1\n'+raw).digest('hex')
    return {from:sender,recipients:allowed,version,
      async send(letter,id,signal,current=()=>true){
        let pass:string
        try{
          signal.throwIfAborted()
          requireThat(isMessageId(id)&&allowed.includes(address(letter.to))&&isMessageBody(letter.body))
          if(letter.thread)requireThat(letter.thread.length&&letter.thread.every(mid=>mailId.test(mid)))
          if(windows){
            const helper=join(dirname(process.execPath),'..','Planetary.exe')
            pass=await new Promise<string>((resolve,reject)=>{
              const child=execFile(helper,['--mail'],{signal,windowsHide:true,timeout:12000,maxBuffer:4096},
                (error,stdout)=>error?reject(new Error('Email unavailable')):resolve(stdout))
              child.stdin?.on('error',reject).end(raw)
            })
          }else pass=await credential('org.planetary-e.owner.preview.smtp.'+host,user,signal)
          signal.throwIfAborted()
          requireThat(pass&&!/[\x00-\x1f\x7f]/u.test(pass)&&personalMail(root,credential)?.version===version&&current())
        }catch{throw new BeforeHandoff('Mail settings or Keychain access unavailable.')}
        const transport=nodemailer.createTransport({host,port:465,secure:true,tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},
          connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000,disableFileAccess:true,disableUrlAccess:true,auth:{user,pass}})
        const stop=()=>transport.close()
        signal.addEventListener('abort',stop,{once:true})
        try{
          const info=await transport.sendMail({envelope:{from:sender,to:[letter.to]},from:sender,to:letter.to,
            messageId:wireId(id,sender),subject:line(letter.subject,160),text:letter.body,
            ...(letter.thread&&{inReplyTo:letter.thread.at(-1),references:letter.thread})})
          requireThat(info.accepted.length===1&&!info.rejected.length)
        }catch{throw Error('Mail handoff uncertain.')}
        finally{signal.removeEventListener('abort',stop);stop()}
      }}
  }catch{return}
}
