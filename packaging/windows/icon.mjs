// Regenerate the Windows resource from the original Mac tile on a Mac.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const folder=mkdtempSync(join(tmpdir(),'planetary-icons-'))
try{
  execFileSync('/usr/bin/swift',['macos/Icon.swift',folder])
  const sizes=[16,32,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  let offset=header.length
  const images=sizes.map((size,i)=>{
    const png=readFileSync(join(folder,size===64?'icon_32x32@2x.png':'icon_'+size+'x'+size+'.png'))
    const pos=6+16*i
    header[pos]=header[pos+1]=size%256
    header.writeUInt16LE(1,pos+4)
    header.writeUInt16LE(32,pos+6)
    header.writeUInt32LE(png.length,pos+8)
    header.writeUInt32LE(offset,pos+12)
    offset+=png.length
    return png
  })
  writeFileSync('packaging/windows/desktop/Planetary.ico',Buffer.concat([header,...images]))
}finally{rmSync(folder,{recursive:true})}
