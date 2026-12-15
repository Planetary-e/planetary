import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { challenges } from './challenge-bank.ts'
import { scoreChallenge, scorePairs, type Study } from './challenge-score.ts'
import { digest } from './open-briefs.ts'

const [mode,dir,pass,value]=process.argv.slice(2)
if(mode==='report' || mode==='pairs') {
  const study=JSON.parse(readFileSync(dir,'utf8'))
  console.log(JSON.stringify(mode==='pairs'?scorePairs(study):scoreChallenge(study),null,2))
} else {
  const root=realpathSync(dir)
  const info=lstatSync(root)
  requireThat(dirname(root)===realpathSync(tmpdir()) && !(info.mode&0o077) &&
    (!process.getuid || info.uid===process.getuid()))
  const read=(name:string)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))
  const save=(name:string,data:unknown)=>writeFileSync(join(root,name+'.json'),JSON.stringify(data)+'\n',
    {mode:0o600,flag:'wx'})
  const {seed,bank,map,stats}=read('key')
  const cases=challenges(seed)
  requireThat(bank===digest(cases))
  const pages:string[][][]=read('review')
  requireThat(pages.length===2 && map.length===2 && stats.length===cases.length)
  const seen=new Set<string>()
  for(const [p,page] of pages.entries()) {
    requireThat(page.length===cases.length && map[p].length===cases.length)
    const casesOnPage=new Set()
    for(const [j,row] of page.entries()) {
      const [i,k]=map[p][j]
      requireThat(Number.isInteger(i) && cases[i] && (k===0 || k===1) && !casesOnPage.has(i) && !seen.has(i+'/'+k))
      casesOnPage.add(i)
      seen.add(i+'/'+k)
      const {goal,a,b}=cases[i]
      requireThat(digest(row.slice(0,3))===digest([goal,a,b]) &&
        row.length===(stats[i][k].failed ? 3 : 5) && row.every(x=>typeof x==='string' && x.length<=650))
    }
  }
  if(mode==='show' || mode==='grade') {
    requireThat(pass==='1'||pass==='2')
    const page=pages[Number(pass)-1]
    if(mode==='show') {
      const first=Number(value??1)
      requireThat(Number.isInteger(first) && first>0 && first<=page.length)
      page.slice(first-1,first+11).forEach((row,i)=>console.log(first+i,JSON.stringify(row)))
    } else {
      const grades=value.trim().split(/\s+/)
      requireThat(grades.length===page.length && grades.every((g,i)=>/^[JPVHF]$/.test(g) && (g==='F')===(page[i].length===3)))
      save('pass'+pass,grades)
    }
  } else {
    requireThat(mode==='finish')
    const {model,usage,flags}=read('flags')
    const rows:Study['rows']=cases.map((_,i)=>({stats:stats[i],ratings:['',''],...flags[i]}))
    for(const p of [0,1]) {
      const grades=read('pass'+(p+1))
      for(const [j,[i,k]] of map[p].entries()) rows[i].ratings[k]=grades[j]
    }
    const study={seed,bank,model,usage,rows}
    const report=scoreChallenge(study)
    save('scores',study)
    console.log(JSON.stringify(report,null,2))
  }
}
