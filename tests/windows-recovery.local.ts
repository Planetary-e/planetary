import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdtempSync,rmSync,realpathSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {prepareDemo,loadIdentity,unpin} from '../src/identity.ts'
import {privateWindowsFiles} from '../src/windows-private.ts'

test('Windows personal recovery requires private ACLs and current unconsumed authority',{skip:process.platform!=='win32'},async t=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'planetary-test-')))
  const books=new Set<ReturnType<typeof firstStore>>()
  t.after(()=>{
    for(const store of books)store.close()
    rmSync(dir,{recursive:true,force:true})
  })
  const shared=join(dir,'shared')
  privateWindowsFiles([shared],true)
  execFileSync(join(process.env.SystemRoot!,'System32','icacls.exe'),[shared,'/grant','*S-1-1-0:(R)'])
  assert.throws(()=>privateWindowsFiles([shared]))
  process.env.PLANETARY_RECOVERY_DIR=join(dir,'recovery')
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(dir,'witness')
  delete process.env.PLANETARY_RECOVERY_STATION
  const now=Date.now()
  function open(name:string){
    process.env.PLANETARY_RUNTIME=join(dir,name)
    const store=firstStore('first-owner',()=>now,true)
    books.add(store)
    if(!store.workspace())store.saveWorkspace(fresh(now,true))
    return store
  }
  function close(store:ReturnType<typeof firstStore>){store.close();books.delete(store)}
  const goal='Review a fictional exhibition'
  const source=open('original')
  source.saveWorkspace(await change(source.workspace()!,{kind:'new',goal,criterion:''},now,
    new AbortController().signal,{reason:async()=>assert.fail('Inference disabled')}))
  const revoked=source.backup()
  source.revokeBackup()
  const {archive,code}=source.backup()
  close(source)
  const target=open('clean')
  assert.throws(()=>target.reviewBackup(revoked.archive,revoked.code))
  const preview=target.reviewBackup(archive,code)
  assert.equal(preview.projects,1)
  target.restore(archive,code,preview.review)
  close(target)
  const restored=open('clean')
  assert(JSON.stringify(restored.workspace()).includes(goal))
  close(restored)
  const later=open('another')
  assert.throws(()=>later.reviewBackup(archive,code))
})

test('Windows synthetic pair can establish and revoke loopback identities',{skip:process.platform!=='win32'},t=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-pair-')))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  process.env.PLANETARY_RUNTIME=root
  prepareDemo()
  const a=loadIdentity('a'),b=loadIdentity('b')
  assert(a&&b&&a.active()&&b.active())
  assert.equal(a.fingerprint,b.localFingerprint)
  assert.equal(a.protection,'software')
  unpin('a')
  assert.equal(a.active(),false)
})
