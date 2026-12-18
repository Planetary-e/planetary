// A local comparison of two or three explicitly stated, inclusive ranges.
// Never apply this to fragments of a longer answer or infer missing units.
export function statedOverlap(replies:string[]){
  if(replies.length<2||replies.length>3)return
  const values:{low:number,high:number,unit:string}[]=[]
  for(const reply of replies){
    const match=/^Between ([1-9][0-9]{0,6}) and ([1-9][0-9]{0,6}) ([a-zA-Z]{1,24}) inclusive\.$/u.exec(reply)
    if(!match||match[0]!==reply||Number(match[1])>Number(match[2]))return
    values.push({low:Number(match[1]),high:Number(match[2]),unit:match[3]})
  }
  const unit=values[0].unit
  if(!values.every(r=>r.unit===unit))return
  const first=Math.max(...values.map(r=>r.low)),second=Math.min(...values.map(r=>r.high))
  return first>second?{unit,overlap:null}:{unit,overlap:{first,second}}
}
