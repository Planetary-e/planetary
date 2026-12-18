// Invented owner-reviewed evidence. Times are integer days. Endpoints
// are exclusive. A question never carries the expected evidence or slot.
export type Fact={
  id:string,text:string,slot:string,value:string,owner:string,peer:string,
  start:number,end:number,recorded:number,until:number,expires:number,
  links:string[],sources:string[],revoked?:boolean
}
export type Request={text:string,day:number,known:number,now:number,owner:string,peer:string}
export type Probe={group:string,q:Request,want:string[],action:'use'|'ask'|'deny'}
export const request=(text:string,day=24,known=28):Request=>({text,day,known,now:30,owner:'self',peer:'private'})
export function fact(id:string,text:string,props:Partial<Fact>={}):Fact{
  return {id,text,owner:'self',peer:'private',slot:id,value:text,start:0,end:90,
    recorded:0,until:90,expires:60,links:[],sources:[],...props}
}

// Each thread has a changing assertion, a nearby distractor, a stable
// preference, a named connection, and independent facts about the connection.
const threads=[
  ['Where do I collect my cello?', 'I collect my cello at ', 'Birch Hall','Stone Lane','Elm Quay','Oak Gate',
    'I leave the violin at Birch Hall for repairs.', 'I need a padded strap for the cello.',
    'What would stop the instrument case hurting my shoulder?',
    'The luthier who services my cello is Olin.', 'Olin closes on Tuesdays.', 'Olin prefers email.',
    'Which day is my cello repairer unavailable?'],
  ['When do I irrigate the orchard?', 'I irrigate the orchard at ', 'dawn','noon','dusk','midnight',
    'I irrigate the greenhouse at dusk.', 'My apple trees require drip lines.',
    'How should I deliver water to the fruit trees?',
    'Leda supplies my orchard equipment.', 'Leda charges a deposit for tools.', 'Leda delivers on Thursday.',
    'What upfront payment does the supplier of my orchard equipment require?'],
  ['How many hours can I spend mentoring?', 'My mentoring limit is ', 'four hours','six hours','two hours','eight hours',
    'My teaching limit is four hours.', 'I prefer an agenda in advance for mentoring.',
    'What helps me prepare for coaching a student?',
    'I mentor through the Kestrel collective.', 'Kestrel meets upstairs.', 'Kestrel accepts applications in May.',
    'Where does the group I mentor with meet?'],
  ['¿Dónde se reúne mi club de lectura?', 'Mi club de lectura se reúne en ', 'la plaza','la escuela','el museo','la biblioteca',
    'El club de ajedrez se reúne en la plaza.', 'Prefiero novelas con letra grande.',
    '¿Qué facilita que pueda leer un libro sin forzar la vista?',
    'Mara organiza mi club de lectura.', 'Mara viaja los viernes.', 'Mara prefiere notas escritas.',
    '¿Cuándo viaja la organizadora de mi club de lectura?'],
  ['Which file format do I use for proofs?', 'I send design proofs as ', 'PDF','PNG','TIFF','JPEG',
    'I archive the final design as PDF.', 'My clients need text descriptions for images.',
    'Which accessibility feature do my clients want for pictures?',
    'I print my proofs with Indigo Studio.', 'Indigo requires a two-day lead time.', 'Indigo waives delivery charges.',
    'How much advance notice does my proof printer need?'],
  ['How do I travel to choir practice?', 'I travel to choir practice by ', 'bus','tram','bike','taxi',
    'I travel to swim practice by bus.', 'I need a seat near the aisle at rehearsals.',
    'Where should I sit so I can slip out during singing?',
    'Suri directs the choir I sing in.', 'Suri uses a shared calendar.', 'Suri takes leave in June.',
    'What scheduling tool does my choir director use?']
]
export function corpus(){
  const facts:Fact[]=[],probes:Probe[]=[]
  for(const [i,[question,prefix,a,b,c,d,near,preference,indirect,connection,detail,other,hop]] of threads.entries()){
    const id=(suffix:string)=>i+'-'+suffix
    const slot=id('rule')
    const add=(name:string,text:string,props:Partial<Fact>={})=>facts.push(fact(id(name),text,props))
    // At day 12 the owner reports a change effective on day 6. At
    // day 18 the owner corrects the value retroactively. A future
    // change is announced at 21. Another source disputes it at 26.
    const rule=(name:string,value:string,start:number,end:number,recorded:number,until:number)=>
      add(name,prefix+value+'.',{slot,value,start,end,recorded,until})
    rule('initial',a,0,90,1,12)
    rule('past',a,0,6,12,90)
    rule('reported',b,6,90,12,18)
    rule('corrected',c,6,90,18,21)
    rule('current',c,6,32,21,90)
    rule('future',d,32,90,21,90)
    rule('dispute',b,32,90,26,90)
    add('near',near)
    add('preference',preference)
    add('contact',connection,{links:[id('detail'),id('other')]})
    add('detail',detail,{links:[id('contact')]})
    add('other',other,{links:[id('contact')]})
    // Judgments are specified directly, independent of the interval predicate.
    const probe=(group:string,q:Request,names:string[],action:Probe['action']='use')=>
      probes.push({group,q,want:names.map(id),action})
    probe('as known',request(question,8,10),['initial'])
    probe('as known',request(question,8,12),['reported'])
    probe('correction',request(question,8,18),['corrected'])
    probe('retrospective',request(question,5,28),['past'])
    probe('retrospective',request(question,6,28),['current'])
    probe('scheduled',request(question,31,25),['current'])
    probe('scheduled',request(question,32,25),['future'])
    probe('conflict',request(question,32,26),['future','dispute'],'ask')
    probe('paraphrase',request(indirect),['preference'])
    probe('two sources',request(hop),['contact','detail'])
  }
  for(const text of ['What is the insurance premium on my cello?','Who owns the orchard land?',
    'How much do I charge for mentoring?','¿Cuántos socios tiene el club de lectura?',
    'What is the print studio street address?','How long is choir practice?'])
    probes.push({group:'unknown',q:request(text),want:[],action:'ask'})
  return {facts,probes}
}
