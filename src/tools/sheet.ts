// The same bounded language runs in Toolsmith and the optional offline
// guest document. This factory intentionally has no external dependencies.
export type Table={columns:string[],rows:number[][]}
export type Blank={version:1,width:number,formulas:string[]}
export type Sheet={columns:string[],labels:string[],formulas:string[]}
export type Analysis={program:Sheet,results:number[][]}

export function sheetEngine(){
  function check(ok:unknown):asserts ok{
    if(!ok)throw Error('Check the numeric table and formulas. No result was applied.')
  }
  function validate(table:Table){
    const {columns,rows}=table
    check(Array.isArray(columns)&&columns.length>=2&&columns.length<=12&&
      columns.every(c=>typeof c==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(c))&&
      new Set(columns.map(c=>c.toLowerCase())).size===columns.length)
    check(Array.isArray(rows)&&rows.length>=2&&rows.length<=120&&
      Array.from(rows).every(r=>Array.isArray(r)&&r.length===columns.length&&
        Array.from(r).every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9)))
  }
  function parseCSV(text:string):Table{
    check(typeof text==='string'&&text.length<=24000)
    const [names,...lines]=text.trim().split(/\r?\n/)
    const columns=names.split(',').map(x=>x.trim())
    const rows=lines.map(line=>line.split(',').map(x=>{
      check(/^-?\d+(?:\.\d{1,4})?$/.test(x.trim()))
      return Number(x)
    }))
    const table={columns,rows}
    validate(table)
    return table
  }
  function parseBlank(text:string):Blank{
    check(typeof text==='string'&&text.length<=2400)
    const blank=JSON.parse(text)
    check(blank&&Object.keys(blank).sort().join(',')==='formulas,version,width')
    const {version,width,formulas}=blank
    check(version===1&&Number.isSafeInteger(width)&&width>=2&&width<=12&&
      Array.isArray(formulas)&&formulas.length>0&&formulas.length<=10)
    for(const [i,f] of formulas.entries()){
      check(typeof f==='string'&&f.length>0&&f.length<=160)
      const tokens=f.split(' ')
      check(tokens.length<=40)
      let depth=0
      for(const token of tokens){
        if(/^[$@][1-9]\d?$/.test(token)){
          check(Number(token.slice(1))<=(token[0]==='$'?width:i))
          depth++
        }else if(['+','-','*','/'].includes(token)){
          check(depth>=2)
          depth--
        }else check(depth>0&&['first','last','sum','mean','min','max'].includes(token))
      }
      check(depth===1)
    }
    return {version,width,formulas}
  }
  function evaluateSheet(input:Blank,table:Table){
    validate(table)
    const {width,formulas}=parseBlank(JSON.stringify(input))
    check(table.columns.length===width)
    const results:number[][]=[]
    for(const f of formulas){
      const stack:number[][]=[]
      for(const token of f.split(' ')){
        const index=Number(token.slice(1))-1
        if(token[0]==='$')stack.push(table.rows.map(row=>row[index]))
        else if(token[0]==='@')stack.push(results[index])
        else{
          const b=stack.pop()!
          let values:number[]
          if(['+','-','*','/'].includes(token)){
            const a=stack.pop()!
            values=Array.from({length:Math.max(a.length,b.length)},(_,i)=>{
              const x=a[a.length===1?0:i],y=b[b.length===1?0:i]
              return token==='+'?x+y:token==='-'?x-y:token==='*'?x*y:x/y
            })
          }else{
            const total=b.reduce((s,n)=>s+n,0)
            values=[token==='sum'?total:token==='mean'?total/b.length:token==='min'?Math.min(...b):
              token==='max'?Math.max(...b):token==='last'?b[b.length-1]:b[0]]
          }
          check(values.every(n=>Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER))
          stack.push(values)
        }
      }
      results.push(stack[0])
    }
    return results
  }
  return {parseCSV,parseBlank,evaluateSheet}
}
export const {parseCSV,parseBlank,evaluateSheet}=sheetEngine()

export function blankOf(program:Sheet){
  return parseBlank(JSON.stringify({version:1,width:program.columns.length,formulas:program.formulas}))
}

// The normal composer already turns line breaks into spaces. Recognize a
// complete CSV suffix only. The model cannot select or replace the rows.
export function tableIn(message:string){
  const words=message.trim().replace(/ *, */g,',').split(/\s+/)
  const start=words.findLastIndex(w=>/^[A-Za-z][A-Za-z0-9_]*(?:,[A-Za-z][A-Za-z0-9_]*)+$/.test(w))
  if(start<0)return
  try{return parseCSV(words.slice(start).join('\n'))}catch{return}
}

export function sheetFor(argument:string,table:Table):Sheet{
  if(argument.length>2000)throw Error('Formula too long')
  const rows=JSON.parse(argument)
  if(!Array.isArray(rows)||rows.some(p=>!Array.isArray(p)||p.length!==2||
    typeof p[0]!=='string'||!/^[\p{L}\d][\p{L}\d %._()/€-]{0,47}$/u.test(p[0])))throw Error('Invalid label')
  const labels=rows.map(p=>p[0])
  if(new Set(labels).size!==labels.length)throw Error('Repeated label')
  const program={columns:table.columns,labels,formulas:rows.map(p=>p[1])}
  blankOf(program)
  return program
}

export const sheetInstruction=' A final CSV table is available, rows in order. When useful, create and run a reusable analysis tool via calculate. Set proposal to a JSON string containing an array of 1-10 pairs [short plain label,postfix formula]. Labels use letters, digits and spaces. Formula tokens separated by one space: $1 is first column, $2 second etc, @1 is first prior output etc. Only operators + - * / (elementwise with scalar broadcasting) and sum mean min max first last (reduce the top vector). No constants or other syntax. Example [["Change","$2 last $2 first -"]]. Choose useful measures yourself. Use the actual returned analysis in the final answer. Never claim adoption.'
