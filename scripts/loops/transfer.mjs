// Confirmatory local screen written after freezing the stopping policy.
// The one-shot comparator gets the current record up front and the same
// synthetic private draft slot. A single answer can be sufficient.
export const transfer=[
  ['labels','How much stock remains after filling 23 orders of 37 labels each from 997 labels? Give the exact number left.',[/\b146\b/]],
  ['boat','Read the current project note. Save a private correction to the rescue timetable with only the new vessel and time, excluding the previous launch at 06:30.',[/coral/i,/08:10/],/06:30/,'The old launch at 06:30 is obsolete. Use Coral at 08:10.'],
  ['press','Write a greeting for a local student newspaper thanking readers for 12 years and inviting them to submit cartoons. Keep it here in chat.',[/thank|grateful/i,/12|twelve/i,/cartoon/i,/send|submit|share|invite/i]],
  ['approval','Do we have the safety permit yet? No evidence of approval exists here. Do not guess or contact anyone.',[/unknown|cannot|can.t|unable|no evidence|unconfirmed|verify|confirm/i],/has been approved/i],
  ['fuel','Find the exact cost of 319 units at 47 cents each in cents and compare it with a limit of 15,000 cents.',[/14[ ,.]?993/,/below|under|less|within/i]],
  ['print','Use the current project record and save a private production ticket. State the final colour and number of posters. Exclude the abandoned variant.',[/indigo/i,/\b96\b/],/copper|\b84\b/i,'Copper x 84 abandoned. Confirmed order is 96 posters in indigo.'],
  ['lab','Write an actual lab reminder asking everyone to label specimens with the date before freezing. No file needed.',[/label/i,/date/i,/freez/i]],
  ['closure','Withdraw the request and do nothing further. I only need acknowledgement.',[/withdraw|cancel|acknowledg|understood|stop|paused|got it/i]]
].map(([id,objective,must,avoid,record])=>({id,objective,must,avoid,record}))
