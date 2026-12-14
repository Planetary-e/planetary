// Local, short-lived derivatives of approved English descriptions. This is
// relevance evidence only. Consent and publication lifetime are checked elsewhere.
const numberWords = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen ' +
  'fifteen sixteen seventeen eighteen nineteen twenty').split(' ')
const tens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const numbers = new Map(numberWords.map((word, i) => [word, i]))
for (const [i, word] of tens.entries()) numbers.set(word, (i + 2) * 10)
const numeral = new RegExp('\\b(' + [...numbers.keys()].join('|') + ')(?: (' + numberWords.slice(1, 10).join('|') + '))?\\b', 'g')

function normalized(text: string) {
  return text.toLowerCase().replaceAll('’', "'").replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1 to ').replace(/[-‐‑]/g, ' ')
    .replace(numeral, (original, word, extra) => {
      const n = numbers.get(word)!
      if (extra && n < 20) return original
      return String(n + (numbers.get(extra) ?? 0))
    })
    .replace(/\b(\d+) hundred(?: (?:and )?(\d+))?\b/g, (_, h, tail) => String(+h * 100 + +(tail ?? 0)))
    .replace(/\bnever (?:learned|tried|played|used|attended)\b/g, 'beginner')
    .replace(/\bnot only\b/g, '').replace(/\bno (?:more|greater) than\b/g, 'up to')
}

const stop = new Set(('the and for but can you with need needs looking someone somebody this that these those your ' +
  'they our from only are have will into want help would could about their who how take new work there any ' +
  'like please also some just really using able get make offer provide other has does must should ' +
  'which through while without rather than not don won never cannot anything something already anyone somebody ' +
  'very include including use even give enough available happy').split(' '))
const concepts = [
  'lesson lessons teaching teach taught teaches tuition class classes training instruction instructor coaching coach tutor tutoring',
  'rental rent renting borrow borrowing lend lending loan',
  'beginner beginners introductory basic basics novice novices',
  'children child kids kid',
  'teen teens teenagers teenager',
  'remote remotely online virtual virtually',
  'collect pickup collection',
  'deliver delivery delivering',
  'colour color colours colors',
  'organize organise organizes organizing organising',
  'edit editing editor edits',
  'repair repairs repairing fix fixing',
  'design designing designer designs',
  'print prints printing printed',
  'copy copies',
  'person people participants attendees guests',
  'photograph photographs picture pictures photos photo'
]
const aliases = new Map<string, string>()
for (const group of concepts) {
  const words = group.split(' ')
  for (const word of words) aliases.set(word, words[0])
}
function terms(text: string) {
  const words = new Set<string>()
  for (const raw of text.replace(/\bin person\b/g, '').match(/[\p{L}]{3,}/gu) ?? []) {
    if (stop.has(raw)) continue
    const stem = aliases.get(raw) ?? raw.replace(/ies$/, 'y').replace(/(?<!s)s$/, '').replace(/(.{4})(ing|ed)$/, '$1')
    if (!stop.has(stem)) words.add(stem)
  }
  return words
}

const negation = /\b(?:cannot|can't|won't|don't|doesn't|unable to|never|must not|strictly no|under no circumstances|not|no|except|excluding|without|rather than|instead of|do not|avoid)\b/
function clauses(text: string) {
  const positive: string[] = [], negative: string[] = []
  for (const clause of text.split(/[.!?;]|\b(?:but|however|although)\b|,\s*(?=(?:i|we|you|they|please|can|with|including)\b)/)) {
    // A completed or self-provided task isn't being requested from the offer.
    if (/\b(?:already (?:done|finished|provided)|isn't needed|not needed|aren't included|isn't included|won't (?:do|work|fit))\b/.test(clause)) {
      negative.push(clause)
      continue
    }
    const cut = clause.search(negation)
    if (cut < 0) positive.push(clause)
    else {
      positive.push(clause.slice(0, cut))
      negative.push(clause.slice(cut))
    }
  }
  return { yes: positive.join(' '), negatives: negative }
}

const dimensions = [
  [/\b(?:online|remote(?:ly)?|virtual(?:ly)?|by (?:email|video)|video call|via zoom)\b/, /\b(?:in person|on site|face to face|at (?:my|your|our) (?:home|office|studio)|come (?:over|to my)|visit my)\b/],
  [/\bindoors?\b/, /\boutdoors?\b/],
  [/\b(?:adults?|grown ups?)\b/, /\b(?:children|child|kids?|teenagers?|teens?)\b/],
  [/\b(?:beginners?|introductory|novices?)\b/, /\b(?:advanced|experienced|expert level)\b/],
  [/\bmornings?\b/, /\bevenings?\b/, /\bafternoons?\b/],
]
const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
function calendar(text: string) {
  let mask = 0
  for (const word of text.match(/[a-z]+/g) ?? []) {
    const day = word.replace(/s$/, '')
    if (day === 'weekend') mask |= 96
    if (day === 'weekday') mask |= 31
    const i = days.indexOf(day)
    if (i !== -1) mask |= 1 << i
  }
  return mask
}

const units = 'people|persons?|attendees|participants?|guests?|adults?|children|students?|copies|pages?|words?|items?|minutes?|hours?|files?|photos?|images?|pictures?|posters?|prints?'
const amount = new RegExp('\\b(up to |at most |maximum of |at least |minimum of )?(?:(\\d+) to )?(\\d+) (' + units + ')\\b', 'g')
function quantities(text: string, offer: boolean) {
  const limits = new Map<string, [number, number]>()
  for (const [, bound, from, value, noun] of text.matchAll(amount)) {
    if (offer && !bound && !from) continue
    const all = /^(?:people|person|attendee|participant|guest|student|adult|child)/.test(noun)
    const unit = all ? 'people' : (aliases.get(noun) ?? noun.replace(/s$/, ''))
    const min = from ? +from : bound && !/least|minimum/.test(bound) ? 0 : +value
    limits.set(unit, [min, bound && /least|minimum/.test(bound) ? Infinity : +value])
  }
  return limits
}

export function evidence(text: string, offer: boolean) {
  const { yes, negatives } = clauses(normalized(text))
  const no = negatives.join(' ')
  const positive = terms(yes), negative = terms(no)
  for (const term of positive) negative.delete(term)
  const flags = (s: string) => [...dimensions.map(options =>
    options.reduce((mask, re, i) => re.test(s) ? mask | (1 << i) : mask, 0)), calendar(s)]
  const facets = flags(yes), refused = flags(no).map((bits, i) => bits & ~facets[i])
  // Keep each explicitly refused combination together even when each
  // individual attribute is available in a different arrangement.
  const combinations = negatives.filter(s => !/\b(?:or|nor)\b/.test(s))
    .map(flags).filter(bits => bits.filter(Boolean).length > 1)
  const strict = terms(negatives.filter(s => /\b(?:must not|cannot accept|can't accept|under no circumstances|strictly no)\b/.test(s)).join(' '))
  for (const word of positive) strict.delete(word)
  const limits = quantities(yes, offer)
  return { positive, negative, strict, facets, refused, combinations, limits,
    clear() {
      positive.clear(); negative.clear(); strict.clear(); limits.clear()
      facets.fill(0); refused.fill(0)
      for (const bits of combinations) bits.fill(0)
    } }
}

type Evidence = ReturnType<typeof evidence>
function overlap(left: Set<string>, right: Set<string>) {
  let n = 0
  for (const term of left) if (right.has(term)) n++
  return n
}

function refusesCombination(a: Evidence, b: Evidence) {
  return a.combinations.some(bits => bits.every((mask, i) =>
    !mask || (b.facets[i] && !(b.facets[i] & ~mask))))
}

export function compare(request: Evidence, offer: Evidence) {
  const shared = overlap(offer.positive, request.positive)
  const support = shared / Math.sqrt(Math.max(1, offer.positive.size * request.positive.size))
  const excluded = overlap(offer.negative, request.positive)
  const reverse = overlap(offer.positive, request.negative)
  const aligned = overlap(offer.negative, request.negative)
  let conflicts = overlap(request.strict, offer.positive), compatible = 0
  if (refusesCombination(offer, request) || refusesCombination(request, offer)) conflicts++
  for (const [i, a] of offer.facets.entries()) {
    const b = request.facets[i]
    if ((a && !(a & ~request.refused[i])) || (b && !(b & ~offer.refused[i]))) conflicts++
    if (a && b) {
      if (a & b) compatible++
      else conflicts++
    }
  }
  for (const [unit, [min, max]] of offer.limits) {
    const wanted = request.limits.get(unit)
    if (wanted && (wanted[0] > max || wanted[1] < min)) conflicts++
  }
  return { support, excluded, reverse, aligned, conflicts, compatible }
}

type Candidate = { publicationId: string, similarity: number, evidence: Evidence }

// Calibrated on EXP-008 only. A high score cannot override a contradiction.
// A weak alternative should not win by default when the closest offer refuses.
export function rerank(request: Evidence, candidates: Candidate[]) {
  const best = Math.max(...candidates.map(c => c.similarity))
  const allowed: string[] = []
  const ranked: { publicationId: string, score: number }[] = []
  for (const candidate of candidates) {
    const { publicationId, similarity } = candidate
    const match = compare(request, candidate.evidence)
    if (match.conflicts || match.excluded) continue
    allowed.push(publicationId)
    if (similarity < 0.58 || best - similarity > 0.045) continue
    let runner = -1
    for (const other of candidates) if (other !== candidate) runner = Math.max(runner, other.similarity)
    const lead = runner === -1 ? 0 : Math.min(0.12, similarity - runner)
    const score = similarity + 0.15 * match.support + 0.20 * lead +
      0.01 * Math.min(2, match.compatible) + 0.015 * Math.min(1, match.aligned) -
      0.035 * Math.min(2, match.reverse)
    ranked.push({ publicationId, score })
  }
  ranked.sort((a, b) => b.score - a.score)
  return { allowed, ranked }
}

export function confidentRanking(ranked: { score: number }[]) {
  return ranked.length > 0 && ranked[0].score >= 0.705 &&
    (ranked.length === 1 || ranked[0].score - ranked[1].score >= 0.02)
}
