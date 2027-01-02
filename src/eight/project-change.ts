import {randomUUID,createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {Blocked,line,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'

const root='repos/Planetary-e/planetary'
const body='Prepared in Planetary. The changed file passed a TypeScript syntax check. Review the diff and run the project tests before merging.'
const sourceLimit=18000
type Source={base:string,tree:string,text:string}
type Draft={project:string,path:string,base:string,login:string,title:string,diff:string,branch:string,body:string,ticket:string}
type Post=(resource:string,data:object,signal:AbortSignal)=>Promise<unknown>
export type Repository={
  read:(path:string,signal:AbortSignal)=>Promise<Source>
  main:(signal:AbortSignal)=>Promise<string>
  login:(signal:AbortSignal)=>Promise<string>
  post:Post
}
function sha(value:unknown){
  requireThat(typeof value==='string'&&/^[0-9a-f]{40}$/.test(value),'GitHub did not confirm the requested version.')
  return value
}
function file(path:string){
  requireThat(typeof path==='string'&&path.length<=180&&
    /^(src|web|tests)\/([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)*\.tsx?$/.test(path)&&!path.endsWith('.d.ts'),
    'Choose an existing .ts or .tsx file in src, web or tests.')
}
async function get(resource:string,signal:AbortSignal){
  const res=await fetch('https://api.github.com/'+root+'/'+resource,{redirect:'error',credentials:'omit',signal})
  requireThat(res.ok&&res.body,'Could not read public main. Check the connection or try again later.')
  const reader=res.body.getReader(), chunks:Uint8Array[]=[]
  let bytes=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.length
      requireThat(bytes<=2_000_000)
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks).toString())
  }finally{await reader.cancel()}
}
// Only fixed REST operations. No checkout, shell, inherited GitHub environment or model-supplied commands.
function cli(resource:string,signal:AbortSignal,data?:object){
  const windows=process.platform==='win32'
  const {SystemRoot,ProgramFiles,APPDATA,LOCALAPPDATA}=process.env
  const bin=(windows?[join(ProgramFiles!,'GitHub CLI','gh.exe')]:['/opt/homebrew/bin/gh','/usr/local/bin/gh']).find(p=>existsSync(p))
  requireThat(bin,'GitHub CLI is required. Install it and sign in to github.com first.')
  const args=['api','--hostname','github.com',resource,...(data?['--method','POST','--input','-']:['--jq','.login'])]
  return new Promise<string>((resolve,reject)=>{
    const child=execFile(bin,args,{cwd:windows?SystemRoot:'/',windowsHide:true,signal,timeout:15000,maxBuffer:512000,
      env:{...(windows?{SystemRoot,APPDATA,LOCALAPPDATA,USERPROFILE:homedir(),PATH:join(SystemRoot!,'System32')}:
        {HOME:homedir(),PATH:'/usr/bin:/bin'}),GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1'}},
      (err,out)=>err?reject(new Error('GitHub unavailable')):resolve(out.trim()))
    child.stdin?.on('error',reject).end(data?JSON.stringify(data):'')
  })
}
export function github():Repository{
  const main=async(signal:AbortSignal)=>sha((await get('git/ref/heads/main',signal)).object.sha)
  return {
    main,
    async login(signal){
      try{return await cli('user',signal)}
      catch{throw new Blocked('Check that GitHub CLI is installed and signed in to github.com.')}
    },
    async read(path,signal){
      file(path)
      const base=await main(signal)
      const tree=sha((await get('git/commits/'+base,signal)).tree.sha)
      const index=await get('git/trees/'+tree+'?recursive=1',signal)
      requireThat(!index.truncated&&index.sha===tree)
      const entry=index.tree.find((item:{path:string})=>item.path===path)
      requireThat(entry?.type==='blob'&&entry.mode==='100644'&&entry.size<=sourceLimit,
        'Choose an existing regular source file under 18 KB on main.')
      const blob=await get('git/blobs/'+sha(entry.sha),signal)
      requireThat(blob.encoding==='base64'&&blob.sha===entry.sha)
      const bytes=Buffer.from(blob.content,'base64')
      requireThat(bytes.length===entry.size&&createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===entry.sha)
      return {base,tree,text:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
    },
    async post(resource,data,signal){
      requireThat(['git/trees','git/commits','git/refs','pulls'].includes(resource))
      return JSON.parse(await cli(root+'/'+resource,signal,data))
    }
  }
}

function visible(s:unknown):s is string{
  return typeof s==='string'&&Buffer.from(s).toString()===s&&!/[\p{Cf}\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029]/u.test(s)
}
async function apply(path:string,text:string,result:string){
  let edit
  try{edit=JSON.parse(result);shape(edit,'after,before,title')}
  catch{throw new Blocked('The reply was not a single edit. Try a more specific change.')}
  const {before,after,title}=edit
  requireThat(visible(title)&&line(title,100)===title&&!/[@<>#\[\]]|https?:|skip ci/i.test(title)&&
    visible(before)&&visible(after)&&before.trim()&&after.trim()&&before!==after&&
    !before.endsWith('\n')&&!after.endsWith('\n')&&Buffer.byteLength(result)<=8000,
    'The proposed change is empty, unsafe to display or too large.')
  const padded='\n'+text+'\n',needle='\n'+before+'\n',at=padded.indexOf(needle)
  requireThat(at>=0&&at===padded.lastIndexOf(needle),'The edit must match one exact block of lines. Try a narrower request.')
  const content=text.slice(0,at)+after+text.slice(at+before.length)
  const ts=await import('typescript')
  const check=ts.transpileModule(content,{fileName:path,reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ESNext,jsx:ts.JsxEmit.ReactJSX}})
  requireThat(!check.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error),
    'The proposed change failed the syntax check. Nothing was published.')
  const start=text.slice(0,at).split('\n').length
  const old=before.split('\n'),next=after.split('\n')
  const diff=['@@ -'+start+','+old.length+' +'+start+','+next.length+' @@',
    ...old.map(l=>'-'+l),...next.map(l=>'+'+l)].join('\n')
  return {title,content,diff}
}

type Context={revision:string,project:string,model:string,signal:AbortSignal,current:()=>boolean,
  search:(task:(s:AbortSignal)=>Promise<Source>)=>Promise<Source>,
  generate:(request:string,path:string,text:string)=>Promise<string>}
type Command={approved:true,project:string}&({op:'prepare',request:string,path:string}|{op:'publish'|'discard',ticket:string})
export function projectChange(repo:Repository,clock=Date.now){
  let pending:{draft:Draft,content:string,tree:string,revision:string,model:string,created:number}|undefined
  return async(command:Command,ctx:Context)=>{
    const {signal,project,revision,model}=ctx
    function live(){
      signal.throwIfAborted()
      requireThat(ctx.current(),'The project or connection changed. Prepare a new review.')
    }
    live()
    requireThat(command.approved===true&&command.project===project)
    if(command.op==='prepare'){
      shape(command,'approved,op,path,project,request')
      pending=undefined
      const {path}=command
      file(path)
      const request=line(command.request,1200)
      requireThat(visible(request))
      const login=await repo.login(signal)
      requireThat(/^[a-zA-Z0-9-]{1,39}$/.test(login))
      live()
      const {base,tree,text}=await ctx.search(s=>repo.read(path,s))
      sha(base);sha(tree)
      requireThat(visible(text)&&Buffer.byteLength(text)<=sourceLimit,'Choose a smaller file without hidden characters.')
      live()
      const response=await ctx.generate(request,path,text)
      live()
      const {title,content,diff}=await apply(path,text,response)
      live()
      const draft={project,path,base,login,title,diff,branch:'planetary/review-'+randomUUID(),body,ticket:randomUUID()}
      pending={draft,content,tree,revision,model,created:clock()}
      return {draft}
    }
    shape(command,'approved,op,project,ticket')
    const item=pending
    requireThat(item&&item.draft.ticket===command.ticket&&item.draft.project===project,
      'This review is unavailable. Prepare a new one.')
    pending=undefined
    if(command.op==='discard')return {discarded:true}
    requireThat(command.op==='publish')
    const {draft,created,content,tree}=item
    const {title,path,base,branch}=draft
    function check(){
      live()
      requireThat(clock()>=created&&clock()-created<600000,'The review expired. Prepare a fresh change.')
    }
    requireThat(revision===item.revision&&model===item.model)
    check()
    requireThat(await repo.login(signal)===draft.login&&await repo.main(signal)===base,
      'The GitHub account or main changed. Review a new change first.')
    check()
    try{
      const changed=await repo.post('git/trees',{base_tree:tree,tree:[{path,mode:'100644',type:'blob',content}]},signal) as {sha:string}
      check()
      const commit=await repo.post('git/commits',{message:title,tree:sha(changed.sha),parents:[base]},signal) as {sha:string}
      check()
      const ref=await repo.post('git/refs',{ref:'refs/heads/'+branch,sha:sha(commit.sha)},signal) as {object:{sha:string}}
      requireThat(ref.object.sha===commit.sha)
      check()
      const pr=await repo.post('pulls',{base:'main',head:branch,title,body},signal) as {number:number,head:{sha:string}}
      requireThat(pr.head.sha===commit.sha&&Number.isSafeInteger(pr.number)&&pr.number>0)
      return {number:pr.number}
    }catch{throw new Blocked('Publication was not confirmed. Check GitHub for '+branch+' before trying again.')}
  }
}
