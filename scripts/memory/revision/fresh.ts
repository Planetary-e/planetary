import type {episodes} from '../dialogue/cases.ts'

// Parallel form. First exposure for the frozen EXP-066 writer.
export const fresh:typeof episodes=[
  {
    turns:[
      'I back up the map archive to Juniper.',
      'For weather logs I use another drive called Heather.',
      'Our map archive curator is Nia.',
      'Nia wants all requests in writing.',
      'Since day 7 we have used Rowan for the map archive backups.',
      'I got the drive name wrong. Map archive backups went to Willow starting on day 7.',
      'Perhaps we will digitize the atlases. It is still an idea.',
      'Today the technician lists Poplar for the map archive backups. My records disagree and neither account is confirmed.'
    ],attribute:'Map archive backup drive',values:['Juniper','Rowan','Willow','Poplar'],from:7,
    distractor:['Weather log drive','Heather','Which drive stores the weather logs?'],
    connection:['Map archive curator','Nia','Nia request format','writing','How does the map archive curator want requests submitted?'],
    question:'Which drive takes the map archive backups?',missing:'How big is the map archive?',uncertain:'Did we decide to digitize the atlases?'
  },
  {
    turns:[
      'El ensayo de percusión empieza a las 18:30.',
      'En cambio el ensayo de cuerdas empieza a las 17:00.',
      'La directora de percusión es Eva.',
      'Eva viaja en tranvía.',
      'Desde el día 6 adelantamos el ensayo de percusión a las 16:00.',
      'Me confundí con la hora. Desde el día 6 el ensayo de percusión empieza a las 16:45.',
      'A lo mejor alquilamos un piano. No hay decisión todavía.',
      'Hoy el cartel pone las 19:00 para el ensayo de percusión. Contradice la agenda y no sé cuál es correcto.'
    ],attribute:'Inicio del ensayo de percusión',values:['18:30','16:00','16:45','19:00'],from:6,
    distractor:['Ensayo de cuerdas','17:00','¿A qué hora empieza el ensayo de cuerdas?'],
    connection:['Directora de percusión','Eva','Transporte de Eva','tranvía','¿En qué medio de transporte viaja la directora de percusión?'],
    question:'¿A qué hora empieza el ensayo de percusión?',missing:'¿Dónde es el ensayo de percusión?',uncertain:'¿Ya decidimos alquilar un piano?'
  },
  {
    turns:[
      'Our seed exchange uses violet envelopes.',
      'For the bulb exchange we use orange envelopes instead.',
      'The seed exchange treasurer is Amal.',
      'Amal works on Saturdays.',
      'We changed the seed exchange envelope color to silver on day 4.',
      'Correction. For the seed exchange the envelopes have actually been teal since day 4.',
      'We might add a raffle. Nobody has agreed yet.',
      'A volunteer says the seed exchange envelopes are white today. This conflicts with the order sheet. We cannot settle it yet.'
    ],attribute:'Seed exchange envelope color',values:['violet','silver','teal','white'],from:4,
    distractor:['Bulb exchange envelope color','orange','What color envelopes are used for the bulb exchange?'],
    connection:['Seed exchange treasurer','Amal','Amal work days','Saturdays','On which days does the seed exchange treasurer work?'],
    question:'What color are the seed exchange envelopes?',missing:'How many envelopes are in the seed exchange?',uncertain:'Have we committed to a raffle?'
  },
  {
    turns:[
      'La ruta del faro sale del Muelle Viejo.',
      'Para la ruta del bosque salimos de Campo Alto.',
      'La guía de la ruta del faro es Luz.',
      'Luz habla italiano.',
      'Desde el día 5 cambiamos la salida de la ruta del faro a Costa Clara.',
      'Rectifico el punto de salida de la ruta del faro. Desde el día 5 es Bahía Azul.',
      'Tal vez compremos prismáticos, pero no está decidido.',
      'El folleto anuncia que hoy la ruta del faro sale de Puerto Chico. No coincide con mi reserva y no sé a quién creer.'
    ],attribute:'Salida de la ruta del faro',values:['Muelle Viejo','Costa Clara','Bahía Azul','Puerto Chico'],from:5,
    distractor:['Salida de la ruta del bosque','Campo Alto','¿De dónde sale la ruta del bosque?'],
    connection:['Guía de la ruta del faro','Luz','Idioma de Luz','italiano','¿Qué idioma habla la guía de la ruta del faro?'],
    question:'¿De dónde sale la ruta del faro?',missing:'¿Cuánto dura la ruta del faro?',uncertain:'¿Se ha decidido comprar prismáticos?'
  }
]
