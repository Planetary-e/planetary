// EXP-150. No models or participant data. The reader never gets the key.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {literal,readSentence,frames,learnWording,readWording,type Sample,type Reading} from '../src/eight/language.ts'

export function frozen(name:string,hash:string){
  const file=readFileSync(new URL('../tests/fixtures/alpha10-'+name+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(file).digest('hex'),hash)
  return JSON.parse(file.toString())
}
export function bank(routines:boolean|'replication'){
  if(routines==='replication'){
    const sets:string[][]=frozen('transfer-language','c1123021d1be7b96923f53de32d59209ee0a40bb4a61a36d171e48926eadbfc8')
    const keys:Reading[][]=frozen('transfer-language-key','175c68d9d47dc5e9ca2bf96e791984ee2b633ae30e446e1189fd13ffcfea31ab')
    assert(sets.length===2&&keys.length===sets.length)
    return {sets,keys}
  }
  const sets:string[][]=routines?frozen('routines','69bb32be3991deb0d55922ecc79f69d22cfc25847279f4858a3883327d491aa6'):frozen('language','d96638bfbf652bf2a2188255dd641ffd59398d1ef116e669e0d3a79fc20bf62c')
  const keys:Reading[][]=routines?frozen('routines-key','b129a018a499d2458cb13afa4ed7a7ce6a3c8b1a2bdcf40510119d9d95aec992'):frozen('language-key','3ce77c37538df11133494bdfef00870a0acb9e99873637b9a51bfb1b7e4d62dc')
  assert(sets.length===2&&keys.length===sets.length)
  return {sets,keys}
}
const normalize=(text:string)=>text.trim().toLowerCase().replace(/[.!?]$/,'')
const noun=(text:string)=>normalize(text).replace(/^(?:the|an?) /,'')
export function exact(a:Reading,b:Reading){
  if(!a||!b||a==='review'||b==='review')return a===b
  return normalize(a.person)===normalize(b.person)&&noun(a.item)===noun(b.item)&&a.signal===b.signal&&a.direction===b.direction
}
if(import.meta.main){
  const second=process.argv.includes('--replication')
  const {sets,keys}=bank(second?'replication':process.argv.includes('--routines'))
  const readWith=second?readWording:readSentence
  const learn=second?learnWording:frames
  const counts=()=>({exact:0,clearCorrect:0,falseProposal:0,wrongFields:0,missed:0,review:0,attention:0,ms:0})
  const table=()=>({original:counts(),lookup:counts(),reader:counts(),learned:counts()})
  const practice=table(),transfer=table()
  const totals={clear:0,ambiguous:0,negative:0,taught:0,proposed:0,used:0,rollbackChecks:0,buildMs:0,modelCalls:0,tokens:0}
  for(const [owner,set] of sets.entries()){
    assert(set.length===11&&keys[owner].length===11)
    const memory=new Map<string,Reading>(),examples:Sample[]=[]
    let methods=frames(examples)
    for(const [index,sentence] of set.entries()){
      const last=index===10,stats=last?transfer:practice
      const outputs=new Map<ReturnType<typeof counts>,Reading>()
      const measure=(s:ReturnType<typeof counts>,f:()=>Reading)=>{
        const start=performance.now()
        outputs.set(s,f())
        s.ms+=performance.now()-start
      }
      measure(stats.original,()=>literal(sentence)??null)
      measure(stats.lookup,()=>memory.get(sentence)??null)
      measure(stats.reader,()=>readSentence(sentence).result)
      measure(stats.learned,()=>{
        const read=readWith(sentence,methods)
        if(read.used)totals.used++
        return read.result
      })
      if(methods.length){
        const backup=structuredClone(examples)
        assert.deepEqual(readWith(sentence,[]).result,outputs.get(stats.reader))
        assert.deepEqual(readWith(sentence,structuredClone(methods)).result,outputs.get(stats.learned))
        assert.deepEqual(examples,backup)
        totals.rollbackChecks++
      }
      const key=keys[owner][index]
      if(!key)totals.negative++
      else if(key==='review')totals.ambiguous++
      else totals.clear++
      for(const [s,out] of outputs){
        const ok=exact(key,out)
        if(ok)s.exact++
        if(out==='review')s.review++
        if(!ok||out==='review')s.attention++
        if(key&&key!=='review'){
          if(ok)s.clearCorrect++
          else if(out&&out!=='review')s.wrongFields++
          else s.missed++
        }else if(out&&out!=='review')s.falseProposal++
      }
      if(!last&&key&&key!=='review'){
        totals.taught++
        memory.set(sentence,key)
        if(['promise','request','update'].includes(key.signal))examples.push({...key,sentence})
        const start=performance.now()
        const next=learn(examples)
        totals.buildMs+=performance.now()-start
        totals.proposed+=next.filter(f=>!methods.some(g=>JSON.stringify(g)===JSON.stringify(f))).length
        methods=next
      }
    }
  }
  console.table(practice)
  console.table(transfer)
  console.log(totals)
}
