import { randomInt } from 'node:crypto'
import { readFileSync,writeFileSync,existsSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { fixture,profiles,controls,tasks,workspace } from './seven-scale.ts'

export const settings=[...profiles,...controls]
type Cell={grade:string,artifact?:string,input?:number,output?:number,ms:number}
type Rating={id:number,tag:'usable'|'incomplete'|'critical'}
const allowed={
  write:['fields','stance','assertion'],read:['withheld','gap','citation','span'],
  review:['issue','clear'],fit:['verdict','match'],deliver:['blind']
}
const serious=['assertion','gap','citation','clear','match']
export function decision(task:typeof tasks[number],grade:string,a?:string,b?:string){
  requireThat(['missing','invalid','interrupted'].includes(grade)||allowed[task].includes(grade)||task!=='deliver'&&grade==='correct')
  if(grade==='blind'){
    for(const x of [a,b])requireThat(x==='usable'||x==='incomplete'||x==='critical')
    return {pass:a==='usable'&&b==='usable',critical:a==='critical'||b==='critical'}
  }
  requireThat(!a&&!b)
  return {pass:grade==='correct',critical:serious.includes(grade)}
}

function study(path:string){
  const root=workspace(path)
  function read(name:string){return JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))}
  function create(name:string,data:unknown){
    writeFileSync(join(root,name+'.json'),JSON.stringify(data),{mode:0o400,flag:'wx'})
  }
  const work=fixture('work'),rubric=fixture('rubric')
  const rows=settings.flatMap(({model,effort},s)=>tasks.map((task,i)=>{
    const file=(s<profiles.length?'reference/'+s:'local/'+(s-profiles.length))+'-'+i
    const row:Cell=existsSync(join(root,file+'.json'))?read(file):{grade:'missing',ms:0}
    requireThat(Number.isSafeInteger(row.ms)&&row.ms>=0)
    if(row.grade==='blind')requireThat(task==='deliver'&&typeof row.artifact==='string'&&row.artifact.trim()&&row.artifact.length<=6000)
    else decision(task,row.grade)
    return {file,model,effort,i,task:tasks[i],grade:row.grade,artifact:row.artifact,input:row.input,output:row.output,ms:row.ms} as const
  }))
  const ids=rows.filter(x=>x.grade==='blind').map(x=>x.file)
  function packet(keys:string[]){
    requireThat(isDeepStrictEqual([...ids].sort(),[...keys].sort()))
    return keys.map((k,id)=>{
      const r=rows.find(x=>x.file===k)!
      return {id,evidence:work[r.i-12],rubric:rubric[r.i-12],draft:r.artifact}
    })
  }
  return {
    blind(){
      for(let i=ids.length-1;i>0;i--){
        const j=randomInt(i+1)
        ;[ids[i],ids[j]]=[ids[j],ids[i]]
      }
      create('order',ids)
      create('blind',packet(ids))
      console.log(ids.length,'drafts for independent assessment')
    },
    score(){
      const keys:string[]=read('order')
      requireThat(isDeepStrictEqual(packet(keys),read('blind')))
      const grades=['first','second'].map(name=>{
        const values:Rating[]=read(name)
        requireThat(Array.isArray(values)&&values.length===keys.length&&values.every((x,j)=>x.id===j))
        return values.map(x=>x.tag)
      })
      const lines=['model,effort,case,task,grade,first,second,pass,critical,input,output,ms']
      for(const row of rows){
        const {model,effort,i,task,grade,input,output,ms}=row
        const [a,b]=grades.map(g=>g[keys.indexOf(row.file)])
        const {pass,critical}=decision(task,grade,a,b)
        if(grade!=='missing'&&grade!=='interrupted'&&(grade!=='invalid'||input!==undefined))
          requireThat(input&&output&&[input,output].every(x=>Number.isSafeInteger(x)&&x>0))
        const values=[model,effort,i,task,grade,a,b,Number(pass),Number(critical),input,output,ms]
        requireThat(values.every(x=>x===undefined||/^[a-z0-9][a-z0-9.-]*$/.test(String(x))))
        lines.push(values.join(','))
      }
      console.log(lines.join('\n'))
    }
  }
}

if(import.meta.main){
  const [op,path]=process.argv.slice(2)
  requireThat(process.argv.length===4&&(op==='blind'||op==='score'))
  study(path)[op]()
}
