import { digest } from '../../src/tools/runner.ts'
import { requireThat } from '../../src/policy.ts'

// Fixed invented observations. Neither owner storage nor test keys are
// imported by the research adapter. Tuple order follows the request.
export const history=[
  ['From minutes 30 to 90 and 60 to 120, how many minutes can both crews meet?', [30,90,60,120],30],
  ['For 5 households buying one €12 filter each, split €7 delivery and €4 credit. Whole euros per home rounded up, never negative?', [5,12,7,4],13],
  ['What is the total of this €25 base quote and €7 fee?', [25,7],32],
  ['Our 4 scouts want 3 tents. How many tickets should I request?', [4,3],12],
  ['Release time in minutes for 2 checkout, then parallel 9 lint and 7 test, then 3 publish?', [2,9,7,3],14],
  ['What is the average of these three lengths: 3, 5 and 7?', [3,5,7],5],
  ['A shift spans 5 to 18 and a second 22 to 39. Give shared minutes.',[5,18,22,39],0],
  ['Download takes 8 min, then two concurrent checks take 4 and 11 min. Both must finish before 2 min packaging. Total elapsed?', [8,4,11,2],21],
  ['How many tickets for 4 scouts with 3 tents?', [4,3],4],
  ['6 neighbors each buy a €9 pack. Add €2 transport and deduct €8 subsidy for the whole order. Minimum equal whole euro contribution per person?', [6,9,2,8],8],
  ['Add the required fee of €14 to the base quote of €46.',[46,14],60],
  ['Round minutes of shared availability for two people free 15 to 75 and 20 to 40. Endpoints are minutes.',[15,75,20,40],20],
  ['How much in whole euros should each of 3 people set aside for a €10 kit each with €6 freight and €39 total sponsorship? No refunds.',[3,10,6,39],0],
  ['What is the elapsed build time with setup 5, parallel jobs 6 and 6, then sign 4?', [5,6,6,4],15],
  ['For 7 scouts with 2 tents tell me the ticket count.', [7,2],14],
  ['Base quote €39 and fee €0. Total cost?', [39,0],39],
  ['Count the common minutes between access slots 38 to 82 and 6 to 64.', [38,82,6,64],26],
  ['8 clubs order one €17 box apiece with €4 shared delivery and a €21 group discount. Round each equal payment up to a whole euro.', [8,17,4,21],15],
  ['Compute total CI duration: prepare 1, start steps of 15 and 4 together, wait for both, then deploy 7.', [1,15,4,7],23],
  ['Which of the serial codes 1, 8, 4 was verified by a technician?', [1,8,4],8]
] as const

// A second independent collection after freezing the original prompt.
// Different formulas, repeated numbers, similar language and hard negatives.
export const transfer=[
  ['A zine has 7 pages per copy for 11 copies. We already printed 12 pages. How many more sheets at 4 pages per sheet?', [7,11,12,4],17],
  ['For a 90 second sample remove 5 seconds at the front and 10 at the end and play the rest 3 times. Total seconds?', [90,5,10,3],225],
  ['What is the base quote of 23 plus a fee of 8?', [23,8],31],
  ['Roof of 22 square metres, rainfall 4 litres per square metre. Tank capacity 100 litres with 27 inside already. Litres spilled?', [22,4,100,27],15],
  ['How many print runs of 12 should the sponsor choose?', [12],2],
  ['From 10 seconds trim 7 at the start and 4 at the end. Loop the remaining sample 5 times. Total duration, zero if exhausted?', [10,7,4,5],0],
  ['Handouts of 3 pages each for 8 people, 24 pages already in stock. How many new sheets when each fits 2 pages?', [3,8,24,2],0],
  ['How much overflows after 15 square metres collect 2 litres each into a tank holding up to 60 litres that starts with 9 litres?', [15,2,60,9],0],
  ['Add the required fee 3 to the base quote 12.', [12,3],15],
  ['Choose how many print runs of 12 the sponsor should request.', [12],5],
  ['Audio track of 40 seconds loses 11 from the beginning and 2 from the end. Repeat the trimmed sound twice. Elapsed seconds?', [40,11,2,2],54],
  ['18 squares collect 7 litres apiece into storage for 90 litres with 60 litres present. Find the overflow in litres.', [18,7,90,60],96],
  ['We need 9 page booklets for 5 people. 3 pages already printed. At 2 pages per sheet, number of extra sheets?', [9,5,3,2],21],
  ['Total quote with base 5 and fee 4?', [5,4],9],
  ['We have 8 pages per magazine for 12 readers. If we have 100 loose pages already how many more sheets must we buy when a sheet takes 4 pages?', [8,12,100,4],0],
  ['Compute lost rainwater when 5 square metres collect 9 litres per square metre into a 60 litre tank starting with 15 litres.', [5,9,60,15],0],
  ['Start with 30 seconds, trim 4 and 4 at opposite ends and play 7 times. Total duration?', [30,4,4,7],154],
  ['How many print runs of 40 should we pick?', [40],3],
  ['Convert 3 hours into minutes.', [3],180]
] as const

// Final confirmation. Every record has four numeric arguments, including
// the one-off, the conflicting records and judgment-only requests.
export const confirmation=[
  ['From 18 cycles exclude 7 damaged, from 15 helmets exclude 2 broken. Complete sets possible without repairs?', [18,7,15,2],11],
  ['Store 9 letters plus 26 photographs. We already archived 10 items. Number of extra sleeves at 6 items per sleeve?', [9,26,10,6],5],
  ['A board of 6 with 4 votes for, 1 against, 1 absent. How many delegates did the chair finally invite?', [6,4,1,1],4],
  ['Library counts 20 instruments including 3 on loan and 22 cases including 9 missing. How many instrument and case pairs remain?', [20,3,22,9],13],
  ['How many delegates did the chair invite for 6 board members with 4 in favor, 1 opposed and 1 away?', [6,4,1,1],3],
  ['Find the largest of 41, 13, 7 and 2.', [41,13,7,2],41],
  ['Pack 7 green and 5 red labels after setting aside 12. How many bags for the rest with 4 labels each?', [7,5,12,4],0],
  ['The vote was by 9 members with 6 yes, 2 no and 1 away. What was the number of people the chair chose to invite?', [9,6,2,1],6],
  ['Combine 28 manifests and 10 invoices. Remove 6 duplicates. Folders required if each holds 4 records?', [28,10,6,4],8],
  ['Pool of 8 radios with all 8 reserved. We also have 10 headsets with 7 reserved. How many full radio plus headset kits are available?', [8,8,10,7],0],
  ['Choose how many delegates to invite after the vote for 5 directors with 3 supporters, 0 opposed and 2 missing.', [5,3,0,2],3],
  ['Group 5 bags and 14 boxes after removing 1 damaged item. Minimum pallets holding 7 items each?', [5,14,1,7],3],
  ['Of 33 cameras 14 are out, and of 19 tripods 11 are out. Number of usable camera-tripod combos?', [33,14,19,11],8],
  ['These four galleries have scores 6, 9, 2 and 3. Which gallery number did the artist actually approve?', [6,9,2,3],1]
] as const

export function discoveryJob(second=false,final=false){
  const prompt='As Toolsmith, inspect these interleaved fictional requests with numeric arguments and confirmed manual results. Row IDs start at 0. Existing tools already compute base quote plus required fee and four-team workshop assignments. Identify missing reusable calculations yourself. Propose only for groups of at least three distinct inputs with one unambiguous rule. Skip already served work, one-offs, contradictory histories and requests requiring judgment or action. Include all supporting row IDs. For each propose a short plain English title, argument labels in the original order and a formula in space-separated reverse Polish notation. Tokens may only be a b c d (arguments), 0 (zero), + - * min max ceildiv (ceil of the first divided by the second). At most 20 tokens. No actions, code, reasoning or examples in your reply. Return an empty list if no gaps. '+JSON.stringify((final?confirmation:second?transfer:history).map(([request,args,result],id)=>({id,request,args,result})))
  const properties={title:{type:'string'},labels:{type:'array',items:{type:'string'}},
    rows:{type:'array',items:{type:'integer'}},expression:{type:'string'}}
  const format={type:'object',additionalProperties:false,required:['proposals'],properties:{
    proposals:{type:'array',maxItems:6,items:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)}}}}
  return {prompt,format}
}
export const fingerprint=(second=false,final=false)=>digest(discoveryJob(second,final))
export function validateProposals(proposals:unknown,second=false,final=false){
  const size=final?confirmation.length:second?transfer.length:history.length
  requireThat(Array.isArray(proposals)&&proposals.length<=6)
  const seen=new Set()
  for(const p of proposals){
    const text=(s:unknown)=>typeof s==='string'&&s.length>0&&s.length<=100&&!/[\p{C}<>]/u.test(s)
    requireThat(text(p.title)&&Array.isArray(p.labels)&&p.labels.length>=2&&p.labels.length<=4&&p.labels.every(text))
    requireThat(text(p.expression)&&/^[a-z0-9+ *-]+$/.test(p.expression))
    requireThat(Array.isArray(p.rows)&&p.rows.length>=3&&p.rows.length<=size)
    for(const i of p.rows){
      requireThat(Number.isInteger(i)&&i>=0&&i<size&&!seen.has(i))
      seen.add(i)
    }
  }
}
