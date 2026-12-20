import { requireThat } from '../../src/policy.ts'
export const families=['availability','purchase','release','printing','audio','overflow','kits','packing'] as const
export type Family=typeof families[number]

// Trusted hand-written comparison. Kept out of both model jobs.
export function answer(family:Family,[a,b,c,d]:readonly number[]){
  if(family==='availability')return Math.max(0,Math.min(b,d)-Math.max(a,c))
  if(family==='purchase')return Math.max(0,b+Math.ceil((c-d)/a))
  if(family==='release')return Math.max(a+b+d,a+c+d)
  if(family==='printing')return Math.max(0,Math.floor((a*b-c+d-1)/d))
  if(family==='audio')return Math.max(0,a*d-b*d-c*d)
  if(family==='kits')return Math.min(a-b,c-d)
  if(family==='packing')return Math.floor((a+b-c+d-1)/d)
  return Math.max(0,a*b-(c-d))
}

export function holdout(family:Family,training:readonly (readonly number[])[]){
  let seed=10977+families.indexOf(family)
  function draw(n:number){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
  const seen=new Set(training.map(x=>x.join()))
  const rows:number[][]=[]
  for(let i=0;i<2000&&rows.length<128;i++){
    let args:number[]
    if(family==='availability'){
      const a=draw(1201),b=draw(240),c=Math.max(0,a+draw(481)-240)
      args=[a,a+b,c,Math.min(1440,c+draw(240))]
    }else if(family==='purchase'){
      const n=1+draw(50),price=draw(60),fee=draw(80)
      args=[n,price,fee,i%4?draw(180):price*n+fee+draw(4)]
    }else if(family==='release'){
      const b=draw(150)
      args=[draw(40),b,i%6?draw(150):b,draw(24)]
    }else if(family==='printing'){
      const a=1+draw(20),b=1+draw(40)
      args=[a,b,draw(a*b+50),1+draw(8)]
    }else if(family==='audio'){
      args=[draw(200),draw(75),draw(75),draw(12)]
    }else if(family==='kits'){
      const a=draw(80),c=draw(50)
      args=[a,draw(a+1),c,draw(c+1)]
    }else if(family==='packing'){
      const a=draw(50),b=draw(70)
      args=[a,b,draw(a+b+1),1+draw(15)]
    }else{
      const capacity=1+draw(1000)
      args=[draw(40),draw(30),capacity,draw(capacity+1)]
    }
    if(!seen.has(args.join())){seen.add(args.join());rows.push(args)}
  }
  requireThat(rows.length===128)
  return rows
}
