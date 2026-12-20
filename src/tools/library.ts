import { hour,requireThat } from '../policy.ts'
import { builtin,reference,goals,shape,validate,type Request,type Program,type Goal,type Choice } from './contract.ts'
import { checkInput,type Operation } from './calculations.ts'
import { Disagreement,calculate,digest,evaluate,identify,scenarios,type Revision } from './runner.ts'
import { caller,callScope,type Entry } from './call.ts'
import { parseProgram } from './program.ts'
import kit from '../../benchmarks/toolsmith-v1.json' with {type:'json'}

export type Package={format:'planetary.allocation.1',program:Program,id:string}
type RecordTool=Package&{source:'local study'|'import',revision:Revision,active:boolean,failed?:true,checks:number,work:number,optimized?:number}
type Learning={since:number,until:number,examples?:{goal:Goal,reserve:number,first:string,second?:string},recipe?:{version:1,goal:Goal,reserve:number,checks:number}}
export type Library={slots:Partial<Record<Goal,RecordTool>>,pending?:RecordTool,learning?:Learning}
export const blank=():Library=>({slots:{}})
export type Command=
  | {op:'calculate',operation:Operation,values:number[]}
  | {op:'inspect',goal:Goal}|{op:'import',file:string}
  | {op:'install'|'discard',id:string}
  | {op:'optimize'|'restore'|'retire'|'remove'|'share',goal:Goal,id:string}
  | {op:'learn'|'forget'}
  | {op:'run',request:Request,engine:'builtin'|'installed',judge:'owner'|'gemma',recipe:boolean}
export type Response={library:Library,calculation?:{operation:Operation,values:number[],result:number},preview?:{answer:Choice,request:Request,engine:string},file?:string}

export function pack(program:Program):Package{
  const safe=parseProgram(program)
  return {format:'planetary.allocation.1',program:safe,id:identify(safe)}
}
export function unpack(text:string){
  requireThat(typeof text==='string'&&Buffer.byteLength(text)<=1536)
  const data=JSON.parse(text)
  shape(data,'format,id,program')
  const bundle=pack(data.program)
  requireThat(bundle.id===data.id&&data.format===bundle.format)
  return bundle
}
export function pruneLibrary(lib:Library,now:number){
  if(lib.learning&&(now<lib.learning.since||now>=lib.learning.until))delete lib.learning
  return lib
}

// Explicitly enabled local composition. A repeated positive reserve and
// objective across three different matrices produce a one-click recipe.
// No matrix is retained and a recipe is never applied in the background.
function observe(lib:Library,input:Request){
  const lesson=lib.learning
  if(!lesson||lesson.recipe)return
  const {goal,reserve}=input
  if(!reserve){delete lesson.examples;return}
  const prior=lesson.examples,mark=digest(input.plan.rows)
  if(!prior||prior.goal!==goal||prior.reserve!==reserve){
    lesson.examples={goal,reserve,first:mark}
  }else if(mark!==prior.first&&mark!==prior.second){
    if(!prior.second)prior.second=mark
    else{
      // Exercise the new combination on different fictional inputs before
      // offering it. Include a reserve that leaves no room for any costs.
      const checks=scenarios(10831,24)
      for(const plan of checks){
        const budget=Math.min(100000,reserve+plan.budget)
        const actual=builtin({goal,reserve,plan:{...plan,budget}})
        const expected=reference({...plan,budget:budget-reserve},goal)
        requireThat(actual.choice===expected.choice&&actual.cost+reserve<=budget)
      }
      lesson.recipe={version:1,goal,reserve,checks:checks.length}
      delete lesson.examples
    }
  }
}

export type Context={owner:string,revision:string,now:number,until:number,signal:AbortSignal,
  clock:()=>number,judge?:(goal:Goal,signal:AbortSignal)=>Promise<string>}
export async function changeLibrary(current:Library,c:Command,ctx:Context):Promise<Response>{
  const {signal,clock,now,until}=ctx
  function guard(){
    signal.throwIfAborted()
    const time=clock()
    requireThat(now<=time&&time<until&&until<=now+60000,'This tool request has expired.')
  }
  guard()
  const library=pruneLibrary(structuredClone(current),now)
  const response:Response={library}
  if('goal' in c)requireThat(goals.includes(c.goal))
  switch(c.op){
    case 'calculate':{
      shape(c,'op,operation,values')
      const {operation,values}=structuredClone(c)
      checkInput(operation,values)
      const [result]=await calculate(operation,[values],signal)
      response.calculation={operation,values,result}
      break
    }
    case 'inspect':
    case 'import':{
      shape(c,c.op==='inspect'?'goal,op':'file,op')
      const bundle=c.op==='import'?unpack(c.file):pack(kit[c.goal] as Program)
      const result=await evaluate(bundle.program,1,signal)
      library.pending={...bundle,active:false,revision:1,source:c.op==='import'?'import':'local study',
        checks:result.cases,work:result.work}
      break
    }
    case 'install':case 'discard':{
      shape(c,'id,op')
      const item=library.pending
      requireThat(item&&item.id===c.id)
      if(c.op==='install'){
        const goal=item.program.goal
        requireThat(!library.slots[goal],'Remove the earlier edition first.')
        library.slots[goal]={...item,active:true}
      }
      delete library.pending
      break
    }
    case 'learn':case 'forget':
      shape(c,'op')
      if(c.op==='learn'){
        requireThat(!library.learning)
        library.learning={since:now,until:now+24*hour}
      }else delete library.learning
      break
    case 'run':{
      shape(c,'engine,judge,op,recipe,request')
      requireThat(['builtin','installed'].includes(c.engine)&&['owner','gemma'].includes(c.judge)&&typeof c.recipe==='boolean')
      const input=structuredClone(c.request)
      validate(input)
      const {goal}=input
      const item=library.slots[goal]
      let entry:Entry|undefined
      if(c.engine==='installed'){
        requireThat(item?.active&&identify(item.program)===item.id)
        entry={program:item.program,revision:item.revision}
      }
      if(c.recipe){
        const recipe=library.learning?.recipe
        requireThat(recipe?.version===1&&c.engine==='builtin'&&c.judge==='owner'&&recipe.goal===goal&&recipe.reserve===input.reserve&&clock()<library.learning!.until)
      }
      const scope=callScope(ctx.owner,ctx.revision,input,entry)
      const grant={...scope,approved:true,expires:until}
      const selected=c.judge==='gemma'?await ctx.judge?.(goal,signal):scope.operation
      guard()
      requireThat(selected===scope.operation,'Tool choice did not match your goal. Nothing was run.')
      let answer:Choice
      try{
        const result=await caller(ctx.owner,clock)(ctx.revision,selected,input,entry,grant,signal)
        answer=result.answer
      }catch(error){
        if(!entry||!item||!(error instanceof Disagreement))throw error
        // Never substitute the built-in result for a failed program. Persist
        // only a failure flag. No counterexample or owner data is retained.
        item.active=false
        item.failed=true
        break
      }
      if(c.recipe)requireThat(clock()<library.learning!.until)
      else if(answer.choice!=='X')observe(library,input)
      response.preview={answer,request:input,engine:item&&entry?item.source+' · v'+item.revision:'built-in'}
      break
    }
    case 'optimize':case 'restore':case 'retire':case 'remove':case 'share':{
      shape(c,'goal,id,op')
      const item=library.slots[c.goal]
      requireThat(item&&item.id===c.id&&identify(item.program)===item.id)
      if(c.op==='remove')delete library.slots[c.goal]
      else if(c.op==='retire')item.active=false
      else if(c.op==='restore'){requireThat(!item.failed);item.revision=1;item.active=true}
      else{
        requireThat(item.active)
        if(c.op==='share')response.file=JSON.stringify(pack(item.program))
        else{
          requireThat(item.revision===1)
          const next=await evaluate(item.program,2,signal)
          requireThat(next.work<item.work,'No measured reduction in interpreter operations.')
          item.revision=2
          item.optimized=next.work
        }
      }
      break
    }
    default:throw new Error('Unknown tool command')
  }
  guard()
  pruneLibrary(library,clock())
  return response
}
