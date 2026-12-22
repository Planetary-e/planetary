// Run only in the second offline Linux container. Its own socket carries
// recovery RPC over the test supervisor's pipes. No shared mutable volume.
import assert from 'node:assert/strict'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {existsSync,mkdtempSync} from 'node:fs'

assert(process.platform==='linux'&&existsSync('/.dockerenv')&&!existsSync('/dev/tpmrm0'))
const lines=createInterface({input:process.stdin})[Symbol.asyncIterator]()
const packet=(await lines.next()).value
const root=mkdtempSync('/tmp/clean-')
const path=root+'/recovery.sock'
const server=createServer(socket=>{
  let request=''
  socket.setEncoding('utf8')
  socket.on('data',async data=>{
    request+=data
    if(!request.endsWith('\n'))return
    process.stdout.write(request)
    socket.end((await lines.next()).value+'\n')
  })
})
server.listen(path)
await once(server,'listening')
const program=`
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {firstStore} from './src/first-store.ts'
import {display,fresh} from './src/objective/workspace.ts'
const {archive,code,project}=JSON.parse(readFileSync(0,'utf8'))
const book=firstStore('first-owner')
assert.equal(book.workspace(),undefined)
book.saveWorkspace(fresh(Date.now()))
const summary=book.reviewBackup(archive,code)
book.restore(archive,code,summary.review)
book.close()
const live=firstStore('first-owner')
const state=live.workspace()
assert(state.goals[0].id===project&&state.goals[0].extra.includes('Check the roof area.'))
assert.deepEqual(state.resources,{draft:'rules',dependency:'rules',memory:'rules'})
assert.equal(display(state,Date.now()).spent.calls,0)
live.close()
`
const node=spawn(process.execPath,['--input-type=module','-e',program],{
  env:{PATH:'/usr/bin:/bin',PLANETARY_RUNTIME:root+'/workspace',PLANETARY_RECOVERY_STATION:path},
  stdio:['pipe','ignore','inherit']
})
node.stdin.end(packet)
const [status]=await once(node,'exit')
server.close()
process.exit(status??1)
