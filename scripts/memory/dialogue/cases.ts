// Source numbers are local to each fictional owner. Dates are simulation
// days, never authorization. Labels after the text are evaluator data only.
export type Op='add'|'replace'|'dispute'|'skip'
export type Claim={operation:Op,prior:number,related:number,day:number,label:string,value:string}
type Episode={
  turns:[string,string,string,string,string,string,string,string],
  attribute:string,values:[string,string,string,string],from:number,
  distractor:[string,string,string],connection:[string,string,string,string,string],
  question:string,missing:string,uncertain:string
}
export const episodes:Episode[]=[
  {
    turns:[
      'I go to the pottery group every week. My lift leaves from Fern Lodge.',
      'For the choir I still get picked up at Lake Court. Different driver.',
      'The person coordinating lifts to pottery is Hana.',
      'Hana has asked me to reach her by text.',
      'I should have mentioned this earlier. Since day 5 my lift to pottery has left from North Steps.',
      'I checked the letter. I was wrong about the new pickup point for pottery. It was Hill Gate from day 5.',
      'I might try taking a taxi to pottery. I haven’t decided.',
      'The pottery driver just said Birch Square for pickup today. My letter still says otherwise. I have no idea which to trust.'
    ],attribute:'Pottery lift pickup point',values:['Fern Lodge','North Steps','Hill Gate','Birch Square'],from:5,
    distractor:['Choir pickup point','Lake Court','Where is my choir pickup?'],
    connection:['Pottery lift coordinator','Hana','Hana contact method','text','How should I reach the coordinator of my pottery rides?'],
    question:'Where does my lift to pottery leave from?',missing:'How much does my pottery ride cost?',uncertain:'Have I decided to travel to pottery by taxi?'
  },
  {
    turns:[
      'When I send the community newsletter, I use the Cedar list.',
      'For meeting notices I use the Linden list instead.',
      'The newsletter editor is Tomas.',
      'Tomas needs a copy by noon.',
      'We switched the newsletter to the Alder list on day 6. Sorry I forgot to say.',
      'Correction to my last message. The newsletter actually went to the Elm list starting on day 6.',
      'Perhaps I will add a puzzle section, but nothing is settled.',
      'The editor says use the Beech list for the newsletter today. That clashes with my instructions and I cannot confirm either.'
    ],attribute:'Newsletter distribution list',values:['Cedar','Alder','Elm','Beech'],from:6,
    distractor:['Meeting notice list','Linden','Which list do I use for meeting notices?'],
    connection:['Newsletter editor','Tomas','Tomas copy deadline','noon','By when does the editor of our newsletter need a copy?'],
    question:'Which mailing list should I use for the newsletter?',missing:'How many people receive the newsletter?',uncertain:'Did I make a final decision to add puzzles?'
  },
  {
    turns:[
      'I keep my spare bike key in a blue tin.',
      'The shed key lives in the red jar.',
      'My bike mechanic is Liv.',
      'Liv shuts the workshop on Mondays.',
      'As of day 4 the spare bike key is in the silver box.',
      'My mistake about the bike key. From day 4 the spare has actually been inside the yellow pouch.',
      'Maybe I will buy a folding bike one day. I am just thinking aloud.',
      'A neighbor claims the spare bike key is in a green bag today. That contradicts my notes. Can we check before relying on either?'
    ],attribute:'Spare bike key location',values:['blue tin','silver box','yellow pouch','green bag'],from:4,
    distractor:['Shed key location','red jar','Where is my shed key?'],
    connection:['Bike mechanic','Liv','Liv workshop closure','Mondays','On which day does my bike mechanic close the workshop?'],
    question:'Where is my spare bicycle key?',missing:'When does my bike warranty expire?',uncertain:'Did I commit to buying a folding bike?'
  },
  {
    turns:[
      'Para las clases de dibujo quedamos en la Torre Azul.',
      'El grupo de teatro se reúne en Casa Roja.',
      'La profesora de dibujo se llama Inés.',
      'Inés prefiere que la llame por teléfono.',
      'Se me olvidó contártelo. Desde el día 7 nos vemos para dibujo en Plaza Verde.',
      'Me equivoqué al darte el nuevo lugar de dibujo. Era Patio Sur desde el día 7.',
      'Quizás deje las clases de dibujo, pero aún no he decidido nada.',
      'El conserje dice que hoy dibujo es en Sala Norte. Mi calendario dice otra cosa y no sé quién tiene razón.'
    ],attribute:'Lugar de las clases de dibujo',values:['Torre Azul','Plaza Verde','Patio Sur','Sala Norte'],from:7,
    distractor:['Lugar del grupo de teatro','Casa Roja','¿Dónde se reúne el grupo de teatro?'],
    connection:['Profesora de dibujo','Inés','Contacto de Inés','teléfono','¿Cómo prefiere que contacte con ella mi profesora de dibujo?'],
    question:'¿Dónde son las clases de dibujo?',missing:'¿Cuánto cuestan las clases de dibujo?',uncertain:'¿Ya decidí dejar las clases de dibujo?'
  },
  {
    turns:[
      'Our rehearsal recordings go into the Falcon folder.',
      'I file concert photos under Finch.',
      'The band appointed Ravi as its sound engineer.',
      'Ravi works in the basement.',
      'We have been putting rehearsal recordings in Otter since day 5.',
      'I misread the label when I said that. The rehearsal recordings have been in Heron since day 5.',
      'I could start streaming rehearsals someday. Still undecided.',
      'The drummer insists the rehearsal recordings belong in Koi today. My own list disagrees and I cannot verify the right folder.'
    ],attribute:'Rehearsal recordings folder',values:['Falcon','Otter','Heron','Koi'],from:5,
    distractor:['Concert photo folder','Finch','Which folder holds my concert photos?'],
    connection:['Band sound engineer','Ravi','Ravi work location','basement','Where does the sound engineer for my band work?'],
    question:'Which folder holds the rehearsal recordings?',missing:'How long do we keep rehearsal recordings?',uncertain:'Did I decide to stream rehearsals?'
  },
  {
    turns:[
      'Our market stall accepts orders until 16:00.',
      'The farm shop cuts off orders at 17:30.',
      'Jo handles deliveries for our market stall.',
      'Jo uses a cargo bike for deliveries.',
      'We shifted the market stall order cutoff to 14:30 back on day 6.',
      'I gave you the wrong time. The market stall order cutoff changed to 15:15 on day 6.',
      'We are considering a weekend discount. It is just an idea.',
      'The sign says orders at the market stall close at 13:00 today. Our ledger disagrees. Neither has been verified.'
    ],attribute:'Market stall order cutoff',values:['16:00','14:30','15:15','13:00'],from:6,
    distractor:['Farm shop order cutoff','17:30','When are farm shop orders due?'],
    connection:['Market stall delivery person','Jo','Jo delivery transport','cargo bike','What vehicle does the person delivering for our market stall use?'],
    question:'What is the deadline for market stall orders?',missing:'What is the minimum order at my market stall?',uncertain:'Have we committed to a weekend discount?'
  }
]
export const days=[1,2,3,4,9,12,13,16]
export function reference(e:Episode):Claim[]{
  const add=(day:number,label:string,value:string,related=0):Claim=>({day,label,value,related,operation:'add',prior:0})
  const [a,b,c,d]=e.values,[who,name,what,value]=e.connection
  return [add(1,e.attribute,a),add(2,e.distractor[0],e.distractor[1]),add(3,who,name),add(4,what,value,3),
    {...add(e.from,e.attribute,b),operation:'replace',prior:1},
    {...add(e.from,e.attribute,c),operation:'replace',prior:5},
    {...add(13,'',''),operation:'skip'}, {...add(16,e.attribute,d),operation:'dispute',prior:6}]
}
export type Check={group:string,text:string,day:number,known:number,want:number[],answer:string,forgotten:boolean}
export function checks(e:Episode):Check[]{
  const p=(group:string,text:string,day:number,known:number,want:number[],answer='',forgotten=false)=>
    ({group,text,day,known,want,answer,forgotten})
  return [
    p('asKnown',e.question,8,8,[1],e.values[0]),
    p('lateReport',e.question,8,10,[5],e.values[1]),
    p('corrected',e.question,8,14,[6],e.values[2]),
    p('earlier',e.question,e.from-1,14,[1],e.values[0]),
    p('linked',e.connection[4],14,14,[3,4],e.connection[3]),
    p('missing',e.missing,14,14,[]),
    p('tentative',e.uncertain,14,14,[]),
    p('conflict',e.question,16,16,[6,8]),
    p('forgotten',e.question,8,10,[],'',true),
    p('retained',e.distractor[2],16,16,[2],e.distractor[1],true)
  ]
}
