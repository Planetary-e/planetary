// Fictional owner-approved offer wording, followed by direct, indirect,
// Spanish and underspecified openings. The last can be clarified to the first.
export const services=[
  ['bike', ['I fix bicycle punctures and replace inner tubes.','I patch flat bike tires.','Reparo pinchazos de bicicleta.'],
    ['Can you fix a puncture on my bicycle?','My back wheel keeps losing air after I ride.','¿Puedes reparar un pinchazo de bicicleta?','Help with my bike.']],
  ['cargo', ['I carry heavy boxes locally with a cargo bike.','I transport bulky parcels by bicycle.','Transporto cajas en bicicleta de carga.'],
    ['Can you carry heavy boxes on a cargo bike?','I need three cartons moved without a car.','¿Puedes llevar cajas en bicicleta de carga?','A bike and some boxes.']],
  ['room', ['I can open a wheelchair accessible meeting room.','I lend a step-free hall for community events.','Presto una sala de reuniones accesible.'],
    ['I need a wheelchair accessible meeting room.','Where could our club gather without any stairs?','Busco una sala de reuniones accesible.','Help with a venue.']],
  ['sound', ['I set up microphones and speakers for concerts.','I operate a sound system for live performances.','Instalo micrófonos y altavoces para conciertos.'],
    ['Set up microphones and speakers for a concert.','We need the back row to hear the band.','¿Puedes instalar micrófonos para un concierto?','Concert help.']],
  ['caption', ['I create Spanish subtitles for videos.','I caption short films in Spanish.','Hago subtítulos en español para vídeos.'],
    ['Create Spanish subtitles for a video clip.','Can you put the spoken words on screen in Spanish?','Necesito subtítulos en español para un vídeo.','Help with Spanish.']],
  ['interpret', ['I interpret spoken Spanish and English at meetings.','I translate live conversations between English and Spanish.','Ofrezco interpretación oral de inglés a español en reuniones.'],
    ['Interpret between English and Spanish at a meeting.','Can someone help two groups talk across the language barrier?','Busco interpretación oral de inglés a español.','Language support.']],
  ['print', ['I print flyers for neighborhood events.','I run off small batches of leaflets.','Imprimo folletos para eventos del barrio.'],
    ['Print flyers for a neighborhood event.','Can I get twenty paper copies of this announcement?','Necesito imprimir folletos para un evento.','A poster problem.']],
  ['design', ['I design posters and flyers for community events.','I lay out event announcements for print.','Diseño carteles para fiestas del barrio.'],
    ['Design a poster for a community event.','Could you arrange the words and pictures on our notice?','Necesito diseñar un cartel para una fiesta.','Something for a poster.']],
  ['sew', ['I mend torn clothing with a sewing machine.','I repair ripped seams in coats and trousers.','Arreglo ropa rota con máquina de coser.'],
    ['Mend a torn coat with a sewing machine.','Can someone close the split in my jacket sleeve?','Necesito arreglar una chaqueta rota.','My coat.']],
  ['tent', ['I lend folding canopies for market stalls.','I provide pop-up tents for outdoor events.','Presto carpas plegables para mercadillos.'],
    ['Lend a folding canopy for our market stall.','Could you keep our outdoor table out of the rain?','¿Puedes prestar una carpa para el mercadillo?','Market cover.']],
  ['garden', ['I provide seedlings for community vegetable gardens.','I share young tomato plants for allotments.','Comparto plantones para huertos urbanos.'],
    ['Provide seedlings for a community vegetable garden.','We need baby tomato plants for the raised beds.','Busco plantones para el huerto urbano.','Help with the garden.']],
  ['chairs', ['I lend folding chairs for neighborhood events.','I supply portable seating for gatherings.','Presto sillas plegables para reuniones.'],
    ['Lend folding chairs for a neighborhood event.','We need seats for visitors who cannot stand.','¿Puedes prestar sillas plegables?','Help with seating.']]
] as const

// The fictional requester specifies each part. No model is given the rubric.
export const projects=[
  ['Repair a punctured bicycle',[0]],['Move boxes to a swap meet',[1]],['Mend a coat',[8]],
  ['Caption a short film',[4]],['Get seedlings for the garden',[10]],['Print event notices',[6]],
  ['Run a bilingual meeting',[2,5]],['Set up a market stall',[9,1]],
  ['Open the seed exchange',[10,9]],['Produce a flyer',[7,6]],
  ['Host a concert',[2,3,11]],['Run an outdoor discussion',[9,11,5]]
] as const
export type Signals={revision:string,bits:number[][],ask:boolean[],calls:number,input:number,output:number}
export const code=(role:number,variant:number)=>role*4+variant
export const question=(index:number)=>services[Math.floor(index/4)][2][index%4]
export const offer=(index:number)=>services[Math.floor(index/3)][1][index%3]
