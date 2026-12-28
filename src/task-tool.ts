export const arithmetic='Use calculate only for two integers and a single operator (+ - * /), with exact integer result. For multi-step arithmetic show concise working in your answer. '

// The entire message must be one exact arithmetic expression. No model-generated
// operands, evaluation of arbitrary code or implicit rounding.
export function calculate(text:string){
  const match=/^¿?(?:(?:what is|calculate|cuánto es|calcula) )?(-?\d{1,12})\s*([+*×/−-])\s*(-?\d{1,12})[?]?$/iu.exec(text)
  if(!match)return
  const [,left,op,right]=match,a=BigInt(left),b=BigInt(right)
  if(op==='/'&&(!b||a%b!==0n))return
  const value=op==='+'?a+b:op==='*'||op==='×'?a*b:op==='/'?a/b:a-b
  return {route:'tool' as const,text:String(value),evidence:left+' '+op+' '+right}
}
