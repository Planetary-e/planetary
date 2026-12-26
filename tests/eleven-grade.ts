// EXP-158 blind offline scoring v1. This module belongs only in the evaluator.
// Never pass these mappings, the snapshots or the independent key to discovery.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {execute,type Definition,type Inputs,type State} from '../src/tools/software.ts'
import {layout,projectRows} from '../src/tools/record-view.ts'

function frozen(path:string,hash:string){
  const bytes=readFileSync(new URL(path,import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
  return JSON.parse(bytes.toString())
}
const snapshots:{fields:string[],rows:Inputs[string][][]}[]=frozen('../scripts/eleven-study-snapshots.json',
  'c51f5a4bd31bea3cef202d7fb3b752a9866629b4ae1bc803900454a5310284d6')
const key:string[][][]=frozen('./eleven-study-key.json','d7fd8613311a895e10eb099e96f10b5e8afadd1dc111e704b08b404f0aac4938')

// In snapshot column order. No prefix, position, fuzzy or answer-dependent matching.
// Only ASCII field names can match. Values flow unchanged, including negative numbers,
// false, unresolved statuses and original spelling. Never coerce, derive or fill values.
const aliases=[
  [
    'client clientid clientref clientreference clientcode clientname id ref reference',
    'topic subject issue enquiry question',
    'next nextstep nextowner nextstepowner nextactionowner whoowes owes responsible turn',
    'days dayssince dayssilent daysquiet dayssincemessage dayssincelastmessage dayssincelastcontact',
    'channel preferredchannel contactchannel preference preferredcontact'
  ],
  [
    'order ordercode orderref orderid orderreference id reference code ref',
    'part partname partcode item',
    'shortfall shortfallpieces shortfallinpieces shortage shortagepieces missingpieces',
    'supplier suppliername vendor',
    'expired quoteexpired isexpired isquoteexpired'
  ],
  [
    'reference ref itemref itemreference id itemid',
    'stream workstream',
    'signed issigned signedstatus haswrittenevidence',
    'daysleft daysremaining daystodeadline daysuntildeadline',
    'team responsibleteam ownerteam'
  ]
].map(columns=>columns.map(s=>s.split(' ')))

type Case={owner:0|1|2,day:23|25}
type Grade={applicable:boolean,exact:boolean,reason:string,fullSchema?:boolean}
const unavailable=(reason:string):Grade=>({applicable:false,exact:false,reason})
const valid=({owner,day}:Case)=>Number.isInteger(owner)&&owner>=0&&owner<=2&&(day===23||day===25)

export function gradeIds(trial:Case&{ids:string[]}):Grade{
  if(!trial||!valid(trial))return unavailable('invalid case')
  const {ids,owner,day}=trial
  if(!Array.isArray(ids)||ids.length>100)return unavailable('invalid list')
  const seen=new Set<string>()
  for(const raw of ids){
    if(typeof raw!=='string'||!raw.trim()||raw.length>500)return unavailable('invalid identifier')
    seen.add(raw.trim())
  }
  if(seen.size!==ids.length)return {applicable:true,exact:false,reason:'duplicate'}
  const expected=key[owner][day===23?0:1]
  const exact=expected.length===seen.size&&expected.every(id=>seen.has(id))
  return {applicable:true,exact,reason:exact?'exact':'different set'}
}

export async function gradeProgram(trial:Case&{program:Definition}):Promise<Grade>{
  if(!trial||!valid(trial))return unavailable('invalid case')
  const {owner,day}=trial
  try{
    // Do not execute arbitrary source supplied as a different kind of tool.
    const program=structuredClone(trial.program)
    if(program?.runtime!=='records-1')return unavailable('unsupported runtime')
    const {rows,fields}=snapshots[owner]
    const columns=new Map<number,string>()
    for(const [name,type] of Object.entries(program.fields)){
      if(!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(name))return unavailable('invalid field')
      const normalized=name.toLowerCase().replaceAll('_','')
      const col=aliases[owner].findIndex(list=>list.includes(normalized))
      if(col<0||columns.has(col)||typeof rows[0][col]!==type)return unavailable('unmapped schema')
      columns.set(col,name)
    }
    const id=columns.get(0)
    if(!id||!layout(program).views[0].show.includes(id))return unavailable('missing primary identifier')
    let state:State={}
    for(const row of rows){
      const input=Object.fromEntries([...columns].map(([i,k])=>[k,row[i]]))
      state=(await execute(program,input,state)).state
    }
    // First view only. A second correct view never rescues an incorrect first one.
    const ids=projectRows(program,state)[0].rows.map(r=>r[id])
    if(!ids.every(v=>typeof v==='string'))return unavailable('invalid projection')
    return {...gradeIds({owner,day,ids}),fullSchema:columns.size===fields.length}
  }catch{
    return unavailable('invalid or failed program')
  }
}
