// Time the real read-only lookup and local renderer. Never send audio to the speaker.
import {spawn} from 'node:child_process'
import {readFileSync, writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {PreviewGate, excerpt} from './preview.ts'

const scope={project:'pilot',revision:1}
const notes=[
  ['The release review is on Thursday.', 'La revisión de la versión es el jueves.'],
  ['The deadline is next Friday.', 'El plazo termina el viernes.'],
  ['The meeting is in Lisbon.', 'La reunión será en Lisboa.'],
  ['Two designers are testing the update.', 'Dos diseñadores prueban la actualización.'],
  ['The public documents need a second review.', 'Los documentos públicos necesitan otra revisión.'],
  ['The budget covers five hours.', 'El presupuesto cubre cinco horas.'],
  ['The Planetary roadmap is public.', 'La hoja de ruta de Planetary es pública.'],
  ['The Resonance library has two maintainers.', 'La biblioteca de Resonance tiene dos responsables.']
]
function pool(locale) {
  return notes.map((row,id)=>({id:String(id),state:'confirmed',source:'pilot',project:'pilot',
    text:row[Number(locale==='es')],until:Number.MAX_SAFE_INTEGER}))
}
const worker=spawn('./buffer',[],{stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:worker.stdout})[Symbol.asyncIterator]()
let queue=Promise.resolve()
function render(text,locale,signal) {
  const request=queue.then(async()=>{
    signal.throwIfAborted()
    worker.stdin.write(JSON.stringify({text,locale})+'\n')
    const {value,done}=await lines.next()
    if(done)throw Error('Local speech unavailable')
    signal.throwIfAborted()
    const [rate,data]=value.split(' ')
    const pcm=Buffer.from(data,'base64')
    assert(pcm.length>0 && Number(rate)>0)
    return {rate:Number(rate),pcm}
  })
  queue=request.catch(()=>{})
  return request
}
const gate = new PreviewGate(s=>s.project===scope.project && s.revision===scope.revision,render)
const speak=(buffer)=>{assert(buffer.pcm.length>0);return ()=>{}}
const records=path=>readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s))

try {
  const en=pool('en')
  const stale=gate.prepare(scope,en,'When is the deadline?', 'en')
  await new Promise(resolve=>setTimeout(resolve,2))
  gate.cancel()
  const fresh=gate.prepare(scope,en,'Who is testing the update?', 'en')
  assert.equal(await stale(speak),false)
  assert.equal(await fresh(speak),true)
  gate.cancel()
  console.log('Revoked a pending render, played only the replacement into memory')
  // Real elapsed timers, native synthesis, scripted resumption, no output device.
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  for(const locale of ['en','es']){
    const data=pool(locale)
    const paused=gate.nearDeadline(scope,data,locale==='en'?'deadline':'plazo',locale,450)
    await sleep(200)
    gate.cancel()
    const latest=gate.nearDeadline(scope,data,locale==='en'?'meeting':'reunión',locale,450)
    await sleep(450)
    assert.equal(await paused(assert.fail),false)
    assert.equal(await latest(speak),true)
    assert.equal(await latest(assert.fail),false)
    gate.cancel()
  }
  console.log('Both timed interruptions released only the final draft')
  const prompts=readFileSync(new URL('prompts.tsv',import.meta.url),'utf8')
    .trim().split('\n').slice(8).map(line=>line.split('\t')[1])
  for(const directory of (process.argv.includes('--smoke')?[]:['.','continuous'])){
    const audio=JSON.parse(readFileSync(directory+'/turn-audio.json','utf8'))
    const text=records(directory+'/turn-text.jsonl')
    const metrics=[]
    for(const [index,turn] of audio.entries()){
      const locale=directory==='.'?(index%4<2?'en':'es'):prompts[Math.floor(index/2)]
      const data=pool(locale)
      for(const event of turn.events){
        const {user}=text[metrics.length]
        const start=performance.now()
        const commit=gate.prepare(scope,data,user,locale)
        const lookup_ms=performance.now()-start
        if(!commit){
          metrics.push({empty:true})
          continue
        }
        let duration
        assert.equal(await commit(buf=>{duration=buf.pcm.length*250/buf.rate; return speak(buf)}),true)
        const prepare_ms=performance.now()-start
        gate.cancel()
        metrics.push({lookup_ms,prepare_ms,duration,match:excerpt(data,scope.project,user,locale,Date.now()).match})
      }
    }
    assert.equal(metrics.length,text.length)
    console.log(directory,metrics.length,'prefixes',metrics.filter(m=>m.empty).length,'empty')
    writeFileSync(directory+'/render.json',JSON.stringify(metrics))
  }
}finally{
  gate.cancel()
  worker.stdin.end()
}
