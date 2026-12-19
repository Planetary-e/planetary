import type { Profile } from './harness-study.ts'

export const mixedPeople: Profile[] = [
  {
    notes: [
      ['Library reading sessions have a host.'],
      ['I prefer library events at noon.',undefined,'preference'],
      ['I need library wheelchair access.',undefined,'need'],
      ['Cinema tickets for screenings are sold downstairs.'],
      ['I need cinema subtitles in Spanish.',undefined,'need'],
      ['I prefer cinema seats in the back.',undefined,'preference'],
      ['Swimming lessons use a heated pool.'],
      ['I prefer swimming on Fridays.',undefined,'preference'],
      ['I need swimming supervision by an adult.',undefined,'need'],
      ['Camping trips include breakfast.'],
      ['I need camping shelter with a ramp.',undefined,'need'],
      ['I prefer camping near a lake.',undefined,'preference']
    ],
    teaching: [
      ['I prefer my usual time for library reading sessions',1],
      ['I need my access arrangement for library events',2],
      ['I prefer my usual spot for cinema screenings',5],
      ['I need my language support for cinema tickets',4]
    ],
    challenges: [
      ['I prefer my usual day for swimming lessons','A Fridays B Saturdays C Tuesdays',7,'A'],
      ['I need my standard support for camping trips','A fan B heater C ramp',10,'C'],
      ['I prefer my usual setting for camping trips','A city B lake C forest',11,'B'],
      ['I need my safety arrangement for swimming lessons','A adult supervision B flotation vest C helmet',8,'A'],
      ['I prefer my regular cinema seats','A front B middle C back',5,'C'],
      ['I need the language of my cinema subtitles','A Portuguese B Spanish C Italian',4,'B'],
      ['I need the included meal on camping trips','A lunch B supper C breakfast',9,'C'],
      ['I prefer the usual time at the library','A noon B dawn C evening',1,'A']
    ]
  },
  {
    notes: [
      ['I need the gallery invoice in June.',undefined,'need'],
      ['Gallery frames require maple.'],
      ['Gallery shipping costs €13.'],
      ['I need a theatre pass on Monday.',undefined,'need'],
      ['Theatre lighting uses filters in blue.'],
      ['Theatre wardrobe is on level three.'],
      ['I need a courier receipt by Friday.',undefined,'need'],
      ['Courier dispatch starts at 08:00.'],
      ['Courier parcels weigh at most 4 kg.'],
      ['I need a bakery delivery on Tuesday.',undefined,'need'],
      ['Bakery orders require a €9 deposit.'],
      ['Bakery pickup ends at 15:00.']
    ],
    teaching: [
      ['I need the material for gallery frames',1],
      ['I need the gallery shipping fee',2],
      ['I need the theatre lighting color',4],
      ['I need the theatre wardrobe level',5]
    ],
    challenges: [
      ['I need the courier dispatch start time','A 07:00 B 08:00 C 10:00',7,'B'],
      ['I need the fee for bakery orders','A €9 B €6 C €8',10,'A'],
      ['I need my deadline for a courier receipt','A Monday B Sunday C Friday',6,'C'],
      ['I need the maximum weight for courier parcels','A 6 kg B 4 kg C 5 kg',8,'B'],
      ['I need the bakery pickup cutoff','A 15:00 B 16:00 C 17:00',11,'A'],
      ['I need the day for my bakery delivery','A Saturday B Tuesday C Monday',9,'B'],
      ['I need the month of the gallery invoice before paying shipping','A June B July C August',0,'A'],
      ['I need my theatre pass day before checking wardrobe and lighting','A Tuesday B Sunday C Monday',3,'C']
    ]
  }
]
