// EXP-018 first-round policy. Frozen for paired replay only.
import type { Memory } from '../src/understanding.ts'

export type Resolution = 'yes' | 'no' | 'unsure'
type Reason = 'scope' | 'context' | 'evidence'
export type FollowUp = { id: string, reason: Reason }
export type ReviewPlan = { suggested: string[], withheld: string[], question?: FollowUp }

const normalize = (text: string) => text.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('’', "'")

// These are reasons to ask, never proof that two statements have the same
// meaning. The classifier's negative label includes uncertainty as well.
const limits = /\b(?:except|only|unless|if|without|instead|usually|normally|sometimes|might|maybe|perhaps|but|different|another|other|no|not|never|don't|can't|just for|for now|this time|excepto|salvo|solo|solamente|si|sin|en vez|normalmente|a veces|puede que|quizas?|tal vez|pero|diferente|otr[oa]s?|nunca|esta vez|por ahora)\b/u
const attribution = /\b(?:he|she|they|her|his|their|someone|friend|colleague|sister|brother|daughter|son|client|coworker|told|said|wrote|ella|ellas|ellos|alguien|su|sus|amig[oa]|colega|compan(?:ero|era)|herman[oa]|hij[oa]|client[ea]|dijo|escribio)\b|[“”"«»]/u
const indirect = /\b(?:the same|as before|again|usual|that one|this one|that plan|what we|last time|as always|lo mismo|como antes|otra vez|de nuevo|habitual|como siempre|eso|aquello|la anterior|la ultima vez|ese plan|igual que)\b/u
const common = new Set(('would could should might about looking after before again place where which there these those wants prefer need please ' +
  'quiero prefiero necesito puede hacer gustaria tengo sobre cuando puedo gusta gustan buscar donde para antes siempre').split(' '))
function terms(text: string) {
  return new Set((text.match(/[\p{L}]{4,}/gu) ?? []).filter(term => !common.has(term)))
}

// Compare only the notes chosen by the owner. Ask at most one question.
// Withhold all unresolved candidates, even when a different note is clarified.
export function planReview(message: string, selected: Memory[], matches: string[], now: number): ReviewPlan {
  const suggested: string[] = [], withheld: string[] = []
  const questions: FollowUp[] = []
  const current = normalize(message)
  const words = terms(current)
  for (const note of selected) {
    if (note.paused || !(note.updated <= now && now < note.expires)) continue
    const saved = normalize(note.text)
    const overlap = [...terms(saved)].some(word => words.has(word))
    const matched = matches.includes(note.id)
    let reason: Reason | undefined
    if (current !== saved) {
      if ((matched || overlap) && (limits.test(current) || attribution.test(current) || limits.test(saved))) reason = 'scope'
      else if (indirect.test(current)) reason = 'context'
      else if (matched !== overlap) reason = 'evidence'
    }
    if (reason) {
      questions.push({ id: note.id, reason })
      withheld.push(note.id)
    } else if (matched) suggested.push(note.id)
  }
  const question = questions.find(q => q.reason === 'scope') ?? questions[0]
  return { suggested, withheld, question }
}

// Free text stays in the tab. Only a clear answer can affect this one
// message. A decision about applicability is never a command to save.
export function resolveAnswer(reply: string | null): Resolution {
  if (!reply || reply.length > 700 || /[\x00-\x1f¿?«»"“”\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(reply)) return 'unsure'
  const answer = reply.trim().toLowerCase().normalize('NFC').replaceAll('’', "'")
  const text = normalize(answer)
  if (/\b(?:maybe|perhaps|possibly|unsure|not sure|uncertain|depends?|might|if|unless|don't know|do not know|can't tell|rather not|no problem|no doubt|no idea|no hay problema|sin duda|no tengo claro|skip|said|says|wrote|told|quizas?|tal vez|puede que|depende|no se|no estoy segur[oa]|no sabria|no lo se|prefiero no|dijo|dice|escribio)\b/u.test(text)) return 'unsure'
  const yes = /^(?:yes|yeah|yep|absolutely|correct|sure|definitely|it applies|that applies|use it|it does|sí|claro|exacto|correcto|se aplica|aplica|vale)(?=$|[\s,.!;])/u.test(answer)
  const no = /^(?:no|nope|not this time|it doesn't|it does not|not here|leave it out|esta vez no|ahora no|aquí no|aqui no|descártala|descartala|no aplica)(?=$|[\s,.!;])/u.test(answer)
  if (yes && !/\b(?:no|not|never|don't|doesn't|can't|nunca|but|pero|except|salvo|excepto|si)\b/u.test(text.slice(answer.split(/[\s,.!;]/u)[0].length))) return 'yes'
  if (no && !/\b(?:yes|yeah|si|but|pero|except|salvo|excepto)\b/u.test(text)) return 'no'
  return 'unsure'
}
