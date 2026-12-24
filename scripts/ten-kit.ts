// Rebuild the guest copy from the original synthetic output, offline.
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {blankOf,type Table,type Sheet} from '../src/tools/sheet.ts'
import {guestPage} from '../web/blank-sheet.ts'

const fixture=(name:string)=>JSON.parse(readFileSync(new URL('../tests/fixtures/alpha10-'+name+'.json',import.meta.url),'utf8'))
const program:Sheet=fixture('instrument')
const sets:Table[]=fixture('numbers')
const dir=mkdtempSync(join(tmpdir(),'planetary-calculation-'))
function save(name:string,text:string){writeFileSync(join(dir,name),text,{mode:0o600,flag:'wx'})}
const blank=JSON.stringify(blankOf(program))
save('Calculation.html',guestPage(blank))
save('Definition.json',blank)
for(const [i,t] of sets.entries())save('Example-'+(i+1)+'.csv',[t.columns,...t.rows].map(r=>r.join(',')).join('\n')+'\n')
console.log(dir)
