// Private, synthetic diagnostic. No caller-supplied workspace or network.
import { startGemma,gemmaId } from '../src/qwen.ts'
import { objectiveJob,parseDraft } from '../src/objective/reasoning.ts'
import { ground } from '../src/objective/grounding.ts'

const inputs:[string,string[]][]=[
  ['Choose the space with the largest capacity. State the reason and figure.',[
    'Mallow centre. 212 places. EUR 700 fee.', 'Skylark club. 20 places. EUR 460 fee.',
    'Fern hall. 36 seats. EUR 900 fee.', 'Vine house. 82 seats. EUR 150 fee.']],
  ['Choose the cheapest workshop by fee alone. Quote its price.',[
    'Elm workshop. EUR 60 fee, 12 seats.', 'Iris workshop. EUR 25 fee, 9 seats.', 'Jade workshop. EUR 40 fee, 14 seats.']],
  ['Pick the shortest walking route. Give its distance and describe the tradeoff.',[
    'Mulberry trail. 12 km, no stairs.', 'Fallow path. 5 km, some stairs.', 'Wren lane. 7 km, no stairs.']],
  ['Choose the printer that can finish the job in the fewest days. Include the number.',[
    'Opal press. 9 days, EUR 330.', 'Crown studio. 6 days, EUR 370.', 'Tempo press. 10 days, EUR 175.']],
  ['Which storage offer has the most units? Give the number and the name.',[
    'Quartz store. 610 units.', 'Ruby store. 120 units.', 'Coral store. 50 units.', 'Glass store. 285 units.']],
  ['Choose the largest tank by volume. Explain the decision using its size.',[
    'Copper tank. 1800 litres.','Mica tank. 1400 litres.','Bronze tank. 610 litres.','Stone tank. 300 litres.']],
  ['Which class has the longest tutorial? Mention the duration.',[
    'Ochre class. 85 minutes of tutorial.', 'Owl class. 95 minutes of tutorial.', 'Coral class. 60 minutes of tutorial.']],
  ['Select the least expensive design. State the cost, or investigate if unclear.',[
    'Horizon design. EUR 30 per person.', 'Fen design. EUR 120 total.', 'Hawk design. EUR 45 per person.']]
]
const signal=AbortSignal.timeout(180000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const start=performance.now()
const engine=await startGemma(signal,usage)
console.log({model:gemmaId,startupMs:Math.round(performance.now()-start)})
try{
  for(const [i,[goal,context]] of inputs.entries()){
    const notes=context.map((text,j)=>({text,id:String(j),source:'example',state:'confirmed' as const,until:Date.now()+60000}))
    const raw=await engine.choose(objectiveJob({context,goal,criterion:''}),signal)
    let draft
    try{draft=parseDraft(raw,'')}catch{console.log({invalid:i+1});continue}
    const at=performance.now()
    const check=ground(draft,notes)
    console.log(JSON.stringify({case:i+1,draft,check,checkMs:+(performance.now()-at).toFixed(3)}))
  }
}finally{
  await engine.close()
  console.log({usage,elapsedMs:Math.round(performance.now()-start)})
}
