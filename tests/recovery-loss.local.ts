import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {connect} from 'node:net'
import {cpSync,existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {firstStore} from '../src/first-store.ts'
import {change,display,fresh} from '../src/objective/workspace.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'

// The isolated bridge replays the *station disk*, preserving the separate
// TPM NV storage. Production has no replay or simulator entry point.
const socket=process.env.PLANETARY_TEST_STATION
async function disk(command:'restart'|'substitute'|'snapshot'|'rollback'|'resume'|'lose-update'|'lose-consume'|'drop-update'|'online'|'lose-revoke'){
  assert(socket)
  const client=connect(socket)
  client.write(command+'\n')
  let result=''
  for await(const part of client)result+=part
  assert.equal(result,'{}\n')
}

test('Hardware recovery · Mac writer, TPM rollback and loss of all original node files',{timeout:120000},async t=>{
  assert(socket&&socket.startsWith('/private/tmp/planetary-test-')&&process.platform==='darwin')
  const root=mkdtempSync(join(tmpdir(),'node-'))
  process.env.PLANETARY_RECOVERY_DIR=join(root,'local')
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witness')
  process.env.PLANETARY_RECOVERY_STATION=socket
  const books=new Set<ReturnType<typeof firstStore>>()
  t.after(()=>{
    for(const b of books)b.close()
    rmSync(root,{recursive:true,force:true})
  })
  const now=Date.now()
  function open(id:string){
    process.env.PLANETARY_RUNTIME=join(root,id)
    const b=firstStore('first-owner',()=>now)
    books.add(b)
    if(!b.workspace())b.saveWorkspace(fresh(now))
    return b
  }
  function close(b:ReturnType<typeof open>){b.close();books.delete(b)}
  let source=open('original')
  const edit=async(cmd:ObjectiveAction)=>source.saveWorkspace(await change(source.workspace()!,cmd,now,
    new AbortController().signal,{reason:async()=>assert.fail('Inference disabled')}))
  const goal='Review fictional solar survey'
  await edit({kind:'new',goal,criterion:'Verify the site plan'})
  await edit({kind:'addNote',text:'Exclude this observation.'})
  const excluded=source.workspace()!.notes[0].id
  const revoked=source.backup()
  assert(revoked.archive.startsWith('planetary-owner-3.'))
  assert(source.recoveryState().hardware)
  close(source)
  cpSync(join(root,'original'),join(root,'replay'),{recursive:true})
  await disk('snapshot')
  source=open('original')
  await disk('lose-revoke')
  assert.throws(()=>source.revokeBackup(),/interrupted/)
  close(source)
  assert.throws(()=>open('original'))
  await disk('online')
  source=open('original')
  assert(!source.recoveryState().issued)
  close(source)
  const target=open('clean')
  assert.throws(()=>target.restore(revoked.archive,revoked.code))
  await disk('restart')
  await disk('rollback')
  assert.throws(()=>open('replay'))
  assert.throws(()=>target.restore(revoked.archive,revoked.code))
  await disk('substitute')
  assert.throws(()=>open('replay'))
  assert.throws(()=>target.restore(revoked.archive,revoked.code))
  assert(target.recoveryState().canRestore)
  await disk('resume')
  assert.throws(()=>open('replay'))
  rmSync(join(root,'replay'),{recursive:true})
  source=open('original')
  const {archive,code}=source.backup([excluded],true)
  close(source)
  delete process.env.PLANETARY_RECOVERY_STATION
  assert.throws(()=>open('original'))
  const plain=open('software')
  assert.throws(()=>plain.restore(archive,code))
  close(plain)
  process.env.PLANETARY_RECOVERY_STATION=socket
  const preview=target.reviewBackup(archive,code)
  source=open('original')
  const text='Check the roof area.'
  await disk('drop-update')
  await assert.rejects(edit({kind:'addTask',text:'Never committed.'}),/interrupted/)
  close(source)
  await disk('online')
  source=open('original')
  assert.deepEqual(source.workspace()!.goals[0].extra,[])
  await disk('lose-update')
  await assert.rejects(edit({kind:'addTask',text}),/interrupted/)
  close(source)
  await disk('online')
  source=open('original')
  assert.deepEqual(source.workspace()!.goals[0].extra,[text])
  close(source)
  assert.throws(()=>target.restore(archive,code,preview.review))
  assert.throws(()=>target.restore(archive,'x'.repeat(32)))
  assert.throws(()=>target.restore(archive+'x',code))
  assert(!existsSync(join(root,'local'))&&!existsSync(join(root,'witness')))
  // Remove storage, including the sealed writer. No source enrollment,
  // identity, software witness, or prior local record can help the target.
  rmSync(join(root,'original'),{recursive:true})
  close(target)
  const empty=open('replacement')
  const review=empty.reviewBackup(archive,code)
  assert(review.edited&&review.progress)
  await disk('snapshot')
  await disk('lose-consume')
  assert.throws(()=>empty.restore(archive,code,review.review),/interrupted/)
  assert.throws(()=>empty.workspace(),/interrupted/)
  close(empty)
  assert.throws(()=>open('replacement'))
  await disk('online')
  const result=open('replacement')
  const state=result.workspace()!
  assert.equal(state.goals[0].goal,goal)
  assert.deepEqual(state.goals[0].extra,[text])
  assert(!state.notes.some(n=>n.id===excluded))
  assert.deepEqual(state.resources,{draft:'rules',dependency:'rules',memory:'rules'})
  assert.equal(display(state,now).spent.calls,0)
  const replay=open('second')
  assert.throws(()=>replay.restore(archive,code))
  await disk('restart')
  await disk('rollback')
  assert.throws(()=>replay.restore(archive,code))
  await disk('substitute')
  assert.throws(()=>replay.restore(archive,code))
  await disk('resume')
  assert(replay.recoveryState().canRestore)
  // Issue a distinct backup for the Linux process. The test supervisor
  // passes only this synthetic packet, outside the station protocol.
  const outbound=result.backup()
  close(result)
  rmSync(join(root,'replacement'),{recursive:true})
  writeFileSync(join(tmpdir(),'transfer'),JSON.stringify({...outbound,project:state.goals[0].id}),{mode:0o600,flag:'wx'})
})
