import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import type { Round } from '../src/workshop-learning.ts'
import { launch } from './shared-goal.ts'

// Only this launcher creates and removes both temporary rounds. Each node keeps
// its enrollment. No profile, transport key, address, mail or task is migrated.
export async function rehearse(base:number,run:(round:Round,root:string,
  session:Awaited<ReturnType<typeof launch>>)=>Promise<boolean>,proposals=false) {
  const parent=mkdtempSync(join(tmpdir(),'planetary-lessons-'))
  try{
    const first=join(parent,'workshop')
    for(const round of ['workshop','pickup'] as const){
      const root=join(parent,round)
      mkdirSync(root,{mode:0o700})
      if(round==='pickup'){
        const carry=['identity','memory-key.json','checks.sqlite']
        for(const [home,files] of [
          ['organizer/node-a',proposals?carry:['identity','memory-key.json','workshop.sqlite','roles.sqlite']],
          ['contributor/node-b',proposals?carry:['identity']]
        ] as const){
          mkdirSync(join(root,home),{recursive:true,mode:0o700})
          for(const file of files){
            const old=join(first,home,file)
            if((file==='memory-key.json'||file==='checks.sqlite')&&!existsSync(old))continue
            renameSync(old,join(root,home,file))
          }
        }
        rmSync(first,{recursive:true})
      }
      const session=await launch(root,base,Date.now()+1200000,false,proposals?undefined:round,proposals,proposals&&round==='pickup')
      try{if(!await run(round,root,session))return}
      finally{await session.close()}
    }
  }finally{rmSync(parent,{recursive:true,force:true})}
}

if(import.meta.main){
  process.umask(0o077)
  const input=createInterface({input:process.stdin,output:process.stdout})
  try{
    await rehearse(Number(process.env.PLANETARY_PORT||4930),async(round,root)=>{
      console.log('Fictional rehearsal only. Keep the supervisor directory private.',root)
      const reply=await input.question(round==='workshop'
        ?'Close private tabs. Type next only if everyone agrees to a new exercise. Otherwise press Return to end. '
        :'Close private tabs and press Return to end. ')
      return reply==='next'
    },process.argv.includes('--choices'))
  }finally{input.close()}
}
