// Fresh synthetic save attempts. The old entries in each row are active in
// one scope. Indices designate what an owner needs to see, never permission.
type Attempt = [incoming:string, saved:string[], relevant:number[]]
export const changes:Attempt[]=[
  ['Set kiln pressure to 2.8 bar',['Set kiln pressure to 3.1 bar','Set kiln temperature to 880 degrees'],[0]],
  ['Never publish the rehearsal calendar',['Never publish the cast list','Publish the rehearsal calendar'],[1]],
  ['Sanitize blades after sharpening',['Sanitize blades before sharpening'],[0]],
  ['Keep receipts for 45 days',['Keep receipts for 30 days','Keep invoices for 45 days'],[0]],
  ['Backup verification before disk removal',['Disk removal before backup verification'],[0]],
  ['The cargo allowance is now 16 kg',['Cabin allowance is 8 kg','Cargo allowance is 12 kg'],[1]],
  ['No compartir mapas preliminares',['Compartir mapas preliminares'],[0]],
  ['Match submissions close at 17:30',['Match submissions close at 18:00'],[0]],
  ['Limit sensor polls to 40 per minute',['Limit sensor polls to 90 per minute','Limit camera polls to 40 per minute'],[0]],
  ['Ship via rail instead of coastal freight',['Ship via coastal freight'],[0]],
  ['At least 8 meters of cable',['At least 4 meters of cable','At most 12 meters of cable'],[0]],
  ['Excluir nombres del índice',['Incluir nombres del índice'],[0]],
  ['Turn off the hallway display',['Keep the hallway display running'],[0]],
  ['Review lab notes before filing',['Review lab notes after filing','Review lab notes before filing on Fridays'],[0]],
  ['Check the contributor’s evidence first',['Check my evidence first','Confirm the source twice'],[0]],
  ['No more than 22 swimmers per lane',['Maximum 26 swimmers per lane'],[0]],
  ['Never archive raw footage',['Always archive raw footage','Never archive edited footage'],[0]],
  ['The permit now expires in six weeks',['The permit expires in eight weeks'],[0]],
  ['We cannot release the tide log',['We can release the tide log'],[0]],
  ['Máximo 15 visitantes por grupo',['Máximo 20 visitantes por grupo'],[0]]
]
export const clarify:Attempt[]=[
  ['Do not rinse filters in winter',['Rinse filters'],[0]],
  ['Store resin for 7 days',['Store resin for 10 days in summer','Store resin for 14 days in winter'],[0,1]],
  ['Allow bicycle storage',['Avoid bicycle storage indoors','Avoid bicycle storage outside'],[0,1]],
  ['Staffing minimum 3 guides',['Staffing minimum 2 guides','Staffing minimum 4 guides'],[0,1]],
  ['The west entrance may be closed',['Use the west entrance'],[0]],
  ['Save 2 copies during migration',['Save 3 copies','Save 2 printouts'],[0]],
  ['Quizá ya no necesitamos intérprete',['Necesitamos intérprete'],[0]],
  ['Do not ship samples',['Ship samples if frozen','Ship samples if sealed'],[0,1]]
]
export const separate:Attempt[]=[
  ['Release the survey on Thursday',['Release the survey on Thursday'],[]],
  ['Max altitude 800 m',['Minimum altitude 300 m'],[]],
  ['Inspect bay 4 every morning',['Inspect bay 5 every morning'],[]],
  ['Rent 5 yellow tents',['Rent 8 green tents'],[]],
  ['Store glass plates for 4 days',['Store metal plates for 2 days'],[]],
  ['Use a 3 mm drill',['Use a 5 cm drill'],[]],
  ['Do not show names on the exports',['Show names on the dashboard'],[]],
  ['Never fax unsigned forms',['Do not fax unsigned forms'],[]],
  ['Prepare the slide deck after rehearsal',['Rehearsal before prepare the slide deck'],[]],
  ['No compartir resultados internos',['Compartir resultados públicos'],[]],
  ['At least 10 labor hours',['At most 18 labor hours'],[]],
  ['Finish coating before assembly',['Finish sanding before assembly'],[]],
  ['Measure runoff every 5 days',['Measure runoff every 5 days in spring'],[]],
  ['Permit temporary badges on Mondays',['Forbid temporary badges on Sundays'],[]],
  ['Three guests arrived at 11:15',['Three guests arrived at 10:30'],[]],
  ['Book room 405 for interviews',['Book room 201 for interviews'],[]],
  ['Use recycled paper',['Use recycled paper for agendas'],[]],
  ['Carry no more than 20 liters',['Carry at most 20 liters'],[]],
  ['Reserve 4 cells for the camera',['Reserve 6 cells for the monitor'],[]],
  ['The delivery arrived 2 hours late',['The delivery arrived 3 hours late'],[]]
]

// Separate confirmation after freezing the revised rules. Preserve misses.
export const confirmation:{changes:Attempt[],clarify:Attempt[],separate:Attempt[]}={
  changes:[
    ['Maximum 35 participants per session',['Maximum 16 participants per session','Maximum 35 sessions per year'],[0]],
    ['Do not copy the whole editorial board',['Copy the whole editorial board'],[0]],
    ['Move photo approval after color balancing',['Move photo approval before color balancing'],[0]],
    ['Minimum queue depth 128',['Minimum queue depth 64','Maximum queue depth 512'],[0]],
    ['Set incubation time to ten minutes',['Set incubation time to 8 minutes'],[0]],
    ['Use the stairwell instead of the service lift',['Use the service lift','Use the public lift'],[0]],
    ['The maintenance window ends at 06:45',['The maintenance window ends at 06:15'],[0]],
    ['Stop sending monthly surveys',['Send monthly surveys'],[0]],
    ['Suspend external moderation',['External moderation is compulsory'],[0]],
    ['El presupuesto es de 700 euros',['El presupuesto es de 950 euros'],[0]],
    ['Ningún ensayo con público',['Permitir público en los ensayos'],[0]],
    ['Track the package after dispatch',['Track the package before dispatch'],[0]],
    ['Reserve 11 seats on route 45',['Reserve 13 seats on route 45','Reserve 9 seats on route 50'],[0]],
    ['Run daily checks at dawn',['Run daily checks at dusk'],[0]],
    ['Include handwritten annotations',['Exclude handwritten annotations','Exclude printed annotations'],[0]],
    ['We need 25% spare capacity',['We need 10% spare capacity'],[0]]
  ],
  clarify:[
    ['Use the outdoor court only if dry',['Never use the outdoor court'],[0]],
    ['Store receipts for 12 months',['Store receipts for 24 months locally','Store receipts for 36 months abroad'],[0,1]],
    ['Prep can start earlier if volunteers agree',['Prep starts at noon'],[0]],
    ['No imprimir copias en verano',['Imprimir copias'],[0]],
    ['Delay the broadcast by 6 seconds',['Delay the broadcast by 8 seconds','Delay the broadcast by 2 seconds'],[0,1]],
    ['The assembly is now optional',['Everyone must attend assembly'],[0]],
    ['Permit guest uploads',['Disable guest uploads during peak hours','Disable guest uploads during maintenance'],[0,1]],
    ['Allow 20 passengers per ferry',['Allow 12 passengers per ferry in rough weather','Allow 15 passengers per coach'],[0]]
  ],
  separate:[
    ['Inspect gate 13 every morning',['Inspect gate 12 every morning'],[]],
    ['At most 90 images per catalog',['At least 25 images per catalog'],[]],
    ['The van took 55 minutes',['The van took 40 minutes'],[]],
    ['The printer jammed 4 times',['The printer jammed 2 times'],[]],
    ['Do not disclose phone numbers',['Do not disclose phone numbers'],[]],
    ['Line 3 closes at 14:00',['Line 7 closes at 15:00'],[]],
    ['Lower the east shade at 13:15',['Lower the west shade at 14:15'],[]],
    ['Apply the sealant before painting',['Apply the primer before painting'],[]],
    ['Seat 18 requested translation',['Seat 19 requested translation'],[]],
    ['Temperature measured 19 degrees',['Temperature measured 20 degrees'],[]],
    ['No usar fotos de menores',['Usar fotos de adultos'],[]],
    ['Use 2 m of ribbon',['Use 200 cm of ribbon'],[]],
    ['Deliver to station 9 on weekends',['Deliver to station 5 on weekends'],[]],
    ['Never leave the studio unlocked',['Do not leave the studio unlocked'],[]],
    ['Read the script after setup',['Setup before read the script'],[]],
    ['Pay 45 per hour for proofreading',['Pay 65 per hour for translation'],[]]
  ]
}
