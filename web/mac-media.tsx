import {computer} from './desktop.ts'
import {useEffect,useRef,useState} from 'react'
import {SymbolIcon as Icon} from './mac-art.tsx'

type Reader={postMessage:(bytes:string)=>Promise<string>}
const reader=()=> (window as Window&{webkit?:{messageHandlers?:{planetaryOCR?:Reader}}}).webkit?.messageHandlers?.planetaryOCR

// WebKit can add its own metadata when encoding a canvas. Drop optional
// application and comment segments before the host checks the JPEG.
function cleanFrame(url:string){
  const prefix='data:image/jpeg;base64,'
  if(!url.startsWith(prefix))throw Error()
  const raw=atob(url.slice(prefix.length))
  let frame=raw.slice(0,2)
  for(let i=2;i+4<raw.length;){
    const marker=raw.charCodeAt(i+1)
    if(marker===0xda)return prefix+btoa(frame+raw.slice(i))
    const size=raw.charCodeAt(i+2)*256+raw.charCodeAt(i+3)
    if(raw.charCodeAt(i)!==255||size<2)throw Error()
    if((marker<=0xe0||marker>0xef)&&marker!==0xfe)frame+=raw.slice(i,i+size+2)
    i+=size+2
  }
  throw Error()
}

// Draw a fresh still frame. Neither EXIF, filename nor the original file travels.
async function photo(file:File){
  if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||file.size>20*1024*1024)
    throw Error('Choose a PNG, JPEG, WebP or supported HEIC image under 20 MB.')
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const head=String.fromCharCode(...bytes)
  if(!head.startsWith('\x89PNG\r\n\x1a\n')&&!head.startsWith('\xff\xd8\xff')&&
    !(head.startsWith('RIFF')&&head.endsWith('WEBP'))&&!/^....ftyp(heic|heix|mif1|hevc)/s.test(head))
    throw Error('This file is not a supported image.')
  const url=await new Promise<string>((resolve,reject)=>{
    const read=new FileReader()
    read.onload=()=>resolve(String(read.result))
    read.onerror=()=>reject(Error('Couldn’t open this image.'))
    read.readAsDataURL(file)
  })
  const image=new Image()
  try{
    image.src=url
    await image.decode()
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>50000000)throw Error()
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
    const context=canvas.getContext('2d')!
    context.fillStyle='white'
    context.fillRect(0,0,canvas.width,canvas.height)
    context.drawImage(image,0,0,canvas.width,canvas.height)
    return cleanFrame(canvas.toDataURL('image/jpeg',0.9))
  }catch{throw Error('Couldn’t read this image. Try a smaller JPEG or PNG.')}
  finally{image.removeAttribute('src')}
}

export function usePhotos(scope:string,cloud:boolean,locked:boolean,draft:string,edit:(v:string)=>void,max:number){
  const [pictures,show]=useState<{scope:string,items:string[]}>()
  const items=pictures?.scope===scope?pictures.items:[]
  const [error,warn]=useState('')
  const [busy,wait]=useState(false)
  const [drag,hover]=useState(false)
  const generation=useRef(0)
  const input=useRef<HTMLInputElement>(null)
  function clear(){
    generation.current++
    show(undefined);warn('');wait(false);hover(false)
  }
  useEffect(()=>{clear();return ()=>{generation.current++}},[scope])
  const enabled=!!scope&&(cloud||!!reader())
  async function add(files:File[]){
    if(locked||busy||!files.length)return
    if(!enabled){warn('Choose ChatGPT to attach an image.');return}
    if(files.length+items.length>3){warn('Attach up to three images at a time.');return}
    const current=++generation.current
    wait(true);warn('')
    try{
      const data=items.slice()
      for(const file of files){
        data.push(await photo(file))
        if(current!==generation.current)return
      }
      if(data.join('').length>5600000)throw Error('These images are too large together. Remove one or resize them.')
      show({scope,items:data})
    }catch(e){if(current===generation.current)warn((e as Error).message)}
    finally{if(current===generation.current)wait(false)}
  }
  async function extract(){
    const current=++generation.current
    wait(true);warn('')
    try{
      const pieces=[draft]
      for(const image of items){
        pieces.push(await reader()!.postMessage(image.slice(23)))
        if(current!==generation.current)return
      }
      const result=pieces.filter(Boolean).join('\n')
      if(result.length>max){warn('Too much text for one message. Crop the image or select fewer images.');return}
      edit(result)
      clear()
    }catch{if(current===generation.current)warn('Couldn’t find readable text. Try a clearer crop.')}
    finally{if(current===generation.current)wait(false)}
  }
  const button=enabled&&<>
    <input ref={input} hidden type="file" multiple accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
      onChange={e=>{void add(Array.from(e.target.files??[]));e.target.value=''}}/>
    <button className="icon" aria-label="Attach images" title="Attach images" disabled={locked||busy||items.length===3}
      onClick={()=>input.current?.click()}><Icon name="photo"/></button>
  </>
  const tray=<>
    {!!items.length&&<div className="photo-strip" role="group" aria-label="Attached images">
      {items.map((image,index)=><div key={index}>
        <img src={image} alt={'Attachment '+(index+1)}/>
        <button aria-label={'Remove image '+(index+1)} disabled={busy||locked}
          onClick={()=>{show({scope,items:items.filter((_,i)=>i!==index)});warn('')}}><Icon name="close"/></button>
      </div>)}
      {reader()&&<button className="quiet" type="button" disabled={busy||locked} onClick={extract}>Use text only</button>}
    </div>}
    {busy?<small role="status">Reading on this {computer}…</small>:items.length>0&&<small>{cloud?
      'ChatGPT will see these images once. Only the conversation text is saved.':
      `Use text only to extract the words on this ${computer}.`}</small>}
    {error&&<small role="alert">{error}</small>}
  </>
  return {items,busy,add,button,tray,clear,drag,hover}
}

type VoiceBridge={postMessage:(command:Record<string,string>)=>Promise<{state:string}>}
let stopReading:(()=>void)|undefined
export function Listen({text}:{text:string}){
  const [active,set]=useState(false)
  const [error,warn]=useState(false)
  const mine=useRef<(()=>void)|undefined>(undefined)
  const bridge=(window as Window&{webkit?:{messageHandlers?:{planetaryVoice?:VoiceBridge}}}).webkit?.messageHandlers?.planetaryVoice
  useEffect(()=>{
    const stop=()=>mine.current?.()
    window.addEventListener('blur',stop)
    document.addEventListener('visibilitychange',stop)
    return ()=>{
      stop()
      window.removeEventListener('blur',stop)
      document.removeEventListener('visibilitychange',stop)
    }
  },[text])
  if(!window.speechSynthesis&&!bridge)return null
  function play(){
    if(active){mine.current?.();return}
    stopReading?.()
    const synth=window.speechSynthesis
    const voices=synth?.getVoices().filter(v=>v.localService)??[]
    const voice=voices.find(v=>v.default)??voices.find(v=>v.lang===navigator.language)??voices[0]
    let cancel:()=>void
    const stop=()=>{
      if(mine.current!==stop)return
      mine.current=stopReading=undefined
      set(false)
      cancel()
    }
    if(!voice&&!bridge){warn(true);return}
    mine.current=stopReading=stop
    set(true);warn(false)
    if(!voice&&bridge){
      // Some WKWebViews return no local voices. The native read command
      // uses the same foreground lease but never opens a microphone.
      const id=crypto.randomUUID()
      let timer:number|undefined
      cancel=()=>{
        window.clearTimeout(timer)
        void bridge.postMessage({id,op:'cancel'}).catch(()=>{})
      }
      async function poll(command:Record<string,string>){
        try{
          const {state}=await bridge!.postMessage(command)
          if(mine.current!==stop)return
          if(state==='reading')timer=window.setTimeout(()=>void poll({id,op:'poll'}),400)
          else {if(state!=='idle'||command.op==='read')warn(true);stop()}
        }catch{if(mine.current===stop){warn(true);stop()}}
      }
      void poll({id,op:'read',lang:navigator.language.startsWith('es')?'es':'en',reply:text})
      return
    }
    const line=new SpeechSynthesisUtterance(text)
    cancel=()=>synth.cancel()
    line.voice=voice
    line.lang=voice.lang
    line.onend=line.onerror=stop
    synth.speak(line)
  }
  const label=active?'Stop reading':'Read aloud'
  return <><button title={label} aria-label={label} onClick={play}><Icon name={active?'silence':'audio'}/></button>
    {error&&<small role="status">No local voice available.</small>}</>
}
