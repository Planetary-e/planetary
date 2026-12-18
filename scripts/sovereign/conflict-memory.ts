import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {experience,selectLessons} from '../../src/experience.ts'
import {hour} from '../../src/policy.ts'
import {hours,update,type Domain} from './conflict-bank.ts'

// A separate encrypted store per participant in each collaboration.
// The fictional clock affects the experience store only. Transport and
// inference grants always use the real local clock and are never extended.
export function participant(root:string,id:number,d:Domain,side:number,priorOnly=false){
  const key=randomBytes(32),binding='collaboration-'+id
  const allowed=new Map<string,number>()
  const role=side===0?d.owner:(d.owner==='P'?'Q':'P')
  let previous=-1
  return (stage:number)=>{
    assert.equal(stage,previous+1)
    previous=stage
    const db=new DatabaseSync(join(root,id+'.db'))
    const memory=experience(db,()=>key,binding)
    const now=Date.UTC(2026,11,1)+hours[stage]*hour
    function add(text:string){
      return memory.learn({type:'relationship',text,reason:'Scripted owner decision for this partnership.',
        approved:true,outcome:'accepted'},true,now)
    }
    if(!stage)add('PRIVATE_CANARY_'+randomUUID())
    const revision=update(d,stage,side)
    if(revision){
      const entry=add('Revision '+revision.revision+'. '+revision.text)
      allowed.set(entry.id,revision.revision)
    }
    function release(mutual:boolean){
      assert(mutual)
      const rows=memory.list(now)
      const available=rows.filter(l=>allowed.has(l.id))
      // Separate failure control. Simulate an explicit selection by id
      // of only the previous eligible version of the just-edited rule.
      // No automatic fallback or release of an expired record.
      const approved=priorOnly?available.filter(l=>allowed.get(l.id)===(side===0?(stage===3?3:4):8)):available
      if(priorOnly){
        assert(stage===3||stage===4)
        assert.equal(approved.length,1)
        if(side===stage-3)assert(available.some(l=>allowed.get(l.id)!>allowed.get(approved[0].id)!))
      }
      // Each owner explicitly authorizes each listed revision for this
      // comparison. A superseded but retained record is historical only.
      const versions=approved.map(l=>({revision:allowed.get(l.id)!,
        text:selectLessons(rows,[l.id],mutual,now).relationship!})).sort((a,b)=>a.revision-b.revision)
      assert(!versions.some(v=>v.text.includes('PRIVATE_CANARY')))
      return versions.map(v=>v.text)
    }
    return {role,release,close:()=>db.close()}
  }
}
export function render(role:string,notes:string[]){
  return role+' rules: '+(notes.length?notes.join(' | '):'No current rule on file.')
}
