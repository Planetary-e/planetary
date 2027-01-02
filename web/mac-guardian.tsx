import {computer} from './desktop.ts'
import {useState} from 'react'
import {parseCSV} from '../src/tools/sheet.ts'
import type {SheetAction} from '../src/eight/sheets.ts'

export function ReceiveTable({act,recovered}:{recovered?:string,act:(action:SheetAction)=>void}){
  const [open,show]=useState(false)
  const [file,select]=useState<File>(),[error,warn]=useState('')
  async function check(form:HTMLFormElement){
    const data=new FormData(form)
    const pin=String(data.get('pin')).trim()
    const csv=String(data.get('csv'))
    const expected=String(data.get('expected')).trim().split(/\r?\n/).map(line=>line.split(',').map(s=>s.trim()))
    if(!recovered&&(!file||!file.name.toLowerCase().endsWith('.json')||!file.size||file.size>10000))
      return warn('Choose a signed JSON file under 10 KB.')
    if(!recovered&&!/^[a-zA-Z0-9_-]{43}$/.test(pin))return warn('Ask the sender for the full signing code through a separate trusted channel.')
    try{parseCSV(csv)}catch{return warn('Use a header row and at least two rows of fictional numbers, separated by commas.')}
    if(!expected.every(row=>row.every(s=>s&&Number.isFinite(Number(s)))))return warn('Enter the result you expect for each output.')
    if(recovered)return act({kind:'testRecovered',id:recovered,csv,expected:expected.map(row=>row.map(Number))})
    if(!file)return
    try{
      const contents=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
      if(form.isConnected&&form.closest('dialog')?.open)act({kind:'receive',file:contents,pin,csv,expected:expected.map(row=>row.map(Number))})
    }catch{warn('Choose a readable signed JSON file.')}
  }
  return <details onToggle={e=>{show(e.currentTarget.open);select(undefined);warn('')}}>
    <summary>{recovered?'Test recovered formulas':'Check a signed tool'}</summary>
    {open&&<form className="sheet-entry" onSubmit={event=>{event.preventDefault();void check(event.currentTarget)}}>
      {!recovered&&<><small>Only blank table calculations work here. Never open an unfamiliar app or HTML attachment to get a tool.</small>
      <label>Signed table<input type="file" accept=".json" onChange={e=>{select(e.target.files?.[0]);warn('')}}/></label>
      <label>Sender’s signing code<input type="text" name="pin" autoComplete="off" spellCheck={false} required/></label>
      <small>Get the code separately from someone you know. A match checks the source. It cannot tell you if the calculation is right.</small></>}
      <label>Your own test CSV<textarea name="csv" spellCheck={false} rows={3} required placeholder={'units,price\n2,3\n5,7'}/></label>
      <label>Expected results<textarea name="expected" required rows={2} spellCheck={false} placeholder={'6,35\n41'}/></label>
      <small>Use two different fictional rows with known answers. Use one line per output, with all its values separated by commas. Use full precision. This check stays on this {computer}.</small>
      {error&&<small role="alert">{error}</small>}
      <button type="submit">Check before adding</button>
    </form>}
  </details>
}
