import {captions} from '../src/tools/blank-form.ts'

// Serialized below. Keep this function self-contained in the production bundle.
function openForm(){
  const form=document.querySelector('form')!
  const list=document.querySelector('ol')!
  const summary=document.querySelector('textarea')!
  const fields=Array.from(form.querySelectorAll('input,select')) as HTMLInputElement[]
  const status=document.querySelector('[role=status]')!
  const entries:string[][]=[]
  const add=document.querySelector<HTMLButtonElement>('#add')!
  function refresh(){
    list.replaceChildren()
    const lines=entries.map((values,index)=>{
      const item=document.createElement('li')
      const text=values.map((v,i)=>fields[i].name+' · '+v).join(' — ')
      item.textContent=text
      const remove=document.createElement('button')
      remove.textContent='Remove'
      remove.onclick=()=>{entries.splice(index,1);refresh()}
      item.append(remove)
      list.append(item)
      return text
    })
    summary.value=lines.join('\n')
    status.textContent=entries.length+' of 50 entries'
    add.disabled=entries.length>=50
  }
  form.onsubmit=event=>{
    event.preventDefault()
    const values=fields.map(f=>f.value.trim())
    if(entries.length>=50||values.some(v=>!v||v.length>240||/[\p{C}\u2028\u2029]/u.test(v))){
      status.textContent='Check each answer. Use up to 240 characters per field.'
      return
    }
    entries.push(values)
    form.reset()
    refresh()
    fields[0].focus()
  }
  function clear(){
    form.reset()
    entries.length=0
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#clear')!.onclick=clear
  window.addEventListener('pagehide',clear)
  clear()
}

export function offlineForm(blank:string){
  const fields:{type:keyof typeof captions,label:string}[]=JSON.parse(blank)
  if(!Array.isArray(fields)||!fields.length||fields.length>5)throw Error()
  const markup=fields.map(({label,type})=>{
    if(!Object.hasOwn(captions,type)||!captions[type].includes(label))throw Error()
    const control=type==='boolean'?'<select required name="'+label+'"><option value="">Choose…</option><option>Yes</option><option>No</option></select>':
      '<input required name="'+label+'" maxlength="240" '+(type==='number'?'type="number" step="any"':'')+'>'
    return '<label>'+label+control+'</label>'
  }).join('')
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))
  const code='('+openForm.toString()+')()'
  if(/<\/script/i.test(code))throw Error()
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>My update</title>
<style nonce="${nonce}">
body{font:17px/1.5 system-ui;color:#22242a;margin:2rem auto;padding:0 1rem;max-width:34rem}
label{display:block;font-weight:600;margin:1rem 0}input,select,textarea,button{box-sizing:border-box;font:inherit;border:1px solid #bbb;border-radius:12px;padding:10px;width:100%;margin-top:4px}
button{color:white;background:#20212a;cursor:pointer}li{overflow-wrap:anywhere;margin-bottom:1rem}
li button,#clear{background:white;color:#222;width:auto;margin-left:10px}
textarea{min-height:8rem}p{color:#56565c}h1{letter-spacing:-.04em}
</style></head><body><h1>My update</h1>
<p>Works offline. Nothing is sent. Closing or reloading clears your entries.</p>
<form autocomplete="off" spellcheck="false">${markup}<button id="add">Add entry</button></form>
<p role="status">Open this file in a browser with JavaScript enabled.</p><ol></ol>
<label>My summary<textarea readonly autocomplete="off" spellcheck="false"></textarea></label>
<p>Copy only what you want to keep or include in a reply.</p>
<button id="clear">Clear all</button><script nonce="${nonce}">${code}</script></body></html>`
}
