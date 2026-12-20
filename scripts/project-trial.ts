import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { runtime } from '../src/runtime.ts'
import { requireThat } from '../src/policy.ts'
import { launch } from './shared-goal.ts'
import { consent } from './workshop-learning.ts'

export async function projectTrial(base:number,run:(root:string,session:Awaited<ReturnType<typeof launch>>)=>Promise<void>){
  requireThat(process.platform==='darwin','This rehearsal requires macOS owner isolation.')
  const home=join(runtime(),'alpha-three')
  mkdirSync(home,{recursive:true,mode:0o700})
  requireThat(realpathSync(home)===home)
  const root=mkdtempSync(join(tmpdir(),'planetary-project-'))
  try{
    const network=await launch(root,base,Date.now()+1200000,false,undefined,true,false,true,home)
    try{await run(root,network)}
    finally{await network.close()}
  }finally{rmSync(root,{recursive:true,force:true})}
}

if(import.meta.main){
  process.umask(0o077)
  const input=createInterface({input:process.stdin,output:process.stdout})
  try{
    console.log('Fictional rehearsal only. Alex is the organizer name for Inés. Record a separate decision for each role.')
    if(await consent(prompt=>input.question(prompt)))await projectTrial(Number(process.env.PLANETARY_PORT||4930),async root=>{
      console.log('Keep this test directory private.',root)
      console.log('Open organizer/open.html and contributor/open.html in separate profiles. Sam uses test email in venue.')
      await input.question('Close private tabs and press Return to end. The private portfolio remains. An approved saved choice stays until forgotten or expired. ')
    })
  }finally{input.close()}
}
