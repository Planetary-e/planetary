// A model-free challenger supplied with the correct grouping and
// argument order. Enumerate binary trees over the four input columns,
// optionally clamp to zero and divide by a column for a per-unit result.
// Compare full training vectors, prefer the shortest fitting expression.
type Node={expr:string,values:number[]}
export function search(rows:readonly (readonly number[])[],key:readonly number[],supports?:Map<number,string>){
  const byMask:Node[][]=Array.from({length:16},()=>[])
  let best:string|undefined,tried=0,fits=0
  const match=(values:number[],expr:string)=>{
    tried++
    if(supports){
      let mask=0,count=0
      for(let i=0;i<key.length;i++)if(values[i]===key[i]){mask|=1<<i;count++}
      if(count>=3){
        const old=supports.get(mask)
        if(!old||expr.split(' ').length<old.split(' ').length)supports.set(mask,expr)
      }
    }
    if(!values.every((v,i)=>v===key[i]))return
    fits++
    if(!best||expr.split(' ').length<best.split(' ').length)best=expr
  }
  for(let m=1;m<=15;m++){
    const idx=[1,2,4,8].indexOf(m)
    if(idx>=0){
      byMask[m].push({expr:'abcd'[idx],values:rows.map(r=>r[idx])})
      continue
    }
    for(let i=1;i<m;i++){
      if((m&i)!==i)continue
      const j=m^i
      for(const a of byMask[i])for(const b of byMask[j]){
        for(const op of ['+','-','*','min','max','ceildiv']){
          if(i>j&&op!=='-'&&op!=='ceildiv')continue
          const values=a.values.map((x,k)=>{
            const y=b.values[k]
            return op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:op==='min'?Math.min(x,y):
              op==='max'?Math.max(x,y):y>0?Math.ceil(x/y):NaN
          })
          if(!values.every(Number.isSafeInteger))continue
          const expr=a.expr+' '+b.expr+' '+op
          if(m!==15){byMask[m].push({values,expr});continue}
          for(const clamp of [false,true]){
            const output=clamp?values.map(v=>Math.max(0,v)):values
            const text=expr+(clamp?' 0 max':'')
            match(output,text)
            for(let col=0;col<4;col++){
              if(rows.some(row=>row[col]===0))continue
              match(output.map((v,k)=>Math.ceil(v/rows[k][col])),text+' '+'abcd'[col]+' ceildiv')
            }
          }
        }
      }
    }
  }
  return {best,tried,fits}
}

// Unlabelled numeric baseline. Retain the strongest supported disjoint
// groups, then shortest expression and earliest evidence mask. This
// comparator cannot read a request or assume a human-supplied grouping.
export function cluster(source:readonly (readonly [string,readonly number[],number])[]){
  const samples=source.map(([,row,y],id)=>({row,y,id})).filter(s=>s.row.length===4)
  if(samples.length>20)throw Error('Study limit')
  const candidates=new Map<number,string>()
  search(samples.map(x=>x.row),samples.map(x=>x.y),candidates)
  const rows=[...candidates].map(([mask,expr])=>{
    const support=samples.filter((_,i)=>mask&(1<<i))
    return {mask,expr,rows:support.map(x=>x.id),distinct:new Set(support.map(x=>x.row.join())).size}
  }).filter(x=>x.distinct>=3)
  rows.sort((a,b)=>b.distinct-a.distinct||a.expr.split(' ').length-b.expr.split(' ').length||a.mask-b.mask)
  let used=0
  return rows.filter(x=>{
    if(used&x.mask)return false
    used|=x.mask
    return true
  }).map(({rows,expr})=>({rows,expr}))
}

// Post hoc lexical control. Group same-width records with a path of
// pairwise matches, using the same 0.2 threshold as nearest routing.
export function wordsAndNumbers(source:readonly (readonly [string,readonly number[],number])[]){
  const words=source.map(([text])=>new Set(text.toLowerCase().match(/[a-z]{3,}/g)))
  const unseen=new Set(source.flatMap(([,args],i)=>args.length===4?[i]:[]))
  const found=[]
  for(const start of unseen){
    const rows=[start]
    unseen.delete(start)
    for(const i of rows){
      for(const j of unseen){
        const cosine=[...words[i]].filter(w=>words[j].has(w)).length/Math.sqrt(words[i].size*words[j].size)
        if(cosine>=0.2){rows.push(j);unseen.delete(j)}
      }
    }
    if(new Set(rows.map(i=>source[i][1].join())).size<3)continue
    rows.sort((a,b)=>a-b)
    const {best}=search(rows.map(i=>source[i][1]),rows.map(i=>source[i][2]))
    if(best)found.push({rows,expr:best})
  }
  return found
}

// Fixed before the final history. Prefer more disjoint fitting groups.
// Ties go to numeric search. No correctness labels participate.
export function combine(numeric:ReturnType<typeof cluster>,lexical:ReturnType<typeof wordsAndNumbers>){
  return lexical.length>numeric.length?lexical:numeric
}
