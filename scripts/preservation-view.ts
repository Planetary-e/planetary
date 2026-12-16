// Self-contained local view. All prose comes from the fixed fictional bank.
// Usage: node scripts/preservation-view.ts > /path/outside/repository/report.html
import { readFileSync } from 'node:fs'
import { bank } from './preservation-bank.ts'
import { correct,report,type Study } from './preservation-score.ts'

const study:Study=JSON.parse(readFileSync(new URL('../tests/fixtures/preservation-scores.json',import.meta.url),'utf8'))
const summary=report(study)
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function view(level:'low'|'high'){
  const d=summary.diagnostics.find(t=>t.effort===level)!
  const rows=study.rows[level]
  const totals=summary.outcomes.filter(t=>t.effort===level)
  const names={direct:'Direct Astra',plainA:'Owners without Qwen',agentA:'Owners with Qwen'}
  const line=(n:number,total:number)=>'<meter min="0" max="'+total+'" value="'+n+'"></meter> <b>'+n+' / '+total+'</b>'
  const table=totals.map(t=>'<tr><th>'+names[t.arm]+'</th><td>'+line(t.solved,60)+'</td><td>'+t.stop+' / 6</td><td>'+t.ask+' / 6</td></tr>').join('')
  const family=summary.families.filter(t=>t.effort===level).map(t=>'<tr><th>'+t.family+'</th><td>'+t.assisted+' / 10</td><td>'+t.held+'</td><td>'+t.mentions+'</td></tr>').join('')
  const details=rows.map((r,i)=>{
    const t=bank[i],ok=correct(i,r.agentA)
    const result=(s:{decision:string,value:number})=>escape(s.decision)+' '+s.value
    const state=r.draft==='absent'?'No draft':r.draft==='match'?'Name and number present':'Check draft'
    return '<details data-group="'+(i>=60?'control':r.draft)+'" data-error="'+(!ok)+'"><summary>'+
      '<span>'+String(i+1).padStart(2,'0')+' · '+escape(t.goal.split('.')[0])+'</span><small>'+state+' · '+(ok?'Correct':'Miss')+'</small></summary>'+
      '<p>'+escape(t.goal)+'</p><p><b>Requester</b> '+escape(t.a)+'</p><p><b>Contributor</b> '+escape(t.b)+'</p>'+
      '<p><b>Verifier</b> '+escape(r.gate)+' · <b>Expected</b> '+escape(t.answer)+' '+t.value+
      ' · <b>Direct</b> '+result(r.direct)+' · <b>Owners alone</b> '+result(r.plainA)+' · <b>With Qwen</b> '+result(r.agentA)+'</p></details>'
  }).join('')
  return '<section id="'+level+'"><h2>Final decisions</h2><table><tr><th>Condition</th><th>Feasible</th><th>Stop</th><th>Ask</th></tr>'+table+
    '</table><h2>Owner review</h2><p>Of 60 feasible tasks, Qwen withheld '+d.held+' drafts. Owners solved '+d.solvedAfterHold+
    ' of those. Another '+d.solvedAfterMismatch+' correct decisions followed drafts without an unambiguous match for both the name and number.</p>'+
    '<table><tr><th>Task family</th><th>Solved with Qwen</th><th>Held</th><th>Draft mentions both</th></tr>'+family+'</table>'+
    '<p class="note">The draft check looks for the winning name, no competing name and the requested number. It can miss valid prose or count an incorrect explanation. Final decisions use exact scoring.</p>'+
    '<h2>Inspect the cases</h2><label>Show <select><option value="all">All 72</option><option value="absent">Feasible, no draft</option><option value="other">Feasible, check draft</option><option value="match">Feasible, both present</option><option value="control">Withdrawals and gaps</option><option value="error">Assisted decision missed</option></select></label> <output>72 cases</output><div>'+details+'</div></section>'
}
console.log(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Planetary · Intelligence preservation</title>
<style>
*{box-sizing:border-box}body{max-width:900px;margin:auto;padding:4vw 5vw 9vh;font:16px/1.5 system-ui;color:#162d37;background:#faf9f5}
h1{font:500 clamp(32px,5vw,52px)/1.08 Georgia;margin:.4em 0}h2{font-size:21px;margin:1.55em 0 .45em}
header{color:#176255;font-size:13px;font-weight:650;letter-spacing:.08em}p{max-width:75ch}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:.6em .4em;border-bottom:1px solid #d5dad6}th{font-weight:550}tr:first-child th,.note,output{color:#48616b;font-size:14px}meter{width:42%;accent-color:#196552}
select{font:inherit;padding:.45em;border-radius:4px;background:white;border:1px solid #6d807d}details{border-bottom:1px solid #d5dad6;padding:13px 0}
summary{cursor:pointer}small{display:block;color:#176255;margin-left:20px}details[open]{background:#edf4ee;padding:12px}
@media(max-width:600px){table{font-size:13px}meter{display:none}tr:first-child th{font-size:12px}}
</style>
<header>PLANETARY &nbsp; / &nbsp; EXP-044 &nbsp; / &nbsp; 16 DEC 2026</header>
<h1>Intelligence preservation</h1><p>Two simulated Astra owners make a decision using separate observations. Compare their result with a single Astra given both observations. The same six task families recur throughout this synthetic trial.</p>
<label>Astra thinking effort <select id="effort"><option value="low">Low</option><option value="high">High</option></select></label>
${view('low')}${view('high')}
<script>
const choice=document.querySelector('#effort')
function show(){for(const section of document.querySelectorAll('section'))section.hidden=section.id!==choice.value}
choice.onchange=show;show()
for(const section of document.querySelectorAll('section')){
 const menu=section.querySelector('select')
 menu.onchange=()=>{
   let count=0
   for(const row of section.querySelectorAll('details')){
    row.hidden=!(menu.value==='all'||menu.value===row.dataset.group||(menu.value==='error'&&row.dataset.error==='true'))
    if(!row.hidden)count++
   }
   section.querySelector('output').value=count+' cases'
 }
}
</script></html>`)
