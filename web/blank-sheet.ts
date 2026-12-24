import {sheetEngine} from '../src/tools/sheet.ts'

export function explain(formula:string,columns:string[]):string{
  const stack:string[]=[]
  for(const token of formula.split(' ')){
    if(token.startsWith('$'))stack.push(columns[Number(token.slice(1))-1])
    else if(token.startsWith('@'))stack.push('Result '+token.slice(1))
    else if(['+','-','*','/'].includes(token)){
      const right=stack.pop()
      stack.push('('+stack.pop()+' '+token+' '+right+')')
    }else stack.push(token+'('+stack.pop()+')')
  }
  return stack[0]
}

// The document carries the same fixed interpreter as the host. A definition
// is inert text, validated on both sides. The guest supplies all data locally.
function openSheet({parseBlank,parseCSV,evaluateSheet}:ReturnType<typeof sheetEngine>,describeFormula:typeof explain){
  const area=(id:string)=>document.querySelector<HTMLTextAreaElement>('#'+id)!
  const csv=area('csv'),definition=area('definition')
  const file=document.querySelector<HTMLInputElement>('#file')!
  let revision=0
  const formulas=document.querySelector('ol')!
  const results=document.querySelector('#results')!
  const message=document.querySelector<HTMLElement>('#message')!
  const tool=parseBlank(definition.defaultValue)

  function describe(columns:string[]){
    formulas.replaceChildren()
    for(const expression of tool.formulas){
      const line=document.createElement('li')
      line.textContent=describeFormula(expression,columns)
      formulas.append(line)
    }
  }

  function clear(){
    revision++
    file.value=''
    describe(Array.from({length:tool.width},(_,i)=>'Column '+(i+1)))
    results.replaceChildren()
    message.textContent=''
  }
  function forget(){
    csv.value=''
    clear()
  }
  forget()
  window.addEventListener('pagehide',forget)
  csv.addEventListener('input',clear)
  file.addEventListener('change',async()=>{
    const source=file.files?.[0]
    if(!source)return
    forget()
    const before=revision
    try{
      if(source.size>24000)throw Error()
      const text=await source.text()
      if(revision!==before)return
      if(parseCSV(text).columns.length!==tool.width)throw Error()
      csv.value=text
      message.textContent='Review the column order and select Calculate.'
    }catch{
      if(revision===before)message.textContent='Choose a matching numeric CSV under 24 KB.'
    }
  })
  document.querySelector('#reset')!.addEventListener('click',()=>{forget();csv.focus()})
  document.querySelector('#run')!.addEventListener('click',()=>{
    clear()
    try{
      const data=parseCSV(csv.value)
      if(data.columns.length!==tool.width)throw Error()
      const output=evaluateSheet(tool,data)
      describe(data.columns)
      output.forEach((values,index)=>{
        const title=document.createElement('h3')
        title.textContent=(index+1)+' · '+describeFormula(tool.formulas[index],data.columns)
        results.append(title)
        if(values.length>1){
          const ns='http://www.w3.org/2000/svg'
          const chart=document.createElementNS(ns,'svg')
          const curve=document.createElementNS(ns,'polyline')
          const min=Math.min(...values),max=Math.max(...values)
          chart.setAttribute('viewBox','0 0 280 42')
          chart.setAttribute('aria-hidden','true')
          curve.setAttribute('points',values.map((v,i)=>[2+276*i/(values.length-1),max===min?21:40-38*(v-min)/(max-min)].join(',')).join(' '))
          chart.append(curve)
          results.append(chart)
        }
        const numbers=document.createElement('p')
        numbers.textContent=values.join(' · ')
        results.append(numbers)
      })
      message.textContent='Calculated on this device using all '+data.rows.length+' rows in order.'
    }catch{
      message.textContent='No results. Check column count, numeric values and any division by zero.'
    }
  })
  document.querySelector('#copy')!.addEventListener('click',async()=>{
    definition.focus()
    definition.select()
    const status=document.querySelector('#copied')!
    try{
      await navigator.clipboard.writeText(definition.defaultValue)
      status.textContent='Copied the blank definition.'
    }catch{
      status.textContent='Select Copy to copy the highlighted definition.'
    }
  })
}

export function guestPage(blank:string){
  const {width,formulas}=sheetEngine().parseBlank(blank)
  const data=JSON.stringify({version:1,width,formulas}).replaceAll('&','&amp;').replaceAll('<','&lt;')
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('')
  // Only trusted, self-contained application functions become script. Never
  // put a formula, prompt, data or any owner-provided text in this block.
  const code='('+openSheet.toString()+')(('+sheetEngine.toString()+')(),('+explain.toString()+'))'
  if(/<\/script/i.test(code))throw Error('Unable to prepare a blank copy.')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shared calculation</title>
<style nonce="${nonce}">
*{box-sizing:border-box}
body{margin:0;background:#f7f6f0;color:#1c342d;font:16px/1.5 system-ui,sans-serif}
main{width:min(100%,44rem);padding:clamp(16px,5vw,36px);margin:auto;overflow-wrap:anywhere}
h1{font:2.4rem/1.1 Georgia,serif;margin:14px 0}
h2,h3{font-size:1rem;margin:0}
small{font-weight:bold;letter-spacing:.1em;color:#336850}
section{padding:20px;margin-block:22px;border:1px solid #dfe3d8;border-radius:20px;background:white}
ol{margin-bottom:0;padding-left:1.75rem}li{padding-block:3px}
textarea{display:block;width:100%;margin:12px 0;border-radius:10px;padding:12px;font:1rem/1.5 monospace;border:1px solid #9faea4;resize:vertical}
button{color:white;background:#16563e;border:0;border-radius:10px;font:inherit;font-weight:600;min-height:44px;padding:8px 14px;cursor:pointer}
#reset{color:#16563e;background:transparent}
#file{max-width:100%;margin-bottom:8px}#file::file-selector-button{border:1px solid #9faea4;background:white;padding:8px;color:#16563e;border-radius:8px;cursor:pointer}
#results svg{display:block;width:min(100%,360px);margin-top:12px}
#results polyline{fill:none;stroke:#197550;stroke-width:2;stroke-linejoin:round}
#results p{font-variant-numeric:tabular-nums;margin:4px 0 16px}
#results h3{border-top:1px solid #e0e6dc;padding-top:16px}
#message:empty{margin:0}summary{cursor:pointer;font-weight:600}
</style></head>
<body><main><small>OFFLINE CALCULATION</small><h1>Try your own numbers</h1>
<p>This copy works without an account. Your entries stay on this device. Ask the sender which quantity and unit belong in each column. Check the calculations before relying on them.</p>
<section><h2>How each result is calculated</h2><ol></ol></section>
<label for="csv"><strong>Paste or open ${width} columns in order</strong></label>
<p id="guide">Start with unique column names of up to 32 characters. Use English letters, digits or underscores, beginning with a letter. Add 2–120 rows of numbers, separated by commas. Use values between −1 billion and 1 billion with up to four decimal places.</p>
<input aria-label="Open numeric CSV" id="file" type="file" accept=".csv,text/csv">
<textarea id="csv"  aria-describedby="guide" rows="6" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="off"></textarea>
<button id="run">Calculate</button> <button id="reset">Clear</button>
<p id="message" role="status">Enable JavaScript in your browser to use this offline calculation.</p>
<div id="results"></div>
<section><details><summary>Keep a blank copy</summary>
<p>Keep this file to use it again. If you use Planetary, you can also import the formulas separately. Your numbers and column names are excluded.</p>
<textarea aria-label="Blank definition" id="definition" readonly rows="4" spellcheck="false">${data}</textarea>
<button id="copy">Copy formulas</button> <span id="copied" role="status"></span>
</details></section></main>
<script nonce="${nonce}">${code}</script></body></html>`
}
