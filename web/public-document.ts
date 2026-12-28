// Local text projection only. Never render Office HTML, relationships, macros,
// embedded files, formulas or objects. Parse only the named XML parts.
const decode=(data:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(data)
function check(value:unknown):asserts value{
  if(!value)throw Error('Unsupported or damaged document')
}
async function office(file:File){
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
  const u16=(at:number)=>view.getUint16(at,true),u32=(at:number)=>view.getUint32(at,true)
  const end=bytes.length-22
  check(u32(end)===0x06054b50&&u16(end+10)<=512)
  let offset=u32(end+16),used=0
  const parts=new Map<string,number>()
  for(let i=0;i<u16(end+10);i++){
    check(u32(offset)===0x02014b50)
    const length=u16(offset+28),name=decode(bytes.subarray(offset+46,offset+46+length))
    check(!parts.has(name))
    parts.set(name,offset)
    offset+=46+length+u16(offset+30)+u16(offset+32)
  }
  check(offset===end)
  async function xml(name:string){
    const row=parts.get(name)
    check(row!==undefined&&!(u16(row+8)&1))
    const local=u32(row+42),method=u16(row+10),size=u32(row+24)
    check(u32(local)===0x04034b50&&(method===0||method===8)&&size>0&&(used+=size)<=2*1024*1024)
    const start=local+30+u16(local+26)+u16(local+28),last=start+u32(row+20)
    check(last<=end&&decode(bytes.subarray(local+30,local+30+u16(local+26)))===name)
    const raw=bytes.slice(start,last)
    let data=raw
    if(method===8){
      const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      try{
        data=new Uint8Array(size)
        let at=0
        while(true){
          const {value,done}=await reader.read()
          if(done)break
          check(at+value.length<=size)
          data.set(value,at)
          at+=value.length
        }
        check(at===size)
      }finally{await reader.cancel()}
    }
    check(data.length===size)
    const source=decode(data)
    check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source))
    const doc=new DOMParser().parseFromString(source,'application/xml')
    check(!doc.querySelector('parsererror'))
    return doc
  }
  const elements=(root:Document|Element,key:string)=>Array.from(root.getElementsByTagNameNS('*',key))
  const content=(node:Element)=>elements(node,'t').map(t=>t.textContent).join('')
  if(/\.docx$/i.test(file.name))return elements(await xml('word/document.xml'),'p').map(content).join('\n')
  // Only a single, visible worksheet. Display its raw stored values, never a
  // recalculated value. Preserve cell addresses so sparse rows cannot shift.
  const sheets=elements(await xml('xl/workbook.xml'),'sheet')
  check(sheets.length===1&&[null,'visible'].includes(sheets[0].getAttribute('state')))
  const values=parts.has('xl/sharedStrings.xml')?elements(await xml('xl/sharedStrings.xml'),'si').map(content):[]
  const sheet=await xml('xl/worksheets/sheet1.xml')
  check(!elements(sheet,'f').length&&!sheet.querySelector('[hidden="1"],[hidden="true"]'))
  let remaining=262144
  return elements(sheet,'row').map(row=>elements(row,'c').map(cell=>{
    const ref=cell.getAttribute('r'),type=cell.getAttribute('t')
    check(ref&&/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(ref))
    const v=elements(cell,'v')[0]?.textContent
    const text=type==='inlineStr'?content(cell):type==='s'?values[Number(v)]:v??''
    check(typeof text==='string'&&text.length<=32768&&(remaining-=text.length+ref.length+2)>=0)
    return ref+' '+text
  }).join('\t')).join('\n')
}

type Bridge={webkit?:{messageHandlers?:{planetaryPDF?:{postMessage:(input:string)=>Promise<string>}}}}
export const pdfReader=(window as Bridge).webkit?.messageHandlers?.planetaryPDF
export async function publicDocument(file:File){
  check(file.size>0&&file.size<=4*1024*1024)
  if(/\.(docx|xlsx)$/i.test(file.name))return office(file)
  if(/\.pdf$/i.test(file.name)){
    check(pdfReader)
    const bytes=new Uint8Array(await file.arrayBuffer())
    let input=''
    for(let i=0;i<bytes.length;i+=16384)input+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return pdfReader.postMessage(btoa(input))
  }
  check(/\.(txt|md|csv|tsv)$/i.test(file.name)&&file.size<=262144)
  return decode(new Uint8Array(await file.arrayBuffer()))
}
