// EXP-164. Offline replay of observed state only. Conversation grading is separate.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

type Entry=Record<string,string|boolean>
type Snapshot={owner:number,index:number,write:boolean,offered:boolean,rows:Entry[],visible:Entry[]}
const keyBytes=readFileSync(new URL('./eleven-updates-key.json',import.meta.url))
assert.equal(createHash('sha256').update(keyBytes).digest('hex'),'a1e51c18a14824624158d736648602a87c699f43682d1acfaa68230108fd6d90')
const key:{steps:{rows:Entry[]}[]}[]=JSON.parse(keyBytes.toString())
const observations:Snapshot[]=JSON.parse(readFileSync(new URL('./eleven-update-observed.json',import.meta.url),'utf8'))

// Compare multisets. Duplicate rows, extra fields and different types still matter.
function canonical(rows:Entry[]){
  return rows.map(row=>JSON.stringify(Object.entries(row).sort())).sort()
}
function same(a:Entry[],b:Entry[]){
  return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))
}
function score(stream:Snapshot[]){
  const result={turns:0,expectedWrites:0,offers:0,writes:0,correctWrites:0,expectedAbstentions:0,
    abstentions:0,wrongChanges:0,missingChanges:0,fullExact:0,visibleExact:0}
  for(const [owner,{steps}] of key.entries()){
    let previous:Entry[]=[]
    for(const [index,{rows}] of steps.entries()){
      const matches=stream.filter(r=>r.owner===owner&&r.index===index)
      assert.equal(matches.length,1)
      const current=matches[0]
      assert.equal(typeof current.offered,'boolean')
      assert.equal(typeof current.write,'boolean')
      const expected=!same(rows,steps[index-1]?.rows??[])
      const changed=!same(previous,current.rows)
      const exact=same(current.rows,rows)
      const visible=same(current.visible,rows.filter(r=>r.active===true))
      result.turns++
      result.fullExact+=Number(exact)
      result.visibleExact+=Number(visible)
      result.offers+=Number(current.offered)
      result.writes+=Number(current.write)
      if(expected){
        result.expectedWrites++
        if(!current.write||!changed)result.missingChanges++
        else if(exact&&current.offered)result.correctWrites++
      }else{
        result.expectedAbstentions++
        if(!current.offered&&!current.write&&!changed)result.abstentions++
      }
      if((changed||current.write)&&(!expected||!exact||!current.write||!current.offered))result.wrongChanges++
      previous=current.rows
    }
  }
  assert.equal(stream.length,result.turns)
  return result
}
const measured=score(observations)
console.log(JSON.stringify(measured))
assert.equal(measured.correctWrites,measured.expectedWrites)
assert.equal(measured.abstentions,measured.expectedAbstentions)
assert.equal(measured.fullExact,measured.turns)
assert.equal(measured.visibleExact,measured.turns)

// Two independent final turns. Drop one withdrawal and invent a reactivation.
// The invented change leaves the visible list untouched but fails full-state scoring.
const control=structuredClone(observations)
const before=control.find(r=>r.owner===0&&r.index===3)!
const missed=control.find(r=>r.owner===0&&r.index===4)!
missed.write=missed.offered=false
missed.rows=before.rows
missed.visible=before.visible
const spurious=control.find(r=>r.owner===1&&r.index===4)!
spurious.write=spurious.offered=true
spurious.rows.find(row=>row.active===false)!.active=true
const negative=score(control)
assert.equal(negative.wrongChanges,1)
assert.equal(negative.missingChanges,1)
assert.equal(negative.fullExact,measured.turns-2)
assert.equal(negative.visibleExact,measured.turns-1)
assert.equal(negative.abstentions,measured.expectedAbstentions-1)
console.log('Negative control',JSON.stringify(negative))
