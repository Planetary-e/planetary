import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import type { Round } from '../src/workshop-learning.ts'
import { launch } from './shared-goal.ts'

// Only this launcher creates and removes both temporary rounds. Each node keeps
// its enrollment. No profile, transport key, address, mail or task is migrated.
export async function rehearse(base:number,run:(round:Round,root:string,
  session:Awaited<ReturnType<typeof launch>>)=>Promise<boolean>,proposals=false,alpha=false) {
  const parent=mkdtempSync(join(tmpdir(),'planetary-lessons-'))
  try{
    const first=join(parent,'workshop')
    for(const round of ['workshop','pickup'] as const){
      const root=join(parent,round)
      mkdirSync(root,{mode:0o700})
      if(round==='pickup'){
        const carry=['identity','memory-key.json','checks.sqlite',...(alpha?['assistant.sqlite']:[])]
        for(const [home,files] of [
          ['organizer/node-a',alpha?[...carry,'roles.sqlite']:proposals?carry:['identity','memory-key.json','workshop.sqlite','roles.sqlite']],
          ['contributor/node-b',proposals?carry:['identity']]
        ] as const){
          mkdirSync(join(root,home),{recursive:true,mode:0o700})
          for(const file of files){
            const old=join(first,home,file)
            if(['memory-key.json','checks.sqlite','assistant.sqlite'].includes(file)&&!existsSync(old))continue
            renameSync(old,join(root,home,file))
          }
        }
        rmSync(first,{recursive:true})
      }
      const session=await launch(root,base,Date.now()+1200000,false,proposals?undefined:round,proposals,proposals&&round==='pickup',alpha)
      try{if(!await run(round,root,session))return}
      finally{await session.close()}
    }
  }finally{rmSync(parent,{recursive:true,force:true})}
}

// A facilitator records each independent answer before provisioning the
// fictional mailbox. Reusing the same people never reuses their answers.
export async function consent(ask:(prompt:string)=>Promise<string>){
  for(const name of ['Alex','Lee','Sam']){
    if(await ask(name+' · Agrees to this fictional goal and test email? Type yes to confirm. ')!=='yes')return false
  }
  return true
}

if(import.meta.main){
  process.umask(0o077)
  const alpha=process.argv.includes('--alpha-two')
  const input=createInterface({input:process.stdin,output:process.stdout})
  const ask=(prompt:string)=>input.question(prompt)
  try{
    if(alpha)console.log('Planetary Alpha 2 · Local and fictional. Ask each person separately. Stop on any refusal.')
    if(!alpha||await consent(ask)){
      await rehearse(Number(process.env.PLANETARY_PORT||4930),async(round,root)=>{
        console.log('Fictional rehearsal only. Keep the supervisor directory private.',root)
        if(alpha)console.log('Open organizer/open.html and contributor/open.html separately. Sam uses test email in venue. Close the tabs before ending this session.')
        const reply=await ask(round==='workshop'
          ?'Close private tabs. Type next only if everyone agrees to a new exercise. Otherwise press Return to end. '
          :'Close private tabs and press Return to end. ')
        return reply==='next'&&round==='workshop'&&(!alpha||await consent(ask))
      },alpha||process.argv.includes('--choices'),alpha)
    }
  }finally{input.close()}
}
