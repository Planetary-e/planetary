import {frozen,exact} from './ten-language.ts'
import {job,type Ask} from './ten-semantic.ts'
import {readWording,learnWording,hint,type Reading,type Sample,type Frame} from '../src/eight/language.ts'
import {designed} from '../src/eight/designed-reader.ts'
import {routeReader,executeReader,agrees,induce,qualify,type Decision} from '../src/eight/quality.ts'
import {digest} from '../src/tools/runner.ts'
import {requireThat} from '../src/policy.ts'

const inputs='1a1e0f9d8b2ebc545c0339d1e57657ea3e559621551e9f6666c97b0b0110c400'
const answers='ec58c578f4e1f20c6eb9bc5d437ff968f290c3e5dc3a8d18747f6101dd383ef5'
const stats=()=>({direct:0,legacy:0,local:0,hybrid:0,rollback:0,avoided:0,input:0,output:0,ms:0,localMs:0,decisions:[] as Decision[]})

export async function parity(ask:Ask){
  const series:string[][]=frozen('parity',inputs)
  const keys:Reading[][]=frozen('parity-key',answers)
  requireThat(series.length===4&&keys.length===4)
  for(const [owner,set] of series.entries()){
    requireThat(set.length===10&&keys[owner].length===10)
    const training:Sample[]=[]
    const qualification=stats(),transfer=stats()
    const usage={calls:0,input:0,output:0,ms:0}
    let frame:Frame|undefined,legacy:Frame[]=[],eligible=false
    for(const [i,sentence] of set.entries()){
      // Freeze before even requesting the next answer. Only the two
      // earlier observations can determine a candidate's wording.
      if(i===3&&training.length===3){
        const [a,b,c]=training
        const distinct=(field:'person'|'item')=>new Set(training.map(x=>x[field].toLowerCase())).size===3
        if(distinct('person')&&distinct('item')){
          const options=induce(designed,[a,b]).filter(f=>agrees(c,executeReader(designed,f,c.sentence)))
          if(options.length===1)frame=options[0]
          legacy=learnWording([a,b]).filter(f=>{
            const x=readWording(c.sentence,[f])
            return x.used&&!!x.result&&x.result!=='review'&&agrees(c,x.result)
          })
        }
      }
      if(i===7)eligible=qualify(qualification.decisions,4)
      const start=performance.now()
      const local=routeReader(designed,frame,sentence,true)
      const duration=performance.now()-start
      const old=readWording(sentence,legacy).result
      const before=performance.now()
      const {raw,input,output}=await ask(job(sentence,[]))
      const ms=Math.round(performance.now()-before)
      usage.calls++;usage.input+=input;usage.output+=output;usage.ms+=ms
      const response=JSON.parse(raw)
      requireThat(response&&['promise','request','update','paused','delivered','none','review'].includes(response.signal)&&
        typeof response.person==='string'&&typeof response.item==='string'&&['me','them','unknown'].includes(response.direction))
      const direct:Reading=response.signal==='none'?null:response.signal==='review'?'review':response
      if(i<3){
        if(direct&&direct!=='review'&&hint(sentence,direct,true))training.push({...direct,sentence})
        continue
      }
      const key=keys[owner][i],s=i<7?qualification:transfer
      const correct=exact(direct,key)
      const decision:Decision=!local?'defer':exact(local,key)?correct?'replace':'gain':correct?'loss':'unsafe'
      s.decisions.push(decision)
      s.direct+=Number(correct)
      s.local+=Number(!!local&&exact(local,key))
      s.legacy+=Number(exact(old,key))
      s.localMs+=duration
      const use=!!local&&(i<7||eligible)
      s.hybrid+=Number(exact(use?local!:direct,key))
      const reversed=routeReader(designed,frame,sentence,false)
      requireThat(reversed===undefined)
      s.rollback+=Number(exact(reversed??direct,key))
      if(use){
        s.avoided++
        s.input+=input;s.output+=output;s.ms+=ms
      }
    }
    const accepted=eligible&&qualify(transfer.decisions,3)
    console.log(JSON.stringify({owner,scope:frame?digest(['reader-1',designed,frame]):null,usage,qualification,transfer,eligible,accepted}))
  }
}
