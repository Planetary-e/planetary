// Fixed first-party renderer. The URL fragment is consumed once and is never
// sent in a request target. No program text runs in the browser.
export function page(nonce:string){
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planetary · Local copy</title>
<style nonce="${nonce}">
body{font:17px/1.5 system-ui;max-width:38rem;margin:6vh auto;padding:1rem;color:#222;overflow-wrap:anywhere}
button,input,select{font:inherit;padding:.6rem;border-radius:.65rem;border:1px solid #bbb;max-width:100%;box-sizing:border-box}
button{color:white;background:#25262b;border:0;cursor:pointer}button:disabled{opacity:.5}
label,input,select{display:block;margin:.5rem 0}form,section{margin:1rem 0;padding:1rem;background:#f5f6f7;border-radius:1rem}
#reply{white-space:pre-wrap}#stop{background:#952927}small{color:#555}
</style>
<body><strong>Planetary · Temporary local copy</strong>
<p id="status" role="status">Opening…</p>
<button id="stop" hidden>Stop and erase copy</button>
<button id="refresh" hidden>Refresh</button>
<main><h1></h1><p id="reply"></p><small>App controls · Use fictional information only. Never enter passwords or codes.</small>
<div id="views"></div><div id="actions"></div></main>
<script nonce="${nonce}">
const key=location.hash.slice(1)
history.replaceState(null,'','/')
const get=s=>document.querySelector(s)
const el=(name,text)=>{const x=document.createElement(name);x.textContent=text;return x}
const statusLine=get('#status'),stopButton=get('#stop'),refresh=get('#refresh')
let busy=false
function render(s){
  statusLine.textContent=s.steps+' of 100 actions used · '+s.ticks+' updates · '+s.timer+' · Ends by '+new Date(s.until).toLocaleTimeString()
  get('h1').textContent=s.screen.title
  get('#reply').textContent=s.text
  stopButton.hidden=refresh.hidden=false
  get('#views').replaceChildren()
  for(const view of s.views){
    const box=el('section',view.title)
    for(const row of view.rows)box.append(el('p',Object.entries(row).map(([k,v])=>k+' · '+v).join(' / ')))
    get('#views').append(box)
  }
  get('#actions').replaceChildren()
  if(s.steps>=100)return
  for(const a of s.screen.actions){
    const form=el('form',''),inputs=[]
    form.autocomplete='off'
    for(const field of a.fields){
      const label=el('label',field.label)
      const input=el(field.options?'select':'input','')
      if(field.options){
        const empty=el('option','Choose…');empty.value='';input.append(empty)
        for(const v of field.options)input.append(el('option',v))
      }else{
        input.type=typeof field.example==='boolean'?'checkbox':typeof field.example==='number'?'number':'text'
        input.step='any';input.maxLength=500;input.placeholder=String(field.example)
      }
      input.required=input.type!=='checkbox'
      inputs.push([field.key,input])
      label.append(input);form.append(label)
    }
    form.append(el('button',a.label))
    form.onsubmit=e=>{
      e.preventDefault()
      const values=Object.fromEntries(inputs.map(([k,x])=>[k,x.type==='number'?x.valueAsNumber:x.type==='checkbox'?x.checked:x.value]))
      send('act',{revision:s.revision,action:a.id,values:JSON.stringify(values)})
    }
    get('#actions').append(form)
  }
}
async function send(route,data={}){
  if(busy||!key){if(!key)statusLine.textContent='Use the private link to open this copy.';return}
  busy=true
  try{
    const response=await fetch('/'+route,{method:'POST',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data)})
    if(!response.ok)throw Error()
    if(route==='stop'){document.body.replaceChildren(el('p','Copy stopped and erased.'));return}
    render(await response.json())
  }catch{statusLine.textContent='Could not confirm the result. Refresh to check for changes or expiry.'}
  finally{busy=false}
}
refresh.onclick=()=>send('view')
stopButton.onclick=()=>send('stop')
send('view')
</script></body></html>`
}
