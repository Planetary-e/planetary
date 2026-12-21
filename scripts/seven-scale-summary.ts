import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { decision,settings } from './seven-scale-report.ts'
import { tasks } from './seven-scale.ts'

function lines(name:string){
  return readFileSync(new URL('../benchmarks/'+name+'.csv',import.meta.url),'utf8').trimEnd().split('\n').slice(1)
}
export function summarize(){
  const scores=lines('model-comparison').map(x=>x.split(','))
  const rows=lines('alpha-7-scale-results')
  assert.equal(rows.length,settings.length*tasks.length)
  return settings.map(({model,effort},p)=>{
    const matching=scores.filter(([lab,name,mode])=>lab==='OpenAI'&&name.toLowerCase().replace(' ','-')===model&&mode===effort)
    assert.equal(matching.length,model.startsWith('gpt-')?1:0)
    const index=matching.length?Number(matching[0][3]):null
    const cases=tasks.map((task,i)=>{
      const fields=rows[p*tasks.length+i].split(',')
      assert.equal(fields.length,12)
      assert.deepEqual(fields.slice(0,4),[model,effort,String(i),task])
      const [grade,a,b,pass,critical,input,output,ms]=fields.slice(4)
      const result=decision(task,grade,a,b)
      assert.deepEqual([pass,critical],[String(Number(result.pass)),String(Number(result.critical))])
      assert([ms,input,output].every(x=>/^\d+$/.test(x)||!x&&['missing','invalid','interrupted'].includes(grade)))
      return {task,grade,...result,input:+input,output:+output,ms:+ms}
    })
    const summary=Array.from(new Set(tasks),task=>{
      const group=cases.filter(x=>x.task===task)
      return [group.filter(x=>x.pass).length,group.filter(x=>x.critical).length,
        group.filter(x=>['missing','interrupted'].includes(x.grade)).length]
    })
    const sum=(key:'input'|'output'|'ms')=>cases.reduce((n,x)=>n+x[key],0)
    return {model,effort,index,summary,input:sum('input'),output:sum('output'),ms:sum('ms')}
  })
}
export function snapshot(){
  const data=summarize().map(({model,effort,summary})=>JSON.stringify({model,effort,summary}))
  return '// EXP-132. Regenerate with node scripts/seven-scale-summary.ts --snapshot\n'+
    '// Columns: write, read, review, fit, deliver. Each holds passes, critical flags, missing.\n'+
    'export const screening=[\n  '+data.join(',\n  ')+'\n] as const\n'
}
if(import.meta.main){
  if(process.argv[2]==='--snapshot')process.stdout.write(snapshot())
  else{
    const rows=summarize()
    console.table(rows.map(({summary,...rest})=>({...rest,...Object.fromEntries(
      Array.from(new Set(tasks),(task,i)=>[task,summary[i].join('/')]))})))
    for(const [i,task] of Array.from(new Set(tasks)).entries()){
      const clean=rows.filter(x=>x.index!==null&&x.summary[i][0]===tasks.filter(t=>t===task).length)
      const lowest=Math.min(...clean.map(x=>x.index!))
      console.log(task,clean.filter(x=>x.index===lowest).map(x=>x.model+' '+x.effort+' ('+x.index+')'))
    }
  }
}
