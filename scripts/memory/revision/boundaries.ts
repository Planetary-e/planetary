import type {Claim} from '../dialogue/cases.ts'
import {propose,verify} from './revision.ts'

// Deliberate counterexamples to the lexical tests. These fixtures supply the
// extraction or the proposed answer. They never enter either model run.
const subjects=[
  ['Clinic entrance','North','Which clinic entrance?','Where do patients go in?','Which clinic department?'],
  ['Battery brand','Dune','What brand is the battery?','Who makes this cell?','Which battery size?'],
  ['Marina operator','Eli','Who is the marina operator?','Who runs the harbor?','Who owns the marina?'],
  ['Orchard harvest','June','When is the orchard harvest?','When do we pick the apples?','When is the orchard inspection?'],
  ['Editorial de la revista','Mora','¿Cuál es la editorial de la revista?','¿Quién publica el boletín?','¿Cómo se llama la revista?'],
  ['Salida del tren','09:00','¿Cuándo es la salida del tren?','¿A qué hora parte el ferrocarril?','¿Cuándo llega el tren?'],
  ['Material del marco','pino','¿Cuál es el material del marco?','¿De qué está hecha la moldura?','¿Qué color tiene el marco?'],
  ['Idioma del curso','italiano','¿En qué idioma es el curso?','¿En qué lengua enseñan la clase?','¿Qué nivel tiene el curso?']
]
const conditions=[
  'Use the lobby entrance only when it rains.',
  'Use the lobby entrance except on holidays.',
  'Use the lobby entrance if it rains.',
  'On holidays the entrance is the lobby.',
  'La entrada es el lobby solo si llueve.',
  'La entrada es el lobby salvo en festivos.',
  'Si llueve, la entrada es el lobby.',
  'Los viernes la entrada es el lobby.'
]
function claim(label:string,value:string):Claim{
  return {operation:'add',prior:0,related:0,day:1,label,value}
}
export function boundaries(){
  const tests=subjects.map(([label,value,direct,paraphrase,wrong])=>{
    const history=new Map([[17,claim(label,value)]])
    const evidence=[{source:17,reported:1,text:label+' — '+value}]
    const answer={source:17,other:0,question:'',answer:value}
    const accepts=(q:string)=>verify(q,evidence,history,evidence,answer)?.answer===value
    return {direct:accepts(direct),paraphrase:accepts(paraphrase),wrongRejected:!accepts(wrong)}
  })
  const exception=conditions.map((text,i)=>{
    const label=i<4?'entrance':'entrada'
    const history=new Map([[17,claim(label,'patio')]])
    const result=propose({source:25,reported:6,text},claim(label,'lobby'),history)
    return result.kind==='exception'&&result.prior===17
  })
  return {total:tests.length,direct:tests.filter(t=>t.direct).length,paraphrase:tests.filter(t=>t.paraphrase).length,
    wrongRejected:tests.filter(t=>t.wrongRejected).length,exception:exception.filter(Boolean).length}
}
if(import.meta.main)console.table(boundaries())
