import {openSync,closeSync,readSync,fstatSync,constants} from 'node:fs'
import {hour,requireThat} from '../src/policy.ts'
import {hostApplication} from '../src/tools/application-host.ts'
import {inspectPackage} from '../src/tools/application-package.ts'

function read(file:string){
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=fstatSync(fd)
    requireThat(stat.isFile()&&stat.size>0&&stat.size<=40960)
    const raw=Buffer.alloc(stat.size)
    requireThat(readSync(fd,raw)===stat.size)
    return inspectPackage(raw.toString('utf8'))
  }finally{closeSync(fd)}
}

if(import.meta.main){
  const [file,flag,hash,mode,...extra]=process.argv.slice(2)
  const copy=read(file)
  if(flag===undefined){
    // Escape terminal control and direction characters before inspection.
    console.log(JSON.stringify(copy,null,2).replace(/[\p{Cf}\u007f-\u009f]/gu,c=>'\\u{'+c.codePointAt(0)!.toString(16)+'}'))
  }else{
    requireThat(flag==='--approve'&&hash===copy.hash&&(!mode||mode==='--minute')&&!extra.length)
    const host=await hostApplication({code:copy.code,until:Date.now()+hour,timed:mode==='--minute'})
    process.once('SIGINT',host.stop)
    process.once('SIGTERM',host.stop)
    console.log('Private local link. Do not share or log it.')
    console.log(host.url)
  }
}
