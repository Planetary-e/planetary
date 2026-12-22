import {DatabaseSync} from 'node:sqlite'
import {join,resolve} from 'node:path'
import {existsSync,lstatSync,realpathSync} from 'node:fs'
import {chatgpt} from './chatgpt.ts'
import {requireThat} from '../policy.ts'

// A single installation, one authorized owner. Keep the original encrypted
// registration and host ID in place. Never open the earlier project database.
// Only the native entry point supplies this path. Nothing comes from WebKit.
export function macPlan(root:string){
  requireThat(realpathSync(root)===resolve(root)&&lstatSync(root).uid===process.getuid?.()&&
    !(lstatSync(root).mode&0o077))
  const lock=join(root,'plan-lock.sqlite')
  if(existsSync(lock))requireThat(lstatSync(lock).isFile()&&lstatSync(lock).nlink===1)
  const db=new DatabaseSync(lock)
  try{
    db.exec('BEGIN EXCLUSIVE')
    const plan=chatgpt(root)
    return {...plan,close(){plan.close();db.close()}}
  }catch(error){db.close();throw error}
}

// An open personal window can own the plan while the rehearsal is open.
// Keep manual work available there and never fall back to another credential.
export function occupiedPlan(){
  async function blocked():Promise<never>{
    throw Error('This Mac connection is already in use. Close the other window with Quit and reopen Planetary.')
  }
  return {status:()=>({state:'unavailable' as const,models:[],displayNames:{}}),
    start:blocked,generate:blocked,discover:blocked,disconnect:blocked,close(){}}
}
