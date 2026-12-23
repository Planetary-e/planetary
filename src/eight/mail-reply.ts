import PostalMime,{addressParser} from 'postal-mime'
import {isMessageBody} from '../mail.ts'
import {Blocked,requireThat} from '../policy.ts'

export const mailId=/^<[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]{1,128}@[a-zA-Z0-9.-]{1,253}>$/
export const wireId=(id:string,from:string)=>'<'+id+'@'+from.split('@')[1]+'>'
export type Receipt={from:string,ancestors:string[],seen:string[],
  reply?:{mid:string,body:string,followup:boolean,attachment?:{name:string,text:string}},
  ended?:'declined'|'withdrawn'}
export type Preview={body:string,attachment?:string}

function single(value:string|undefined,expected:string){
  if(!value||value.split('@').length!==2||value!==expected&&!value.endsWith('<'+expected+'>'))return false
  const list=addressParser(value)
  return list.length===1&&list[0].address===expected&&!/[@<>\p{Cf}]/u.test(list[0].name??'')
}

// Header agreement is routing evidence only. A person still checks the
// sender, content and participation terms in their own mail client.
export async function readReply(raw:string,id:string,to:string,receipt:Receipt){
  try{
    requireThat(typeof raw==='string'&&raw.length<=65536)
    const bytes=Buffer.from(raw,'base64')
    requireThat(bytes.toString('base64')===raw)
    const parsed=await PostalMime.parse(bytes,{maxHeadersSize:16384,maxPartCount:4,maxNestingDepth:2,
      maxRfc822NestingDepth:0,forceRfc822Attachments:true})
    const h=new Map<string,string>()
    for(const {key,value} of parsed.headers){
      requireThat(!/^(?:cc$|bcc$|sender$|resent-|list-|x-auto|x-fw|x-forward|x-failed|x-loop|x-redirect|delivered-to-spam|disposition-notification|return-receipt)/i.test(key))
      if(h.has(key))requireThat(['received','authentication-results','dkim-signature','x-received'].includes(key))
      h.set(key,value)
    }
    const mid=h.get('message-id'),parent=wireId(id,receipt.from)
    const path=[...receipt.ancestors,parent]
    requireThat(mid&&mailId.test(mid)&&!path.includes(mid)&&h.get('in-reply-to')===parent&&
      single(h.get('from'),to)&&single(h.get('to'),receipt.from)&&(!h.has('reply-to')||single(h.get('reply-to'),to)))
    if(h.has('references')){
      const refs=h.get('references')!.trim().split(/\s+/u)
      requireThat(refs.length<=path.length&&refs.every((r,i)=>path.at(i-refs.length)===r))
    }
    requireThat(/^no$/i.test(h.get('auto-submitted')??'no')&&!h.has('precedence')&&h.get('return-path')!=='<>'&&
      !/(?:^|\s)(?:fw(?:d)?|auto(?:matic)?[ -]?reply|out of office)\s*[:：]/iu.test(parsed.subject??''))
    requireThat(!parsed.html&&/^(?:text\/plain|multipart\/mixed)(?:\s*;|$)/i.test(h.get('content-type')??'text/plain'))
    const body=parsed.text?.replace(/\r\n/g,'\n').trim()
    requireThat(isMessageBody(body)&&!/[\p{Cf}\r]/u.test(body)&&
      !/^(?:[> \t]*(?:-+\s*)?(?:begin forwarded message|forwarded message|original message|from:|automatic reply|out of office))/imu.test(body))
    const [file]=parsed.attachments
    requireThat(parsed.attachments.length<=1)
    if(!file)return {mid,body}
    requireThat(file.disposition==='attachment'&&file.mimeType==='text/plain'&&file.filename&&
      /^[\w -]{1,72}\.txt$/i.test(file.filename)&&!file.related&&!file.contentId&&typeof file.content!=='string'&&file.content.byteLength<=4096)
    const text=new TextDecoder('utf-8',{fatal:true}).decode(file.content).replace(/\r\n/g,'\n')
    requireThat(isMessageBody(text)&&!/[\p{Cf}\r]/u.test(text))
    return {mid,body,attachment:{name:file.filename,text}}
  }catch{
    throw new Blocked('Choose a direct, plain-text reply to this message. Check the addresses, thread and attachments in your mail app.')
  }
}
