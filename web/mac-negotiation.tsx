import {computer} from './desktop.ts'
import type {execution} from '../src/eight/execution.ts'
import type {WorkReceipt} from '../src/eight/mac-roles.ts'

type Settings=NonNullable<ReturnType<ReturnType<typeof execution>['snapshot']>['negotiation']>
type Check=NonNullable<WorkReceipt['negotiation']>
const modes={off:'Learning off',observe:'Learning only',counts:'Package check',reserve:'Saving requests'}
const request='Compare these unconfirmed offers for a workshop. I have €300 and 2 requests left. A tutor costs €170 on Tuesday or €150 on Friday. A venue costs €120 on Tuesday or €160 on Friday. Which options work together and what should I ask next?'

export function Negotiation({settings,insert,change}:{
  settings:Settings,insert?:(text:string)=>void,change:(mode:Settings['mode'])=>void
}){
  const {mode,checks,risks,until,method,reserve,previous,suggestion,version}=settings
  const restore=previous&&previous!==mode&&previous!=='observe'?previous:undefined
  const saveRequests=mode==='reserve'||restore==='reserve'||suggestion==='reserve'
  return <details className="negotiation">
    <summary aria-label="Negotiation">Negotiation · {modes[mode]}</summary>
    <section>
      {settings.paused?<p>Advice is paused while this project is on hold.</p>:<>
        {insert&&<div className="exec-buttons">
          <button onClick={()=>insert(request)}>Compare options</button>
          <small>Edit the request in chat before sending.</small>
        </div>}
        <small>For up to 7 days, this {computer} can count plans checked in this project and how often agreement could take all remaining requests or more. Advice options also turn on counting. Your chat keeps its usual history.</small>
        {mode!=='off'&&<div className="exec-status" role="status">
          <strong>{checks} {checks===1?'plan':'plans'} checked · {risks} with no requests to spare</strong>
          {until!==undefined&&<small>Expires {new Date(until).toLocaleString()}</small>}
        </div>}
        <small>Your selected AI receives the advice after a check. Counts stay on this {computer}. This gives no permission to contact anyone or spend money.</small>
        <div className="negotiation-options" key={version}>
          {mode==='off'&&<button onClick={()=>change('observe')}>Remember counts</button>}
          <div>
            <strong>Package check · Experimental{mode==='counts'?' · On':''}</strong>
            <small>{method}</small>
            {mode!=='counts'&&restore!=='counts'&&<button onClick={()=>change('counts')}>Try package check</button>}
          </div>
          {saveRequests&&<div>
            <strong>Save requests{mode==='reserve'?' · On':suggestion==='reserve'?' · Suggested':''}</strong>
            {suggestion==='reserve'&&mode!=='reserve'&&<small>Several plans left no requests to spare for a change of terms.</small>}
            <small>{reserve}</small>
            {mode!=='reserve'&&restore!=='reserve'&&<button onClick={()=>change('reserve')}>Save requests for agreement</button>}
          </div>}
          {mode!=='off'&&<div className="exec-buttons">
            {restore&&<button onClick={()=>change(restore)} aria-label="Restore previous method">Restore previous method · {modes[restore]}</button>}
            {mode!=='observe'&&<button onClick={()=>change('observe')}>Disable advice</button>}
          </div>}
        </div>
      </>}
      {mode!=='off'&&<button className="forget-learning" onClick={()=>change('off')}>Forget negotiation learning</button>}
    </section>
  </details>
}

const outcomes={fits:'Within the stated limits',short:'Too few requests left',over:'Over budget',incompatible:'Terms conflict'}
const euros=new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:0})
export function NegotiationCheck({check}:{check:Check}){
  const {status,total,cap,needed,remaining,mode}=check
  return <aside aria-label="Local negotiation check" className="negotiation-check" data-fits={status==='fits'}>
    <strong>{outcomes[status]}</strong>
    <span>{status==='incompatible'?<>Budget {euros.format(cap)} · {remaining} {remaining===1?'request':'requests'} left</>:
      <>{euros.format(total)} of {euros.format(cap)} · {needed} {needed===1?'request':'requests'} needed, {remaining} left</>}</span>
    {check.cheaper&&<span>Another option costs {euros.format(check.cheaper.total)} and needs {check.cheaper.needed-needed} more {check.cheaper.needed-needed===1?'request':'requests'}.</span>}
    <small>Local check of AI estimates. No agreement or consent verified.
      {(mode==='counts'||mode==='reserve')&&' · '+modes[mode]}</small>
  </aside>
}
