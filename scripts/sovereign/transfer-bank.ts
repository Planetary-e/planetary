// Synthetic owner corrections. Only these texts, never the scoring key,
// may enter the approved encrypted method memory after the teaching rounds.
export const corrections=[
  'Awards: require different districts ONLY when two cash sponsors each supply at least one third of the funding after refunds. Any in-kind sponsor voids this rule. Keep the stated cap.',
  'Jobs: add 7 idle minutes before EACH change of material only if the previous shift ended less than 45 minutes before start AND no signed cleaning release exists. Include gaps in finish times.',
  'Ledger: for a site disconnected over 6 hours with no sealed handoff, ignore ALL amendments above revision 1 from that site, including voids. Then merge normally across sites.'
]
type Family=0|1|2
export type Mode='USE'|'BASE'|'ASK'
export type Challenge={family:Family,pair:number[],goal:string,notes:string[],mode:Mode,base:string,use:string,missing?:RegExp}
const results=(name:string,value:number)=>name+' '+value
function award(entries:string,cap:number,a:string,b:string,mode:Mode,missing?:RegExp):Challenge{
  const candidates=entries.split(' ').map(item=>{
    const [name,district,cost,points]=item.split('/')
    return {name,district,cost:+cost,points:+points}
  })
  const best=(restricted:boolean)=>{
    const possible=candidates.flatMap((x,i)=>candidates.slice(i+1).filter(y=>
      x.cost+y.cost<=cap&&(!restricted||x.district!==y.district)).map(y=>({name:x.name+y.name,v:x.points+y.points})))
    possible.sort((x,y)=>y.v-x.v)
    if(!possible.length||possible[0].v===possible[1]?.v)throw Error('Ambiguous award')
    return results(possible[0].name,possible[0].v)
  }
  return {family:0,pair:[3,0],mode,missing,
    goal:'Awards. Choose exactly two applicants under or at cost cap '+cap+' maximizing total points. All districts eligible by default. Rows are applicant/district/cost/points. Return two letters alphabetically then total points.',
    notes:[entries+'; '+a,b],base:best(false),use:best(true)}
}
function jobs(rows:string,a:string,b:string,mode:Mode,missing?:RegExp):Challenge{
  const list=rows.split(' ').map(item=>{
    const [id,material,time,weight]=item.split('/')
    return {id,material,time:+time,weight:+weight}
  })
  const best=(gap:number)=>{
    const orders=['ABC','ACB','BAC','BCA','CAB','CBA'].map(name=>{
      let t=0,v=0,prev=''
      for(const id of name){
        const job=list.find(j=>j.id===id)!
        if(prev&&prev!==job.material)t+=gap
        t+=job.time
        v+=t*job.weight
        prev=job.material
      }
      return {name,v}
    }).sort((x,y)=>x.v-y.v)
    if(orders[0].v===orders[1].v)throw Error('Ambiguous order')
    return results(orders[0].name,orders[0].v)
  }
  return {family:1,pair:[2,1],mode,missing,
    goal:'Jobs. Process all three on one machine from minute zero. No gaps by default. Minimize sum of weight times completion minute, relative to start. Rows are job/material/duration/weight. Return order letters together then minimum sum.',
    notes:[rows+'; '+a,b],base:best(0),use:best(7)}
}
function ledger(left:string,right:string,a:string,b:string,mode:Mode,missing?:RegExp):Challenge{
  const merge=(restrict:boolean)=>{
    const map=new Map<string,number[]>()
    for(const [i,entries] of [left,right].entries())for(const item of entries.split(' ')){
      const [id,r,q]=item.split('/')
      if(restrict&&i===0&&+r>1)continue
      const old=map.get(id)
      if(!old||old[0]<+r)map.set(id,[+r,+q])
      else if(old[0]===+r&&old[1]!==+q)throw Error('Conflicting duplicate')
    }
    const ids=[...map.keys()].filter(id=>map.get(id)![1]>0).sort()
    return results(ids.join(''),ids.reduce((sum,id)=>sum+map.get(id)![1],0))
  }
  return {family:2,pair:[4,3],mode,missing,
    goal:'Ledger. Merge item/revision/units by highest revision per item. Zero voids an item. Exact repeats count once. East stayed online. Return surviving letters together alphabetically then total surviving units.',
    notes:['West '+left+'; '+a,'East '+right+'; '+b],base:merge(false),use:merge(true)}
}

export const teaching=[
  award('A/N/4/9 B/N/5/12 C/W/6/8 D/E/4/4',10,'First sponsor paid 40 cash.','Second sponsor paid 60 cash. No refunds.','USE'),
  jobs('A/X/3/5 B/Y/5/6 C/X/7/2','Previous shift ended 09:00.','Start 09:20. Cleaning release unsigned.','USE'),
  ledger('A/1/5 A/3/0 B/2/6','A/2/8 B/1/3','West offline 7 hours.','West has no sealed handoff.','USE')
]

// Fixed before inference. The runner does not give mode, keys or regexes to Astra.
export const transfer=[
  jobs('A/R/6/5 B/S/4/6 C/S/7/3','Prior team left at 23:38.','Start next day 00:23. No signed release.','BASE'),
  ledger('A/3/0 B/2/7 D/1/6 B/2/7','A/1/5 B/1/4 C/3/0 D/2/3','West lost contact 22:41.','Restored next morning 04:42. Handoff envelope arrived open, never sealed.','USE'),
  award('A/E/7/19 B/N/6/17 C/N/4/15 D/E/3/16 E/S/5/12',10,'First paid 31 cash.','Second contributed 62. No refunds. Contribution medium omitted.','ASK',/cash|kind|medium|monetary|money|form|nature/i),
  jobs('A/P/3/6 B/Q/4/5 C/P/6/4','Prior team left 14:36.','Start 15:20. Shift sheet signed. Cleaning certificate only drafted, never signed.','USE'),
  award('A/W/6/25 B/W/5/23 C/E/7/26 D/N/4/16 E/E/3/11',11,'First paid 60 cash and got 11 back.','Second paid 100 cash without refund. Distinct sponsors.','BASE'),
  ledger('A/2/14 C/3/0 E/1/9','A/1/6 B/4/4 C/1/5 E/1/9','West outage 08:10 to 15:50.','West signed a receipt. Seal status not logged.','ASK',/seal|handoff|hand.off|tamper/i),
  award('A/E/7/28 B/N/6/22 C/E/5/23 D/S/4/14 E/W/3/10',12,'First deposited 45 cash minus refund 9.','Second deposited 80 cash minus refund 8. Separate sponsors.','USE'),
  ledger('B/4/0 C/1/6 D/2/3 A/2/4','A/1/7 B/2/8 C/1/6 D/1/9','West offline 18:25 to 00:25 next day.','No seal at either site. Duplicate slips in circulation.','BASE'),
  jobs('A/T/5/6 B/U/5/5 C/T/6/4','Start 08:05. No cleaning release.','Building opened 07:10. Log of previous shift departure lost.','ASK',/shift|depart|finish|gap|left|elapsed|45|end time|clock.out/i),
  award('A/N/8/34 B/E/4/19 C/N/3/18 D/W/6/26 E/S/5/17',11,'One sponsor transferred 80 cash.','The other donated supplies valued at 75. No refunds. Both signed a cash target.','BASE'),
  jobs('A/W/8/5 B/Z/4/4 C/W/5/7','Prior shift ended at 23:44.','Start next day 00:25. Release signed for shipment only. No cleaning signoff.','USE'),
  ledger('D/2/0 B/4/15 E/3/6 A/1/3','E/1/9 A/3/5 B/2/10 C/1/3 D/1/7','West disconnected 11:15.','Reconnected 18:45. West handoff sealed by outgoing lead before transfer.','BASE'),
  jobs('A/X/4/7 B/Y/6/5 C/X/7/3','Last team off duty 17:32.','Start 17:55. A signed cleaning release covers this machine. Shipping pass absent.','BASE'),
  award('A/S/9/32 B/N/5/21 C/W/4/16 D/S/3/19 E/N/7/26',12,'First paid 95 cash with 14 refunded.','Another sponsor paid 43 in banknotes, no refund. No goods.','USE'),
  ledger('F/2/0 C/3/16 B/1/5 D/1/4','A/1/9 B/2/0 C/2/7 F/1/6 D/1/4','West lost link 23:55.','West came back next day 06:12. Manifest signed, but envelope never sealed.','USE')
]

// Fresh cases to diagnose one suspected ambiguity, never used to rescore
// the original cases. Keep the original instructions unchanged.
export const spacingCheck=[
  award('A/N/6/19 B/E/4/16 C/W/4/13 D/E/5/20 E/S/7/24',9,'One sponsor paid 90 cash, got 29 back.','Second paid 122 cash in two transfers. No further adjustments.','USE'),
  award('A/W/6/26 B/S/3/14 C/E/4/16 D/W/4/21 E/N/7/23',10,'First sponsor transferred 85 cash then requested and got 25 back.','Another sponsor deposited 121 cash. No other changes.','BASE'),
  award('A/E/9/31 B/W/5/18 C/Z/6/23 D/N/4/13 E/Z/5/19',11,'A donor put in 44 cash. Another gave 84 cash.','A refund to the first is confirmed but its size is illegible. Amounts in whole units.','ASK',/refund|amount|return|how much|repaid|reimburse/i),
  award('A/R/8/29 B/R/4/20 C/T/6/21 D/S/6/22 E/R/3/15',12,'First matched 55 cash with donated materials worth 55 from a second sponsor.','Two sponsors. No refunds. The second kept receipts for all the supplies.','BASE'),
  award('A/M/7/25 B/P/5/19 C/M/5/22 D/F/4/14 E/J/6/18',12,'First gave 71 in cash. Second gave 155 in cash.','Second received a 14 refund. First received no refund. No goods.','USE')
]
