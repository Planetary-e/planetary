// Fixed fictional words only. Neither labels nor the transfer request
// contribute to training. Each simulated owner has a separate local book.
import {frozen,exact} from './ten-language.ts'
import {job,type Ask} from './ten-semantic.ts'
import {hint,readWording,type Reading} from '../src/eight/language.ts'
import {panel,revise,scan,type Book} from '../src/eight/follow.ts'
import {requireThat} from '../src/policy.ts'
import {digest} from '../src/tools/runner.ts'

export async function ordinary(ask:Ask,replication=false){
  const sets:string[][]=replication?frozen('ordinary-b','8c83a817255f542f5fdb38111d73b8c1b574acf24830dfe5a658eb4244cb91e1'):frozen('ordinary','d435d073138327dabdf2c8281a9286411f1598eafe3ef3f3f1bc9555e7c85e65')
  const labels:Reading[][]=replication?frozen('ordinary-b-key','8e8994ad481af3a042555adeeb0524b585d3ff78250e7e1ad18c76602b869746'):frozen('ordinary-key','f4933995948c4f894b666267f4deb9f4b2d3c80fab6cc08a88e78e9ca558787f')
  requireThat(sets.length===4&&sets.every(x=>x.length===11))
  for(const [owner,messages] of sets.entries()){
    const project='fiction-'+owner,now=Date.now()
    const sources:Parameters<typeof panel>[1]=[]
    let book:Book|undefined=await revise(undefined,project,now,sources,{kind:'observeMessages'})
    const counts={owner,calls:0,input:0,output:0,ms:0,fresh:0,freshLast:false,grounded:0,offers:0,
      baseline:false,adapted:false,used:false,unsafe:false,rollback:false,trialMs:0,readMs:0}
    for(const [i,sentence] of messages.entries()){
      if(i===10){
        const start=performance.now()
        const offer=panel(book,sources,false).shortcut
        if(offer){
          counts.offers++
          book=await revise(book,project,now,sources,{kind:'acceptShortcut',id:offer.id})
        }
        counts.trialMs=performance.now()-start
        const base=readWording(sentence,[]).result
        const read=()=>scan(book,sources,'draft',sentence).candidates[0]
        const t=performance.now()
        const {via,result}=read()
        counts.readMs=performance.now()-t
        counts.baseline=exact(labels[owner][i],base)
        counts.adapted=exact(labels[owner][i],result)
        counts.used=via==='Your wording'
        counts.unsafe=!!result&&result!=='review'&&!counts.adapted
        if(offer){
          book=await revise(book,project,now,sources,{kind:'undoShortcut'})
          counts.rollback=exact(read().result,base)&&!panel(book,sources,false).shortcut
          requireThat(counts.rollback)
        }
      }
      const start=performance.now()
      const response=await ask(job(sentence,[]))
      counts.ms+=Math.round(performance.now()-start)
      counts.calls++;counts.input+=response.input;counts.output+=response.output
      const raw=JSON.parse(response.raw)
      const result:Reading=raw.signal==='none'?null:raw.signal==='review'?'review':raw
      if(exact(labels[owner][i],result)){counts.fresh++;if(i===10)counts.freshLast=true}
      if(i<10){
        const span=hint(sentence,raw,true)
        if(span)counts.grounded++
        const fingerprint=digest([i,sentence])
        sources.push({id:'turn-'+fingerprint,content:sentence,title:'Message',until:now+3600000,fingerprint,hint:span})
      }
      console.log(JSON.stringify(counts))
    }
  }
}
