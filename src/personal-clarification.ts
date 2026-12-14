import { understand, type Memory, type Thought } from './understanding.ts'

export type Resolution = 'yes' | 'no' | 'unsure'
type Reason = 'scope' | 'context'
export type FollowUp = { id: string, reason: Reason }
export type ReviewPlan = { suggested: string[], withheld: string[], question?: FollowUp }

const normalize = (text: string) => text.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('’', "'")

// Look for a change of person or scope, or a reference that needs an
// antecedent. Word overlap alone can neither establish nor rule out a match.
const changed = /\b(?:except|unless|instead|maybe|perhaps|but|different|another|other|no longer|rather than|just for|for now|this time|excepto|salvo|en vez|puede que|quizas?|tal vez|pero|diferente|otr[oa]s?|ya no|en lugar|esta vez|por ahora)\b/u
const attribution = /\b(?:he|she|they|her|his|their|someone|friend|colleague|sister|brother|daughter|son|client|coworker|neighbou?r|partner|mother|father|parent|aunt|uncle|told|said|wrote|ella|ellas|ellos|alguien|su|sus|amig[oa]|colega|compan(?:ero|era)|herman[oa]|hij[oa]|client[ea]|vecin[oa]|pareja|madre|padre|ti[ao]|dijo|escribio)\b|[“”"«»]/u
const indirect = /\b(?:the same|as before|again|usual|that one|this one|that plan|what we|last time|as always|lo mismo|como antes|otra vez|de nuevo|habitual|como siempre|eso|aquello|la anterior|la ultima vez|ese plan|igual que)\b/u
const pointer = /\b(?:that|those|this|these|it|there|es[aeo]s?|est[aeo]s?|aquell[ao]s?|alli|ahi|lo de)\b/u
const application = /\b(?:it applies|that applies|use it|it does|keep it|still applies|still need|still want|still prefer|same one|same as|it is mine|it's mine|for me|es para mi|para mi|es mi[oa]|es el mismo|es la misma|es lo mismo|se aplica|aplica|sigue vigente|sigue valiendo|sigo necesitando|sigo queriendo|sigo prefiriendo)\b/u
const exclusion = /\b(?:not this time|it doesn't|it does not|not here|leave (?:this|that|it) out|forget|remove|delete|no longer|not for me|not mine|someone else|unrelated|different (?:one|case|person|project)|esta vez no|ahora no|aqui no|descartala|no aplica|no se aplica|no corresponde|ya no|no es para mi|no es mi[oa]|otra persona|otra cosa|otro caso|nada que ver|olvida|descarta|borra|elimina)\b/u

export function planReview(message: string, selected: Memory[], matches: string[], now: number): ReviewPlan {
  const suggested: string[] = [], withheld: string[] = []
  const questions: FollowUp[] = []
  const current = normalize(message)
  const elliptical = pointer.test(current) && current.split(/\s+/u).length <= 9
  for (const note of selected) {
    if (note.paused || !(note.updated <= now && now < note.expires)) continue
    const matched = matches.includes(note.id)
    let reason: Reason | undefined
    if (current !== normalize(note.text)) {
      if (matched && (changed.test(current) || attribution.test(current))) reason = 'scope'
      else if (indirect.test(current) || elliptical) reason = 'context'
    }
    if (reason) {
      questions.push({ id: note.id, reason })
      withheld.push(note.id)
    } else if (matched) suggested.push(note.id)
  }
  const question = questions.find(q => q.reason === 'scope') ?? questions[0]
  return { suggested, withheld, question }
}

const es = /[¿¡ñ]|\b(?:quiero|prefiero|necesito|objetivo|para|una?|con|sin|por|que|mi|este|esta|cuando|busco|como|puedo|puedes|me gusta|su|tengo|hacer|vamos)\b/iu

export function promptFor(message: string, note: Memory, reason: Reason) {
  const spanish = es.test(message) || es.test(note.text)
  const why = {
    scope: spanish ? 'Puede haber una excepción o un cambio de contexto.' : 'There may be an exception or a change of context.',
    context: spanish ? 'Me falta contexto.' : 'I may be missing some context.',
  }
  return { why: why[reason], question: spanish ? '¿Esta nota se aplica a tu último mensaje?' : 'Does this note apply to your last message?' }
}

// Free text stays in the tab. Only a clear answer can affect this one
// message. A decision about applicability is never a command to save.
export function resolveAnswer(reply: string | null): Resolution {
  if (!reply || reply.length > 700 || /[\x00-\x1f¿?«»"“”\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(reply)) return 'unsure'
  const answer = reply.trim().toLowerCase().normalize('NFC').replaceAll('’', "'")
  const text = normalize(answer)
  if (/\b(?:maybe|perhaps|possibly|unsure|not sure|uncertain|depends?|might|if|unless|don't know|do not know|can't tell|rather not|no problem|no doubt|no idea|i doubt|no hay problema|sin duda|no tengo claro|skip|said|says|wrote|told|quizas?|tal vez|puede que|depende|no se|no estoy segur[oa]|no sabria|no lo se|prefiero no|dudo|dijo|dice|escribio|but|pero|except|salvo|excepto)\b/u.test(text)) return 'unsure'
  const yes = /^(?:yes|yeah|yep|absolutely|correct|sure|definitely|sí|claro|exacto|correcto|vale)(?=$|[\s,.!;])/u.test(answer)
  const no = /^(?:no|nope)(?=$|[\s,.!;])/u.test(answer)
  const negative = exclusion.test(text)
  const positive = application.test(text)
  if (yes && (negative || /\b(?:no|not|never|don't|doesn't|can't|nunca|si)\b/u.test(text.slice(answer.split(/[\s,.!;]/u)[0].length)))) return 'unsure'
  if (no && /\b(?:yes|yeah|si)\b/u.test(text)) return 'unsure'
  if (negative || (no && !positive)) return 'no'
  if (no || /\b(?:no|not|never|don't|doesn't|can't|nunca|si)\b/u.test(yes ? text.slice(3) : text)) return 'unsure'
  if (yes || (positive && !attribution.test(text))) return 'yes'
  return 'unsure'
}

// A draft is shown only when the person asks to review a correction.
// Carry over a complete, unambiguous owner statement verbatim. Keep
// exceptions and uncertain wording visible for manual review instead
// of turning a fragment of a reply into a lasting rule.
export function correctionDraft(note: Memory, reply: string): Thought {
  const fallback = { kind: note.kind, text: '' }
  if (resolveAnswer(reply) === 'unsure') return fallback
  const phrase = reply.trim().replace(/^(?:yes|sí|no)[,.!]\s+/iu, '').replace(/[.!]+$/u, '')
  if (phrase.length > 240 || phrase === note.text ||
    /\b(?:forget|leave (?:this|that|it) out|remove|delete|olvida|descarta|borra|elimina)\b/u.test(normalize(phrase))) return fallback
  const suggestions = understand(phrase).suggestions
  return suggestions.length === 1 && suggestions[0].text === phrase ? suggestions[0] : fallback
}
