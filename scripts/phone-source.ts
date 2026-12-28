import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import ts from 'typescript'
import type {SourceSession,SourceView} from '../src/mobile-review.ts'
import {requireThat} from '../src/policy.ts'

// The rehearsal reads one public blob. No checkout discovery from a packet,
// repository scripts, local changes, hooks, user configuration or model tools.
export const revision='e5c863a759c4ae030e9be031f428a5dce4444a69'
const file='web/mac-workspace.tsx'
const clean={PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',
  GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:''}
export function publicSource(){
  return execFileSync('/usr/bin/git',['show',revision+':'+file],{encoding:'utf8',env:clean,maxBuffer:32768,timeout:5000})
}

function labels(text:string){
  const tree=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  const found:{label:string,at:number}[]=[]
  function visit(n:ts.Node){
    if(ts.isJsxText(n)&&n.text.trim()){
      const label=n.text.trim()
      found.push({label,at:n.pos+n.text.indexOf(label)})
    }
    ts.forEachChild(n,visit)
  }
  visit(tree)
  return found
}
function check(text:string){
  const result=ts.transpileModule(text,{fileName:file,reportDiagnostics:true,
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}})
  requireThat(!result.diagnostics?.length&&result.outputText.length)
}
function patch(before:string,after:string,at:number){
  const lines=before.split('\n'),i=before.slice(0,at).split('\n').length-1
  const start=Math.max(0,i-2),end=Math.min(lines.length-Number(before.endsWith('\n')),i+3)
  const range=(start+1)+','+(end-start)
  const diff=['diff --git a/'+file+' b/'+file,'--- a/'+file,'+++ b/'+file,'@@ -'+range+' +'+range+' @@',
    ...lines.slice(start,i).map(s=>' '+s),'-'+lines[i],'+'+after.split('\n')[i],
    ...lines.slice(i+1,end).map(s=>' '+s),''].join('\n')
  requireThat(Buffer.byteLength(diff)<=6000)
  return diff
}

export function phoneSource(base:string){
  requireThat(Buffer.byteLength(base)<=32768)
  const root=mkdtempSync(join(tmpdir(),'planetary-source-'))
  const path=join(root,file)
  mkdirSync(join(root,'web'))
  writeFileSync(path,base,{flag:'wx',mode:0o600})
  const read=()=>readFileSync(path,'utf8')
  function git(diff:string,checkOnly:boolean){
    execFileSync('/usr/bin/git',['apply','--no-index',...(checkOnly?['--check']:[]),'-'],
      {input:diff,cwd:root,env:{...clean,GIT_CEILING_DIRECTORIES:root},timeout:3000,stdio:'pipe'})
  }
  const guide='Search the Mac workspace with Find “project” or try Change “New project” to “Start a project”.'
  let view:SourceView={status:'ready',message:guide,diff:'',request:''}
  let current=base
  let pending:{before:string,after:string,at:number,request:string}|undefined
  let last:typeof pending
  const result=(status:SourceView['status'],message:string,diff='',request='')=>view={status,message,diff,request}
  const source:SourceSession={
    view:()=>({...view}),
    discard(){
      pending=undefined
      if(last)result('applied','Your last change is still in the test copy.',patch(last.before,last.after,last.at),last.request)
      else result('stopped','No change applied. '+guide)
    },
    preview(request){
      pending=undefined
      requireThat(read()===current)
      const entries=labels(current)
      const find=/^find ["“]([^"”\n]{1,80})["”][.!]?$/iu.exec(request)
      if(find){
        const matches=entries.filter(item=>item.label.toLowerCase().includes(find[1].toLowerCase()))
        const summary=matches.slice(0,3).map(({label,at})=>'L'+current.slice(0,at).split('\n').length+
          ' “'+label.replace(/\s+/g,' ').slice(0,40)+'”').join(' · ')
        return result('found',matches.length?matches.length+' matches · '+summary:'No matching static labels. Try a shorter word.','',request)
      }
      const match=/^(?:change|replace|rename) ["“]([^"”\n]{1,80})["”] (?:to|with) ["“]([\p{L}\p{N} .,!?:’'()-]{1,80})["”][.!]?$/iu.exec(request)
      if(!match||match[2]!==match[2].trim()||match[1]===match[2])
        return result('clarify',guide,'',request)
      const [,old,next]=match
      const hits=entries.filter(x=>x.label===old)
      if(hits.length!==1)return result('clarify',hits.length?'More than one label matches. Choose a unique label.':
        'No exact static label found. Try Find “project”.','',request)
      const at=hits[0].at
      const after=current.slice(0,at)+next+current.slice(at+old.length)
      check(after)
      const diff=patch(current,after,at)
      git(diff,true)
      pending={before:current,after,at,request}
      return result('review','One proposed label change. TSX syntax and Git patch checks passed.',diff,request)
    },
    async commit(action,save){
      const edit=action==='apply'?pending:last
      requireThat(edit&&(action==='apply'?view.status==='review':view.status==='applied'))
      const after=action==='apply'?edit.after:edit.before
      requireThat(read()===current&&current===(action==='apply'?edit.before:edit.after))
      const diff=patch(current,after,edit.at)
      git(diff,true)
      git(diff,false)
      try{
        requireThat(read()===after)
        check(after)
        await save(diff)
      }catch(error){
        writeFileSync(path,current)
        throw error
      }
      current=after
      last=action==='apply'?edit:undefined
      pending=undefined
      result(action==='apply'?'applied':'undone',action==='apply'?'Applied to the test copy. Patch saved in the project.':
        'Undone in the test copy. Reverse patch saved.',diff,edit.request)
    }
  }
  return {source,read,close:()=>rmSync(root,{recursive:true,force:true})}
}
