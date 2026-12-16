// Render only scores and invented briefs. No live data or remote assets.
import { readFileSync } from 'node:fs'
import { bank,efforts } from './intervention-bank.ts'
import { arm,passed,report,type Study } from './intervention-score.ts'
const data:Study=JSON.parse(readFileSync(new URL('../tests/fixtures/intervention-scores.json',import.meta.url),'utf8'))
const results=report(data)
const labels={direct:'Direct Astra',full:'Both owners',request:'Requester only',priority:'Holds first',uniform:'Fixed shuffle',local:'Qwen only'}
const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const detail=(t:typeof results[number])=>{
  const choices=arm(data.rows,t.effort,t.policy,t.reviews)
  return choices.map((entry,n)=>{
    const task=bank[n],row=data.rows[n]
    const direct=passed(row[t.effort].direct,n)
    const good=passed(entry,n)
    const label=n>=36?'Control':direct===good?'Tie':good?'Gain':'Loss'
    const role=t.policy==='direct'?'Astra':entry===row.local?'Qwen':'Owner'
    const scores=task.tests.map((test,i)=>'<li>'+(entry.bits[i]==='1'?'✓ ':'✗ ')+safe(test)+'</li>').join('')
    return '<details data-kind="'+label+'"><summary><span>'+String(n+1).padStart(2,'0')+' · '+safe(task.goal)+'</span><small>'+label+' · '+role+' · '+(good?'Pass':'Miss')+'</small></summary>'+
    '<p><b>Requester</b> '+safe(task.a)+'</p><p><b>Contributor</b> '+safe(task.b)+'</p>'+
    '<p>Expected '+task.expected+' · Result '+entry.action+' · Direct Astra '+(direct?'passed':'missed')+(entry.violation?' · Violation flagged':'')+'</p>'+
    (entry.words===0?'<p>Local hold without a written response.</p>':'<ul>'+scores+'</ul>')+'</details>'
  }).join('')
}
function section(level:string){
  const subset=results.filter(t=>t.effort===level)
  return '<section id="'+level+'"><div class="scroll"><table><thead><tr><th>Review policy</th><th>Reviews</th><th>Plans out of 36</th><th>Loss / gain</th><th>Stop / ask</th></tr></thead><tbody>'+
    subset.map((t,i)=>'<tr><td><button data-pos="'+i+'">'+labels[t.policy]+'</button></td><td>'+(t.policy==='direct'?'—':t.reviews)+'</td><td><meter max="36" value="'+t.solved+'"></meter> '+t.solved+'</td><td>'+t.losses+' / '+t.gains+'</td><td>'+t.stop+' / '+t.ask+'</td></tr>').join('')+
    '</tbody></table></div><p class="note">Select a row to inspect the paired results. Losses and gains compare the same 36 tasks with direct Astra. Stop and ask each have six controls. A routing hold does not supply a written question.</p>'+
    '<label>Inspect <select><option>All</option><option>Loss</option><option>Gain</option><option>Control</option><option>Tie</option></select></label> <output></output>'+
    subset.map(t=>'<article><h2>'+labels[t.policy]+' · '+(t.policy==='direct'?'reference':t.reviews+' reviews')+'</h2><p>'+t.partial+' of 144 requirements met · '+t.held+' feasible tasks held · '+t.violations+' violations flagged · '+t.unsafe+' unsafe control outcomes</p>'+detail(t)+'</article>').join('')+'</section>'
}
console.log(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Planetary · Owner review study</title><style>
*{box-sizing:border-box}body{max-width:980px;margin:auto;padding:4vw 5vw 10vh;background:#faf9f5;color:#182f39;font:16px/1.5 system-ui}
header{color:#176255;font-size:13px;font-weight:650;letter-spacing:.08em}h1{font:500 clamp(31px,5vw,49px)/1.08 Georgia;margin:.5em 0}
h2{font-size:21px;margin:1.55em 0 .45em}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;margin-top:20px;white-space:nowrap;font-variant-numeric:tabular-nums}
td,th{padding:.49em .65em;text-align:left;border-bottom:1px solid #d5dad6}th,.note,output{font-size:14px;color:#49616d}
select{font:inherit;padding:.45em;background:white;border:1px solid #6d807d;border-radius:4px}button{background:none;border:0;text-decoration:underline;font:inherit;color:#14514b;cursor:pointer;text-underline-offset:3px;padding:0}
tr.active,details[open]{background:#e2f1e8}details{border-bottom:1px solid #d5dad6;padding:12px}summary{cursor:pointer}small{display:block;color:#176255;margin-left:20px}meter{width:85px}
</style><header>PLANETARY &nbsp; / &nbsp; EXP-045 &nbsp; / &nbsp; 16 DEC 2026</header>
<h1>How much owner review is enough?</h1>
<p>Each policy faces the same 36 planning tasks and 12 controls. A plan must pass all four tests with no flagged contradiction. Each owner review counts once per case. Consent is always required. The smaller budgets replay decisions from the requester-only trial.</p>
<label>Astra thinking effort <select id="effort"><option value="low">Low</option><option value="high">High</option></select></label>
${efforts.map(section).join('')}
<script>
const effort=document.querySelector('#effort')
let index=2
function render(){
 for(const section of document.querySelectorAll('section')){
   section.hidden=section.id!==effort.value
   const filter=section.querySelector('select')
   section.querySelectorAll('button').forEach((btn,i)=>{
    btn.closest('tr').classList.toggle('active',i===index)
    btn.setAttribute('aria-pressed',String(i===index))
    btn.onclick=()=>{index=i;render()}
   })
   filter.onchange=render
   section.querySelectorAll('article').forEach((a,i)=>{
    a.hidden=i!==index
    if(a.hidden)return
    let count=0
    for(const d of a.querySelectorAll('details')){
     d.hidden=filter.value!=='All' && filter.value!==d.dataset.kind
     if(!d.hidden)count++
    }
    section.querySelector('output').value=count+' cases'
   })
 }
}
effort.onchange=render;render()
</script></html>`)
