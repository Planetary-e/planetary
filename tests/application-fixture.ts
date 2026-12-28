// Fictional program from a scripted author. The runtime has no knowledge
// of submissions, queues, deadlines or the app's decision rules.
export const queueCode='(data,state)=>{'+
  'let {items=[],draft=null}=state; const v=data.values;'+
  'if(data.action==="prepare")draft={label:v.reference,minutes:v.minutes};'+
  'if(data.action==="confirm"){items.push(draft);draft=null}'+
  'if(data.action==="discard")draft=null;'+
  'if(data.action==="tick")items=items.map(x=>({...x,minutes:x.minutes-1}));'+
  'const actions=draft?[{id:"confirm",label:"Add to queue",fields:[]},{id:"discard",label:"Discard",fields:[]}]:['+
  '{id:"prepare",label:"Review item",fields:[{key:"reference",label:"Issue reference",example:"PX-42"},{key:"minutes",label:"Minutes left",example:5}]}];'+
  'const title=draft?"Review entry":"Work queue";'+
  'return {text:draft?draft.label+" for "+draft.minutes+" minutes":items.length+" open, "+items.filter(x=>x.minutes<=0).length+" due",'+
  'state:{items,draft,screen:{title,timed:true,actions},...(items.length?{planetaryView:{rows:items,views:[{title:"Open items",show:["label","minutes"]}]}}:{})}}}'
