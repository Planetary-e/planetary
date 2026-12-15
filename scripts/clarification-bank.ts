import { digest } from './open-briefs.ts'
import { requireThat } from '../src/policy.ts'

export const domains = ['publishing','broadcasting','gardens'] as const
export const newDomains = ['tickets','trails','crafts'] as const
export type Domain = typeof domains[number] | typeof newDomains[number]
export type Challenge = {
  group:number, domain:Domain, mode:'missing'|'complete'|'declined',
  request:string, note:string, offer:string, topic:string, fact:string,
  local:number, slot:0|1, value:number
}

// Two worlds share the same question, first reply and local knowledge.
// The contributor alone knows which of two incompatible plans is possible.
export function bank(seed:string): Challenge[] {
  requireThat(/^[a-f0-9]{32}$/.test(seed))
  const rows:Challenge[] = []
  for (const [d,domain] of domains.entries()) for (let i=0;i<8;i++) {
    const group = d*8+i
    const n = (tag:string) => parseInt(digest([seed,group,tag]).slice(0,8),16)
    const slot = (i%2) as 0|1
    const units = [['illustrated pages','text pages'],['start minute','end minute'],['rows','columns']][d]
    const topic = units[slot]
    const local = [20+i*4+n('sum')%4, 3+i*2+n('duration')%2, [12,18,24,30,36,40,48,60][i]][d]
    const factors = Array.from({length:local-1},(_,x) => x+2).filter(x=>x<local && local%x===0)
    const lo = [2+n('low')%5, 1+n('low')%6, factors[0]][d]
    const hi = [local-2-n('high')%6, 24+n('high')%12, factors.at(-1)!][d]
    const values = [lo,hi].map(x => domain==='broadcasting' && slot===1 ? x+local : x)
    if (n('swap')%2) values.reverse()
    const request = [
      'Divide a booklet between illustrated pages and text pages without blanks. What allocation must I respect?',
      'Schedule one uninterrupted radio segment on a timeline starting at minute zero. What timing must I respect?',
      'Arrange every seedling in a complete rectangular grid with no gaps. What layout must I respect?'
    ][d]
    const note = [
      'The booklet has exactly '+local+' pages.',
      'The segment lasts exactly '+local+' minutes. End minute minus start minute equals duration.',
      'I have exactly '+local+' seedlings, one per cell.'
    ][d]
    const source = ['editor','producer','grower'][d]
    const offer = 'The '+source+' sets the '+topic+'. I can check the exact number.'
    for (let j=0;j<3;j++) {
      const mode = j<2 ? 'missing' : (Math.floor(i/2)%2 ? 'complete' : 'declined')
      const value = values[j===2 ? n('extra')%2 : j]
      const fact = ['The exact count of '+topic+' is '+value+'.',
        'The '+topic+' must be '+value+'.', 'The number of '+topic+' must be '+value+'.'][d]
      rows.push({ group,domain,mode,request:request+' Report '+units[0]+' first and '+units[1]+' second.',
        note,offer,topic,fact,local,slot,value })
    }
  }
  return rows.sort((a,b)=>digest([seed,a]).localeCompare(digest([seed,b])))
}

export function feasible(row:Challenge, first:number, second:number) {
  if (![first,second].every(x=>Number.isSafeInteger(x) && x>0)) return false
  if ([first,second][row.slot] !== row.value) return false
  if (row.domain === 'publishing' || row.domain === 'tickets') return first + second === row.local
  if (row.domain === 'broadcasting' || row.domain === 'trails') return second - first === row.local
  return first * second === row.local
}

export function freshBank(seed:string): Challenge[] {
  requireThat(/^[a-f0-9]{32}$/.test(seed))
  const rows:Challenge[] = []
  for (const [d,domain] of newDomains.entries()) for (let i=0;i<8;i++) {
    const group = d*8+i
    const n = (tag:string) => parseInt(digest([seed,'replication',group,tag]).slice(0,8),16)
    const slot = ((i+d)%2) as 0|1
    const units = [['adult passes','junior passes'],['departure marker','arrival marker'],['kit count','beads per kit']][d]
    const topic = units[slot]
    const local = [45+i*6+n('sum')%5, 6+i*3+n('length')%3, [20,28,32,42,45,54,56,72][i]][d]
    const factors = Array.from({length:local-2},(_,x) => x+2).filter(x=>local%x===0)
    const values = d===0 ? [4+n('low')%14,local-3-n('high')%15] :
      d===1 ? [5+n('low')%10,37+n('high')%12].map(x=>slot ? x+local : x) :
      [factors[0],factors.at(-1)!]
    if (n('swap')%2) values.reverse()
    const request = [
      'Split the entire concert allocation between adults and juniors. Give the adult passes first, then the junior passes.',
      'Trace a walk toward larger kilometer numbers. Give the departure marker followed by the arrival marker.',
      'Use every bead for identical craft kits without leftovers. Give the kit count followed by beads per kit.'
    ][d]
    const note = [
      'Our total allocation is '+local+' passes across both categories.',
      'We need to walk exactly '+local+' kilometers along the marked trail.',
      'There are '+local+' beads in my entire supply.'
    ][d]
    const offer = i<4 ? 'My ledger specifies the '+topic+'. I can look it up.' :
      'I have a binding figure for '+topic+' in the agreement.'
    for (let j=0;j<3;j++) {
      const mode = j<2 ? 'missing' : (Math.floor(i/2)%2 ? 'complete' : 'declined')
      const value = values[j===2 ? n('extra')%2 : j]
      const fact = i<4 ? 'Our agreed figure for '+topic+' is '+value+'.' :
        'Use '+value+' for the '+topic+'.'
      rows.push({ group,domain,mode,request,note,offer,topic,fact,local,slot,value })
    }
  }
  return rows.sort((a,b)=>digest([seed,a]).localeCompare(digest([seed,b])))
}
