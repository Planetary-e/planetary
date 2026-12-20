import { mkdtempSync,realpathSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { consultation,type Connect } from '../src/objective/consultation.ts'
import { requireThat } from '../src/policy.ts'
import type { Services } from '../src/objective/workspace.ts'
import { firstOwner } from './first-owner.ts'
import { contributorPortal } from './contribution.ts'

export function localChannel(checkout:string,dependencies:string):Connect{
  const paths=[realpathSync(checkout),realpathSync(dependencies)]
  return async (run,signal)=>{
    const adapter='../src/objective/resonance-pair.mjs'
    const {withPair}=await import(adapter)
    return withPair(...paths,run,signal)
  }
}

// Only run in a dedicated process. This synthetic rehearsal never opens an
// existing owner's runtime, even when PLANETARY_RUNTIME is set.
export async function rehearsal(connect:Connect,services:Services={}){
  const previous=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-review-'))
  process.env.PLANETARY_RUNTIME=root
  const session=consultation(connect)
  let a:Awaited<ReturnType<typeof firstOwner>>|undefined
  let b:Awaited<ReturnType<typeof contributorPortal>>|undefined
  let closing=false
  async function close(){
    if(closing)return
    closing=true
    try{await Promise.all([session.close(),a?.close(),b?.close()])}
    finally{
      if(previous===undefined)delete process.env.PLANETARY_RUNTIME
      else process.env.PLANETARY_RUNTIME=previous
      rmSync(root,{recursive:true,force:true})
    }
  }
  try{
    a=await firstOwner(undefined,true,services,session)
    b=await contributorPortal(session)
    return {owner:a,peer:b,close}
  }catch(e){await close();throw e}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  process.umask(0o077)
  const [mode,checkout,deps]=process.argv.slice(2)
  requireThat(mode==='--synthetic-only'&&checkout&&deps,'Provide the local Resonance checkout and verified dependencies.')
  const app=await rehearsal(localChannel(checkout,deps))
  console.log('Private synthetic rehearsal · two browser profiles · ten minutes')
  console.log('Owner · '+app.owner.launcher)
  console.log('Contributor · '+app.peer.launcher)
  process.once('SIGINT',()=>void app.close())
  process.once('SIGTERM',()=>void app.close())
}
