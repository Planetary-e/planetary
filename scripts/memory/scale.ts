import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'

// Storage microbenchmark only. Each subject has ten slots, each slot
// has five effective periods and two transaction versions per period.
export function scale(sizes=[100,1000,10000,100000,1000000]){
  const rows=[]
  for(const n of sizes){
    assert(Number.isSafeInteger(n)&&n>=100&&n<=1000000&&n%100===0)
    const db=new DatabaseSync(':memory:')
    try{
      const started=performance.now()
      db.exec(`PRAGMA temp_store=MEMORY;
        CREATE TABLE versions(subject INTEGER,slot INTEGER,v0 INTEGER,v1 INTEGER,t0 INTEGER,t1 INTEGER) STRICT;
        WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i+1<${n})
        INSERT INTO versions SELECT i/100,(i/10)%10,(i%10)/2,(i%10)/2+1,i%2,i%2+1 FROM seq;`)
      const indexed=performance.now()
      db.exec('CREATE INDEX by_subject ON versions(subject,slot,v0,t0)')
      const ready=performance.now()
      const query=(hint:string)=>db.prepare(`SELECT rowid FROM versions ${hint}
        WHERE subject=? AND slot=? AND v0<=? AND v1>? AND t0<=? AND t1>? ORDER BY rowid`)
      const scan=query('NOT INDEXED'),index=query('INDEXED BY by_subject')
      const byIndex:number[]=[],byScan:number[]=[]
      for(let i=0;i<34;i++){
        const s=(i*65537)%(n/100),k=i%10,v=i%5,t=(i>>1)%2
        for(const stmt of i%2?[scan,index]:[index,scan]){
          const start=performance.now()
          const hit=stmt.all(s,k,v,v,t,t)
          const us=(performance.now()-start)*1000
          assert.deepEqual(hit.map(r=>r.rowid),[100*s+10*k+2*v+t+1])
          if(i>=2)(stmt===scan?byScan:byIndex).push(us)
        }
      }
      const pct=(v:number[],p:number)=>+v.sort((a,b)=>a-b)[Math.ceil(p*v.length)-1].toFixed(2)
      const pages=Number(db.prepare('PRAGMA page_count').get()!.page_count)
      const size=Number(db.prepare('PRAGMA page_size').get()!.page_size)
      rows.push({rows:n,insertMs:Math.round(indexed-started),indexMs:Math.round(ready-indexed),
        dbKiB:pages*size/1024,scanP50us:pct(byScan,.50),scanP95us:pct(byScan,.95),
        indexP50us:pct(byIndex,.50),indexP95us:pct(byIndex,.95)})
    }finally{db.close()}
  }
  return rows
}
if(import.meta.main)console.table(scale())
