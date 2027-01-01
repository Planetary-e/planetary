// Shared by the owner UI and the trusted workspace. A plan is inert text.
// Only the owner's current request can opt into saving a reviewed list.
export function planRequest(message:string){
  const first=message.trim().split(/[.?!\n]/u)[0].toLowerCase()
  if(/\b(no|not|never|don't|don’t|without|avoid|example|sample|hypothetical|if|instead|only suggest)\b/u.test(first)||
    /\b(?:do not|don't|don’t|never|without|avoid)\s+(?:actually\s+)?(?:add|creat|sav|stor|persist|chang|modif|updat|put|keep|record|writ|touch)|\b(?:draft|suggestions?|preview|text) only|\b(?:only (?:draft|suggest|preview)|no (?:changes|saving|edits))\b/iu.test(message))return false
  const request=first.replace(/^(?:(?:please|can you|could you|would you)[, ]+)*/u,'')
  return /^(?:(?:create|add|save|make|set up) (?:up to )?(?:(?:a|some|the|new|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+|concrete|actionable|project|next) )*tasks?\b|(?:turn|convert|break|put|split) (?:this|that|it|these|the plan|our discussion|the above) (?:down )?into .{0,55}\b(?:tasks?|steps in (?:my|the) (?:project )?plan)\b)/u.test(request)
}

export function requestedCount(message:string){
  const count=/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+) (?:concrete |actionable |project |next )*(?:tasks|steps)\b/i.exec(message)?.[1].toLowerCase()
  if(!count||/\bup to\b/i.test(message))return
  return /^\d+$/.test(count)?Number(count):1+'one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(count)
}

export function planSteps(text:string){
  // Take only top-level ordered headings. Never promote sub-bullets, prose,
  // code blocks or a truncated list to executable work.
  if(text.includes('```'))return []
  const rows=text.split(/\r?\n/u).map(s=>/^( *)(?:#{1,4} +)?(?:\*\*)?(\d{1,2})[.)] +(.+)$/u.exec(s)).filter(r=>!!r)
  const indent=Math.min(...rows.map(r=>r[1].length))
  const top=rows.filter(r=>r[1].length===indent)
  if(top.length>12||top.some((r,i)=>Number(r[2])!==i+1))return []
  const names=top.map(r=>r[3].replaceAll('**','').replace(/^\[ \] +/,'').trim())
  if(names.some(t=>!t||t.length>200||/[\p{C}\u2028\u2029]|<\|/u.test(t))||new Set(names).size!==names.length)return []
  return names
}

export function stepCommand(message:string){
  const m=message.trim().replace(/^(?:please |can you |could you )/i,'')
  if(/^(?:show(?: me)?|list|open) (?:my |the |our )?(?:project |saved )?drafts[?.!]?$/i.test(m))return {kind:'drafts'} as const
  if(/^(?:show|list|what are) (?:my |the |our )?(?:project )?(?:tasks|steps|plan)[?.!]?$/i.test(m))return {kind:'list'} as const
  if(/^(?:what(?:'s|’s| is) (?:left|still open)|show (?:my |the )?(?:open|remaining) (?:tasks|steps))[?.!]?$/i.test(m))return {kind:'list'} as const
  if(/^(?:work on|start) (?:the )?next (?:task|step)[.!]?$/i.test(m))return {kind:'work',index:'next'} as const
  const start=/^(?:work on|start) (?:task|step) #?(\d+)[.!]?$/i.exec(m)
  if(start)return {kind:'work',index:Number(start[1])-1} as const
  const mark=/^(?:mark (?:task|step) #?(\d+) (?:as )?(done|complete|open|incomplete)|(?:complete|finish|reopen) (?:task|step) #?(\d+))[.!]?$/i.exec(m)
  if(mark)return {kind:'status',index:Number(mark[1]??mark[3])-1,done:!/^reopen/i.test(m)&&!/^open$|^incomplete$/i.test(mark[2])} as const
  const rename=/^rename (?:task|step) #?(\d+) to (.+)$/i.exec(m)
  if(rename)return {kind:'rename',index:Number(rename[1])-1,text:rename[2].trim()} as const
}

export const stepDraft=(text:string)=>'Prepare the deliverable for this step here without contacting anyone or publishing. Step: '+text
