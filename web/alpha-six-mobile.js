'use strict'
const get=selector=>document.querySelector(selector)
const message=get('[role=status]')
const taskList=get('#tasks')
let current, timer, generation=0
function hide(text){
  generation++
  clearTimeout(timer)
  current=undefined
  get('#project').hidden=true
  get('#project h1').textContent=''
  get('#criterion').value=get('#addition').value=''
  taskList.replaceChildren()
  message.textContent=text
  get('#open').hidden=false
}
async function request(action){
  if(document.hidden||!navigator.onLine)return lock()
  if(action.kind!=='refresh'&&(!current||Date.now()>=current.expires))return hide('Refresh to review the latest version.')
  const packet=action.kind==='refresh'?action:{...action,approved:true,revision:current.revision}
  hide('Checking with your node…')
  get('#open').hidden=true
  const sequence=generation
  const view=await window.companion(packet).catch(()=>null)
  if(sequence!==generation||document.hidden)return
  if(!view||view.expires<=Date.now())return hide('No current view. Check pairing or reconnect to review the result before trying again.')
  current=view
  message.textContent=action.kind==='refresh'?'Private · One project':'Saved on your node.'
  get('#pairing').hidden=true
  get('output').textContent=''
  get('#project h1').textContent=view.goal
  get('#criterion').value=view.criterion
  get('#criterion').disabled=!view.editable
  get('#confirm').hidden=!view.editable
  get('#checklist').hidden=!view.criterion
  for(const task of view.tasks){
    const row=document.createElement('p'), button=document.createElement('button')
    button.className='alt'
    button.textContent=(task.done?'Undo':'Mark done')+' · '+task.text
    button.onclick=()=>request({kind:'task',text:task.text,done:!task.done})
    row.append(button)
    taskList.append(row)
  }
  get('#project').hidden=false
  timer=setTimeout(()=>hide('Review time ended. Open the project again.'),view.expires-Date.now())
}
async function showCode(){
  const sequence=generation
  const code=await window.companion('pair')
  if(!document.hidden&&sequence===generation&&!get('#pairing').hidden)get('output').textContent=code
}
void showCode()
get('#open').onclick=()=>request({kind:'refresh'})
get('#confirm').onclick=()=>{
  const criterion=get('#criterion').value.trim()
  if(criterion)request({kind:'confirm',criterion})
}
get('#add').onclick=()=>{
  const text=get('#addition').value.trim()
  if(text)request({kind:'addTask',text})
}
function lock(){
  get('output').textContent=''
  void window.companion('lock')
  hide('Open the project to continue.')
}
get('#lock').onclick=lock
window.addEventListener('pagehide',lock)
window.addEventListener('offline',lock)
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock();else void showCode()})
