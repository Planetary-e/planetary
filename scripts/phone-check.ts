import {execFile,execFileSync,type ChildProcess} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {requireThat} from '../src/policy.ts'
import type {ProjectCheck} from '../src/mobile-review.ts'
import {revision} from './phone-source.ts'

// Read a pinned, public tree only. The phone never specifies a command,
// path, environment, revision or repository. Never run the target software.
export function publicCheck():ProjectCheck{
  let child:ChildProcess|undefined
  let state:ReturnType<ProjectCheck['view']>={phase:'idle',message:'Check the public workspace for TSX syntax errors.'}
  return {
    view:()=>({...state}),
    start(){
      requireThat(!child)
      const worker=execFile(process.execPath,['--max-old-space-size=256',fileURLToPath(import.meta.url)],
        {timeout:30000,maxBuffer:16384,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',
          GIT_CONFIG_NOSYSTEM:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:''}},
        (error,stdout)=>{
          if(child!==worker)return
          child=undefined
          const count=Number(stdout.trim())
          state=!error&&Number.isSafeInteger(count)&&count>0&&count<=120?
            {phase:'complete',message:count+' TSX files passed syntax checks at '+revision.slice(0,7)+'.'}:
            {phase:'failed',message:'The check did not finish cleanly. Review the public snapshot on the Mac.'}
        })
      child=worker
      state={phase:'running',message:'Checking the public snapshot on the Mac.'}
    },
    stop(){
      if(!child)return
      child.kill('SIGKILL')
      child=undefined
      state={phase:'cancelled',message:'Check stopped on the Mac.'}
    }
  }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {default:ts}=await import('typescript')
  const git=(...args:string[])=>execFileSync('/usr/bin/git',args,{encoding:'utf8',timeout:3000,maxBuffer:524288,stdio:'pipe'})
  const files=git('ls-tree','-r','--name-only',revision,'web').split('\n').filter(f=>/^web\/[\w-]+\.tsx$/.test(f))
  requireThat(files.length>0&&files.length<=120)
  for(const name of files){
    const text=git('show',revision+':'+name)
    const result=ts.transpileModule(text,{fileName:name,reportDiagnostics:true,
      compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}})
    requireThat(!result.diagnostics?.length)
  }
  process.stdout.write(String(files.length))
}
