import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'
import type {DatabaseSync} from 'node:sqlite'

export function deviceRecord(db:DatabaseSync,key:Buffer,name:string,table:'inference_choices'|'execution_queue'|'network_experience'|'public_brief'|'portable_state',domain:string){
  const purpose=Buffer.from('planetary/'+domain+'/v1/'+name)
  db.exec('CREATE TABLE IF NOT EXISTS '+table+'(id INTEGER PRIMARY KEY CHECK(id=1), body BLOB NOT NULL) STRICT')
  function read(){
    const row=db.prepare('SELECT body FROM '+table+' WHERE id=1').get()
    if(!row)return
    const body=Buffer.from(row.body as Uint8Array)
    const cipher=createDecipheriv('aes-256-gcm',key,body.subarray(0,12))
    cipher.setAAD(purpose)
    cipher.setAuthTag(body.subarray(-16))
    return JSON.parse(Buffer.concat([cipher.update(body.subarray(12,-16)),cipher.final()]).toString())
  }
  function save(value:object){
    const nonce=randomBytes(12)
    const cipher=createCipheriv('aes-256-gcm',key,nonce)
    cipher.setAAD(purpose)
    const body=Buffer.concat([nonce,cipher.update(JSON.stringify(value)),cipher.final(),cipher.getAuthTag()])
    db.prepare('INSERT OR REPLACE INTO '+table+' VALUES(1,?)').run(body)
  }
  return {read,save}
}
