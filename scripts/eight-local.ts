// Deliberate, single-example offline checks. Never probes provider accounts.
import {inspectDevice} from '../src/eight/device.ts'
import {grade,probe} from '../src/eight/qualification.ts'
import {localAssistance} from '../src/qwen.ts'
import {requireThat} from '../src/policy.ts'

const [model,phase]=process.argv.slice(2)
requireThat((phase==='onboarding'||phase==='heldout')&&inspectDevice('.').local.includes(model),
  'Choose an installed gemma or qwen and an onboarding or heldout planning check.')
const start=Date.now()
const {text,input,output}=await localAssistance(model,probe('planning',phase),AbortSignal.timeout(60000))
console.log(JSON.stringify({model,phase,input,output,ms:Date.now()-start,...grade('planning',text,phase)}))
