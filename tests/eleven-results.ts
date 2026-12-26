// EXP-159 offline evaluation. Only read the isolated synthetic research stream.
// Never execute general-purpose code from the stream or print prompts, rows or replies.
import {readFileSync} from 'node:fs'
import {gradeIds,gradeProgram} from './eleven-grade.ts'
import type {Preview} from '../src/tools/software.ts'
import {preview} from '../src/tools/software.ts'
import {modify,propose} from '../src/eight/software.ts'
import {projectRows} from '../src/tools/record-view.ts'
import assert from 'node:assert/strict'
import {hour} from '../src/policy.ts'
type Row={owner:0|1|2,day:18|22|23|25,arm?:'setup'|'B'|'C'|'D',calls:number,input:number,output:number,ms:number,
  ids?:string[],tool?:Preview,failed?:boolean,repeated?:boolean}

const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
const totals=new Map<string,{n:number,calls:number,input:number,output:number,ms:number,applicable:number,exact:number}>()
const seen=new Set<string>()
for(const row of rows){
  const {owner,day,tool,arm='pilot',ids,calls,input,output,ms}=row
  const key=[arm,owner,day].join('/')
  assert(!seen.has(key))
  seen.add(key)
  const t=totals.get(arm)??{n:0,calls:0,input:0,output:0,ms:0,applicable:0,exact:0}
  t.n++;t.calls+=calls;t.input+=input;t.output+=output;t.ms+=ms
  totals.set(arm,t)
  let result=''
  if(arm!=='setup'&&(day===23||day===25)){
    const grade=arm==='B'||arm==='C'?gradeIds({owner,day,ids:ids!}):await gradeProgram({owner,day,program:tool?.program!})
    result=grade.reason
    t.applicable+=Number(grade.applicable)
    t.exact+=Number(grade.exact)
  }
  console.log(key,calls,Math.round(ms),row.failed?'stopped':tool?.program.runtime??'-',row.repeated?'duplicate':'',result)
}
for(const [arm,t] of totals)console.log(arm,JSON.stringify(t))

// Secondary, stricter paired endpoint. Same installation, original column
// names and types, no re-entry. No mapping aliases or repairing a candidate.
const tables=JSON.parse(readFileSync(new URL('../scripts/eleven-study-snapshots.json',import.meta.url),'utf8'))
for(const owner of [0,1,2] as const){
  const candidate=(day:number)=>rows.find(r=>r.arm==='D'&&r.owner===owner&&r.day===day)?.tool
  const first=candidate(23),second=candidate(25)
  if(!first||!second||[first,second].some(v=>v.program.runtime!=='records-1'))continue
  const table=tables[owner],project='paired-'+owner
  const entries=table.rows.map((r:unknown[])=>Object.fromEntries(r.map((v,i)=>[table.fields[i],v])))
  const review=async(v:Preview)=>preview(v.program.code,v.program.name,v.example,undefined,'records-1')
  const start=performance.now()
  let phase='preview'
  try{
    let shelf=propose(undefined,project,'first',0,await review(first),168*hour)
    shelf=(await modify(shelf,project,{kind:'adopt',id:shelf.software!.offer!.id})).next!
    const get=()=>shelf.software!.active!
    const id=get().id
    const check=(day:23|25)=>{
      assert.deepEqual(get().result?.state,{rows:entries})
      const found=projectRows(get().program,get().result!.state)[0].rows.map(r=>r[table.fields[0]])
      return gradeIds({owner,day,ids:found as string[]}).exact
    }
    phase='initial load'
    for(const input of entries)shelf=(await modify(shelf,project,{kind:'run',id,input})).next!
    const original=check(23)
    phase='disabled'
    shelf=(await modify(shelf,project,{kind:'toggle',id})).next!
    await assert.rejects(modify(shelf,project,{kind:'run',id,input:entries[0]}))
    shelf=(await modify(shelf,project,{kind:'toggle',id})).next!
    assert.equal(check(23),original)
    phase='revision'
    shelf=propose(shelf,project,'changed',48*hour,await review(second),200*hour)
    shelf=(await modify(shelf,project,{kind:'adopt',id:shelf.software!.offer!.id})).next!
    const revised=check(25)
    phase='rollback'
    shelf=(await modify(shelf,project,{kind:'undo',id:get().id})).next!
    assert.equal(get().id,id)
    assert.equal(check(23),original)
    console.log('lifecycle',owner,{original,revised,ms:performance.now()-start})
  }catch{console.log('lifecycle failed',owner,phase)}
}
