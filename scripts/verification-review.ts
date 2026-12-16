import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { contexts, scoreVerification, type VerificationStudy } from './verification-score.ts'
import { digest } from './open-briefs.ts'

const [mode,path,value]=process.argv.slice(2)
if(mode==='report') {
  console.log(JSON.stringify(scoreVerification(JSON.parse(readFileSync(path,'utf8'))),null,2))
} else {
  const root=realpathSync(path)
  const info=lstatSync(root)
  requireThat(dirname(root)===realpathSync(tmpdir()) && !(info.mode&0o077) &&
    (!process.getuid || info.uid===process.getuid()))
  function read(name:string) {
    const file=join(root,name+'.json'), metadata=lstatSync(file)
    requireThat(metadata.isFile() && metadata.uid===info.uid && !(metadata.mode&0o077))
    return JSON.parse(readFileSync(file,'utf8'))
  }
  function save(name:string,data:unknown) {
    writeFileSync(join(root,name+'.json'),JSON.stringify(data)+'\n',{mode:0o600,flag:'wx'})
  }
  const packets:string[][]=read('review')
  const cases=contexts(process.argv.includes('--owners'))
  const byGoal=cases.map(({goal,idea,note,source,answer})=>digest([goal,idea,note,source,answer]))
  requireThat(packets.length<=cases.length*2 && packets.every(p=>p.length===7 &&
    p.every(x=>typeof x==='string' && x.length<=650) && byGoal.includes(digest(p.slice(0,5)))))
  if(mode==='show') {
    const start=Number(value)
    requireThat(Number.isSafeInteger(start) && start>0 && start<=packets.length)
    console.log(packets.length,'distinct proposals')
    packets.slice(start-1,start+14).forEach((row,i)=>console.log(start+i,JSON.stringify(row)))
  } else if(mode==='grade') {
    const grades=[...value.replace(/\s+/g,'')]
    requireThat(grades.length===packets.length && grades.every(g=>/^[JPV]$/.test(g)))
    save('grades',grades)
  } else {
    requireThat(mode==='finish')
    const grades:string[]=read('grades')
    const {ids,...study}:VerificationStudy & {ids:string[]}=read('key')
    requireThat(ids.length===packets.length && new Set(ids).size===ids.length &&
      grades.length===ids.length && grades.every(g=>/^[JPV]$/.test(g)))
    const used=new Set()
    for(const [i,row] of study.rows.entries()) {
      row.grades=row.grades.map(id=>{
        if(id==='H'||id==='F') return id
        const j=ids.indexOf(id)
        requireThat(j>=0 && byGoal[i]===digest(packets[j].slice(0,5)))
        used.add(id)
        return grades[j]
      })
    }
    requireThat(used.size===ids.length)
    const result=scoreVerification(study)
    save('scores',study)
    console.log(JSON.stringify(result,null,2))
  }
}
