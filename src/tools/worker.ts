import {evaluateSheet} from './sheet.ts'
import {classify} from './follow-program.ts'
import { parentPort, workerData } from 'node:worker_threads'
import { interpret, parseProgram, scalar } from './program.ts'
import { validate, type Plan } from './contract.ts'

// The worker loads only the fixed interpreter. Program text is never
// compiled as JavaScript. No owner record, key, credential or endpoint.
if(Object.hasOwn(workerData,'sheet')){
  parentPort!.postMessage(evaluateSheet(workerData.sheet,workerData.table))
}else if(Object.hasOwn(workerData,'cases')){
  parentPort!.postMessage(classify(workerData.cases,workerData.inputs))
}else if(Object.hasOwn(workerData,'expression')){
  parentPort!.postMessage(scalar(workerData.expression,workerData.rows))
}else{
  const {program,plans,revision}=workerData
  const p=parseProgram(program)
  const answer=plans.map((plan:Plan)=>{
    validate({goal:p.goal,plan,reserve:0})
    return interpret(p,plan,revision)
  })
  parentPort!.postMessage(answer)
}
