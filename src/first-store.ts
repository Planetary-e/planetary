import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto'
import { closeSync, existsSync, openSync } from 'node:fs'
import { dirname,join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { portfolio, type Portfolio } from './first-owner.ts'
import { memoryKey } from './memory-key.ts'
import { databasePath } from './storage.ts'
import { requireThat } from './policy.ts'

// Separate from Alpha 1 and 2. Acquire the single-owner lock before reading
// the key. Losing either half must never silently replace an existing vault.
export function firstStore(name:string) {
  const file=databasePath('a',name,'first-owner.sqlite')
  const fresh=!existsSync(file)
  requireThat(!fresh||!existsSync(join(dirname(file),'memory-key.json')),'Project database missing. Restore your original workspace.')
  if(fresh)closeSync(openSync(file,'wx',0o600))
  const db=new DatabaseSync(file)
  try {
    db.exec('PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE; CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY CHECK(id=1), body BLOB NOT NULL) STRICT; COMMIT')
    const row=db.prepare('SELECT body FROM projects WHERE id=1').get()
    requireThat(row||fresh,'Project data missing. Restore your original workspace.')
    const key=memoryKey('a',name,'software',!!row)
    const aad=Buffer.from('planetary/first-owner/v1/'+name)
    function save(p:Portfolio) {
      const nonce=randomBytes(12)
      const cipher=createCipheriv('aes-256-gcm',key,nonce)
      cipher.setAAD(aad)
      const body=Buffer.concat([nonce,cipher.update(JSON.stringify(p)),cipher.final(),cipher.getAuthTag()])
      db.prepare('INSERT OR REPLACE INTO projects VALUES(1,?)').run(body)
    }
    function load() {
      if(!row){
        const initial=portfolio(Date.now())
        save(initial)
        return initial
      }
      const buf=Buffer.from(row.body as Uint8Array)
      const decipher=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
      decipher.setAAD(aad)
      decipher.setAuthTag(buf.subarray(-16))
      return JSON.parse(Buffer.concat([decipher.update(buf.subarray(12,-16)),decipher.final()]).toString()) as Portfolio
    }
    return {initial:load(),save,close(){key.fill(0);db.close()}}
  } catch(e) { db.close();throw e }
}

// As with enrollment, select the private runtime only during synchronous
// startup. No request or await can observe a different runtime. The store
// retains its own open database and key after the original path is restored.
export function openProjectBook(root:string){
  const original=process.env.PLANETARY_RUNTIME
  try{
    process.env.PLANETARY_RUNTIME=root
    return firstStore('first-owner')
  }finally{
    if(original===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=original
  }
}
