// Runs in the owner's tab. A suggestion is an extract, never an instruction.
export const kinds = ['goal', 'preference', 'need', 'knowledge'] as const
export type Topic = typeof kinds[number]
export type Thought = { kind: Topic, text: string }
export type Turn = { text: string, answering?: Topic }
export type Memory = Thought & {
  id: string, created: number, updated: number, expires: number,
  source: 'confirmed' | 'corrected', paused: boolean
}
export type Notebook = { revision: number, notes: Memory[] }
export type MemoryCommand =
  | { action: 'read' }
  | { action: 'remember', kind: Topic, text: string, hours: 1 | 24 | 168, approved: true }
  | { action: 'correct', id: string, kind: Topic, text: string, approved: true }
  | { action: 'forget' | 'pause' | 'resume', id: string }

const patterns: [Topic, RegExp][] = [
  ['preference', /^(?:i (?:prefer|like|love|avoid|dislike|(?:do not|don't) (?:like|prefer)|would rather)|i'd rather|my preference is|(?:yo )?(?:prefiero|me gustan?|evito|no (?:me gustan?|prefiero)))\s+/iu],
  ['need', /^(?:i (?:need|require|must|have to|cannot|can't|(?:do not|don't) need)|i'm looking for|i am looking for|(?:yo )?(?:necesito|busco|tengo que|me hace falta|no puedo|no necesito)|es imprescindible)\s+/iu],
  ['goal', /^(?:i (?:(?:do not |don't )?want|hope|plan|aim|intend|would like) to|i'd like to|my goal is|i'm trying to|i am trying to|(?:yo )?(?:no quiero|quiero|me gustaría|mi objetivo es|mi meta es|planeo|espero|quisiera))\s+/iu]
]
const spanish = /\b(?:quiero|prefiero|necesito|me gusta|mi objetivo|me gustaría|busco|quisiera|tengo que|puedo|objetivo|necesita|quiere|prefiere|para|una|es|con|evito|mi meta)\b|[¿¡ñ]/iu
const uncertain = /[¿?]|\b(?:maybe|perhaps|if|unless|might|said|says|told|quizás?|quizá|tal vez|si|dijo|dice|depende)\b/iu

function missing(thoughts: Thought[]) {
  return (['goal', 'need', 'preference'] as const).find(kind => !thoughts.some(t => t.kind === kind))
}

function nextQuestion(thoughts: Thought[], es: boolean) {
  const topic = missing(thoughts)
  if (topic === 'goal') return es ? '¿Qué quieres conseguir?' : 'What would you like to achieve?'
  if (topic === 'need') return es ? '¿Qué necesitas para conseguirlo?' : 'What do you need to make that happen?'
  if (topic === 'preference') return es ? '¿Cómo preferirías hacerlo?' : 'How would you prefer to do it?'
  return es ? '¿Qué primer paso quieres dar tú?' : 'Which first step would you like to take yourself?'
}

function extract(text: string, answering?: Topic) {
  const suggestions: (Thought & { inferred?: boolean })[] = []
  let unclear = false
  // Stop at quoted material, which can span several sentences. Only
  // separate clauses at explicit boundaries, never inside a negation.
  for (const sentence of text.split(/(?<=[.!?;])\s+|[\r\n]+/u)) {
    if (!sentence.trim()) continue
    if (/[“”"«»]|(?:^|\s)['‘]/u.test(sentence)) { unclear = true; break }
    if (/:\s*$/u.test(sentence) || /\b(?:wrote|writes|said|says|dijo|dice|escribió|escribe)\b/iu.test(sentence)) {
      unclear = true
      break
    }
    if (uncertain.test(sentence)) { unclear = true; continue }
    const parts = sentence.split(/(?:,\s*(?:(?:and|but|y|pero)\s+)?|\s+(?:and|but|y|pero)\s+)(?=(?:i |i['’]d |my goal |(?:yo )?(?:no )?(?:prefiero |necesito |quiero |busco |me gusta|puedo |mi objetivo )))/iu)
    for (const part of parts) {
      const words = part.trim().replace(/[.!;]+$/, '')
      const normalized = words.replaceAll('’', "'")
      const hit = patterns.find(([, re]) => re.test(normalized))
      if (!hit || !/\p{L}|\d/u.test(normalized.replace(hit[1], '')) || words.length > 240) {
        unclear = true
        continue
      }
      if (!suggestions.some(s => s.text === words)) suggestions.push({ kind: hit[0], text: words })
    }
  }
  // The prompt actually shown supplies the missing context. Never infer
  // a reply by recomputing a past prompt from today's saved notes.
  const short = text.trim().replace(/\.$/, '')
  if (answering && !suggestions.length && short.length <= 90 && !uncertain.test(short) &&
      /^(?:an? |un[ao]? |un[ao]s |por l[ao]s? |in the |on |los |las |to |para )[\p{L}\p{M}\d -]+$/iu.test(short) &&
      !/\b(?:he|she|they|ella|él|ellos|dice|dijo|wrote|escribe|escribió)\b/iu.test(short)) {
    suggestions.push({ kind: answering, text: short, inferred: true })
    unclear = false
  }
  return { suggestions, unclear }
}

function clarify(es: boolean) {
  return es ? '¿Qué parte es tuya y qué quieres que entienda de ella?' : 'Which part is yours, and what should I understand about it?'
}

export function understand(text: string) {
  const { suggestions, unclear } = extract(text)
  const es = spanish.test(text)
  return { suggestions, question: unclear ? clarify(es) : nextQuestion(suggestions, es) }
}

// Group related statements only to ask for clarification. A new statement
// never silently supersedes a confirmed one, even if it sounds more recent.
const themes = [
  /\b(?:morning[s]?|afternoon[s]?|evening[s]?|night[s]?|mañanas?|tardes?|noches?)\b/iu,
  /\b(?:remote|online|in person|presencial|remoto|en línea|en persona)\b/iu,
  /\b(?:access|stairs|accessible|step-free|acceso|escaleras|accesible|sin escalones)\b/iu,
  /\b(?:riverside|old town|north end)\b/iu,
  /\b(?:repair|fix|arreglar|reparar|reparación)\b/iu,
  /\b(?:garden|gardening|huerto|jardín)\b/iu
]

// Also recognize overlapping vocabulary outside the small topic list.
// Ignore first-person cues so that two unrelated goals do not match.
const ignore = new Set(('about after before could first other their there these those wants would prefer always never please ' +
  'quiero prefiero necesito puede hacer gustaría tengo trabajar cuando sobre también puedo gusta gustan para').split(' '))
export function topics(s: Thought) {
  const words = s.text.toLowerCase().replaceAll('’', "'")
  const body = patterns.reduce((v, [, re]) => v.replace(re, ''), words)
  const terms = new Set((body.match(/[\p{L}]{5,}/gu) ?? []).filter(w => !ignore.has(w)))
  themes.forEach((re, index) => { if (re.test(body)) terms.add('#' + index) })
  return terms
}

export function reflect(input: string | (string | Turn)[], notes: Memory[], now: number, confirmedHere?: ReadonlySet<string>) {
  const turns = (typeof input === 'string' ? [input] : input).map(t => typeof t === 'string' ? { text: t } : t)
  const es = turns.some(turn => spanish.test(turn.text))
  const observations = turns.map(t => extract(t.text, t.answering))
  const suggestions = [...new Map(observations.flatMap(t => t.suggestions).map(s => [s.text, s])).values()]
  const evidence = suggestions.map(s => ({ ...s, terms: topics(s) }))
  const related: Memory[] = []
  let review = false
  for (const note of notes) {
    if (note.paused || !(note.updated <= now && now < note.expires)) continue
    if (confirmedHere?.has(note.id)) {
      related.push(note)
      continue
    }
    const terms = topics(note)
    let relevant = false
    for (const s of evidence) {
      if (s.text.toLowerCase() === note.text.toLowerCase()) relevant = true
      else if ([...s.terms].some(term => terms.has(term))) {
        relevant = true
        if (note.kind === s.kind) review = true
      }
    }
    if (relevant) related.push(note)
  }
  const question = observations.at(-1)?.unclear ? clarify(es)
    : review ? (es ? '¿Se aplican ambas ideas o quieres corregir lo que recuerdo?'
      : 'Do both apply, or would you like to correct what I remember?')
    : nextQuestion([...suggestions, ...related], es)
  const asking = observations.at(-1)?.unclear || review ? undefined : missing([...suggestions, ...related])
  return { suggestions, related, question, asking }
}

// A conversational cue only. Preserve the whole statement including limits.
// Unrecognized experience can still be selected by its author.
export function capabilityCue(raw:string){
  const value=raw.trim().replace(/\s+/gu,' ')
  if(!value||value.length>240||uncertain.test(value)||/["“”«»]|\b(?:never|not|no|cannot|can't|can’t|nunca|jamás|pretend|imagine|imagina)\b/iu.test(value))return
  if(/^(?:I (?:can|know how to|have experience (?:with|in)|speciali[sz]e in|work as|help|volunteer|regularly|recently|[a-z]{3,}ed)|(?:yo )?(?:sé|puedo|trabajo como|me especializo en|tengo experiencia en|ayudo a))\s+/iu.test(value)
    && !/^I (?:need|wanted|wished|hoped|planned|asked|tried|failed|pretended|expected|needed|decided|learned about|started learning)\b/iu.test(value))return value
}
