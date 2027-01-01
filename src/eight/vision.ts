import {requireThat} from '../policy.ts'

// Only inline, canvas-rendered JPEGs. Never accept a path, remote URL, provider file ID
// or EXIF-bearing original. The host checks bounds without decoding untrusted pixels.
export function checkImages(value:unknown):asserts value is string[]{
  const invalid='Choose up to three smaller photos or screenshots.'
  requireThat(Array.isArray(value)&&value.length>0&&value.length<=3,invalid)
  let total=0
  for(const image of value){
    requireThat(typeof image==='string'&&(total+=image.length)<=5_600_000&&
      /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(image),invalid)
    const encoded=image.slice(23),bytes=Buffer.from(encoded,'base64')
    requireThat(bytes.length>100&&bytes.toString('base64')===encoded&&
      bytes.readUInt16BE()===0xffd8&&bytes.readUInt16BE(bytes.length-2)===0xffd9,invalid)
    let frame=false,scan=false
    for(let i=2;i+4<bytes.length;){
      const marker=bytes.readUInt16BE(i),size=bytes.readUInt16BE(i+2)
      requireThat(size>=2&&i+2+size<bytes.length&&marker>=0xff00&&marker!==0xffe1&&
        marker!==0xffed&&marker!==0xfffe,invalid)
      if(marker===0xffda){scan=true;break}
      if(marker>=0xffc0&&marker<=0xffcf&&![0xffc4,0xffc8,0xffcc].includes(marker)){
        requireThat(!frame&&(marker===0xffc0||marker===0xffc2)&&size>=11,invalid)
        for(const offset of [5,7]){
          const side=bytes.readUInt16BE(i+offset)
          requireThat(side>0&&side<=1600,invalid)
        }
        frame=true
      }
      i+=2+size
    }
    requireThat(frame&&scan,invalid)
  }
}
