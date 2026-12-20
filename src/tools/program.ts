import { requireThat } from '../policy.ts'
import { goals,shape,type Program,type Plan } from './contract.ts'

// Straight-line integer expressions only. No variable names, strings,
// jumps, calls, host objects, code loading or user-controlled iteration.
const inputs=['c0','c1','c2','c3','p0','p1','p2','p3','budget']
const binary=['+','-','min','max','<=']
const values=['a','b','c','d','0']
function tokens(text:string,scalar=false){
  requireThat(typeof text==='string'&&text.length<=100)
  const parts=text.split(' ')
  requireThat(parts.length<=(scalar?20:24))
  let depth=0
  for(const part of parts){
    if((scalar?values:inputs).includes(part))depth++
    else if(!scalar&&part==='neg')requireThat(depth>=1)
    else{
      requireThat((scalar?['+','-','min','max','*','ceildiv']:binary).includes(part)&&depth>=2)
      depth--
    }
  }
  requireThat(depth===1)
  return parts
}
export function parseProgram(value:Program):Program{
  shape(value,'goal,order,where')
  requireThat(goals.includes(value.goal)&&Array.isArray(value.order)&&value.order.length>=1&&value.order.length<=3)
  tokens(value.where)
  for(const expr of value.order)tokens(expr)
  return {goal:value.goal,where:value.where,order:[...value.order]}
}

export function interpret(value:Program,plan:Plan,revision:1|2){
  const program=parseProgram(value)
  const expressions=[program.where,...program.order].map(text=>tokens(text))
  let work=0,best:number[]|undefined,choice='X'
  function evaluate(parts:string[],args:number[],cache:Map<string,number>){
    const stack:number[]=[]
    let prefix='',start=0
    // A cached single-value prefix can replace the same sequence of
    // instructions within this assignment. Never cache across inputs.
    if(revision===2)for(let length=parts.length;length>1;length--){
      const name=parts.slice(0,length).join(' ')+' '
      if(cache.has(name)){
        stack.push(cache.get(name)!)
        prefix=name
        start=length
        break
      }
    }
    for(const op of parts.slice(start)){
      prefix+=op+' '
      work++
      requireThat(work<=2400)
      const idx=inputs.indexOf(op)
      if(idx>=0)stack.push(args[idx])
      else if(op==='neg')stack.push(-stack.pop()!)
      else{
        const b=stack.pop()!,a=stack.pop()!
        stack.push(op==='+'?a+b:op==='-'?a-b:op==='min'?Math.min(a,b):op==='max'?Math.max(a,b):+(a<=b))
      }
      requireThat(Number.isSafeInteger(stack.at(-1)))
      if(revision===2&&stack.length===1)cache.set(prefix,stack[0])
    }
    return stack[0]
  }
  // Candidate domain belongs to the runner. A missing pairing is never exposed.
  for(let n=0;n<256;n++){
    const ids=[n>>6,(n>>4)&3,(n>>2)&3,n&3]
    if(new Set(ids).size!==4)continue
    const cells=ids.map((j,i)=>plan.rows[i][j])
    if(cells.some(x=>x===null))continue
    const args=[...cells.map(c=>c![0]),...cells.map(c=>c![1]),plan.budget]
    const cache=new Map<string,number>()
    if(evaluate(expressions[0],args,cache)!==1)continue
    const score=expressions.slice(1).map(parts=>evaluate(parts,args,cache))
    if(!best||score.reduce((diff,v,i)=>diff||v-best![i],0)>0){
      best=score
      choice=ids.map(i=>'ABCD'[i]).join('')
    }
  }
  return {choice,work}
}

// Separate instruction set for calculation proposals. No strings, calls,
// dynamic addressing or changes to the earlier allocation package format.
export function scalar(expression:string,rows:number[][]){
  const parts=tokens(expression,true)
  requireThat(Array.isArray(rows)&&rows.length>0&&rows.length<=128)
  return rows.map(args=>{
    requireThat(Array.isArray(args)&&args.length===4)
    for(const n of args)requireThat(Number.isSafeInteger(n)&&n>=0&&n<=100000)
    const stack:number[]=[]
    for(const op of parts){
      const idx=values.indexOf(op)
      if(idx>=0)stack.push(idx===4?0:args[idx])
      else{
        const y=stack.pop()!,x=stack.pop()!
        if(op==='ceildiv')requireThat(y>0)
        const n=op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:op==='min'?Math.min(x,y):
          op==='max'?Math.max(x,y):Math.ceil(x/y)
        requireThat(Number.isSafeInteger(n))
        stack.push(n)
      }
    }
    return stack[0]
  })
}
