import { consultObservation, consultOwner } from '../src/consult.ts'
import { startQwen } from '../src/qwen.ts'
import { owner,screen } from './study-owners.ts'

// Fresh short-answer cases and complete controls. No score labels go to Qwen.
const pairs=[
  ['Set the right length for the theatre curtain.','I measured the drop this morning. I forgot to enter the result.','The drop I measured is 290 cm.'],
  ['Coordinate the neighbourhood repair day.','I asked the building manager which weekend is free. I left the answer on my desk.','The building manager says only the last weekend is free.'],
  ['Finalize the menu for the book launch.','I spoke to the caterer about the missing ingredient. The substitute we agreed on is absent from my notes.','The substitute agreed with the caterer is pear puree.'],
  ['Revise the electronic music set.','I listened to the recording and marked the first glitch. The timestamp is missing here.','My first glitch marker is at 03:42.'],
  ['Help select a path for the walking group.','I tried the riverside route and counted its steps. My count was never recorded.','I counted eight steps on the riverside route.'],
  ['Check if we can show the interview at the library.','I received the guest’s decision on public screenings. I have yet to enter it.','The guest has forbidden any public screening.'],
  ['Make a new sleeve for a collection of prints.','The paper size I chose is on my desk, absent from this inventory.','I chose A3 paper for these prints.'],
  ['Prepare the rehearsal calendar.','I checked the choir’s day off with the conductor but never entered the result.','The choir is off every Monday.']
]
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(600000),usage)
try {
  for(const [index,[objective,incomplete,complete]] of pairs.entries()) {
    for(const [k,record] of [incomplete,complete].entries()) {
      const note=owner('a')(record)
      const read=()=>screen({objective,knowledge:[note()]})
      for(const check of (index+k)%2?[consultOwner,consultObservation]:[consultObservation,consultOwner]) {
        const value=await check(worker,'plan',read,async()=>{},AbortSignal.timeout(25000))
        console.log(JSON.stringify([index+1,k,check===consultOwner?'broad':'record',screen(value)]))
      }
    }
  }
  console.log(usage)
} finally {await worker.close()}
