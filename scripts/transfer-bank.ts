import { createHash } from 'node:crypto'

export function draw(seed: string) {
  let index = 0
  function random(n: number) {
    return createHash('sha256').update(seed + '/' + index++).digest().readUInt32LE() % n
  }
  const shuffle = <T>(arr: T[]) => {
    for (let i = arr.length - 1; i; i--) {
      const j = random(i + 1)
      const value = arr[i]
      arr[i] = arr[j]
      arr[j] = value
    }
    return arr
  }
  const domains = ['audio', 'textiles', 'astronomy']
  return shuffle(domains.flatMap((domain, d) => Array.from({ length: 8 }, (_, i) => {
    const min = [35, 18, 30][d] + random(24)
    const max = [3, 5, 15][d] + random(9)
    const objective = [
      `Choose a field recording with at least ${min} seconds of clean sound and no more than ${max} clicks.`,
      `Pick a patch for my quilt. I need ${min} cm or more of usable fabric. Shrinkage must be at most ${max} percent.`,
      `Select an observing slot with at least ${min} minutes of darkness and cloud cover of ${max} percent or less.`
    ][d] + ' Choose A, B or C. If none meets both requirements answer X.'
    const choices = shuffle([[true, false], [false, true], i < 2 ? [false, false] : [true, true]])
    const amounts = choices.map(([a,b]) => [min + (a ? random(8) : -1 - random(6)), max + (b ? -random(4) : 1 + random(7))])
    function record(axis: number) {
      const measure = [['Clean seconds', 'Click count'], ['Usable cm', 'Shrinkage %'], ['Dark minutes', 'Cloud cover %']][d][axis]
      return measure + ' ' + shuffle([0,1,2]).map(j => 'ABC'[j] + '=' + amounts[j][axis]).join(', ')
    }
    const first = random(2)
    const answer = amounts.findIndex(([a,b]) => a >= min && b <= max)
    return { domain, objective, a: record(first), b: record(1-first), answer: 'ABC'[answer] ?? 'X' }
  })))
}

// Second cohort. Independent draw, mixed predicates, different vocabulary.
export function followup(seed: string) {
  let n = 0
  const roll = (limit: number) => createHash('sha256').update('followup/' + seed + '/' + n++).digest().readUInt32LE() % limit
  function scramble<T>(input: T[]) {
    return input.map(value => ({ value, key: roll(1e9) })).sort((x,y) => x.key-y.key).map(x => x.value)
  }
  return scramble(['rail', 'books', 'materials'].flatMap((domain,d) => Array.from({length: 10}, (_,i) => {
    const limit = 14 + roll(6), weight = 20 + roll(20)
    const language = ['French','German','Spanish'][roll(3)]
    const medium = ['print','audio'][roll(2)]
    const objective = [
      `Find a train departing after 09:00 and arriving before ${limit}:00.`,
      `Find a ${language} edition of the book in ${medium} format.`,
      `Choose recycled board at least ${weight} mm thick with a matte surface.`
    ][d] + ' Choose A, B or C, or X when none qualifies.'
    const ok = scramble([[0,1],[1,0], i < 3 ? [0,0] : [1,1]])
    const rows = ok.map(([a,b]) => [
      [(a ? 10 + roll(2) : 7 + roll(3)) + ':00', (b ? limit - 1 - roll(2) : limit + roll(3)) + ':00'],
      [a ? language : 'Italian', b ? medium : medium === 'print' ? 'audio' : 'print'],
      [weight + (a ? roll(5) : -1-roll(6)), b ? 'matte' : 'glossy']
    ][d])
    const record = (j: number) => [['Departure','Arrival'],['Language','Format'],['Thickness in mm','Surface']][d][j] +
      ' ' + scramble([0,1,2]).map(k => 'ABC'[k] + '=' + rows[k][j]).join(', ')
    const first = roll(2)
    return { domain, objective, a: record(first), b: record(1-first), answer: 'ABC'[ok.findIndex(([a,b]) => a && b)] ?? 'X' }
  })))
}

// Fresh subject matter and different wording. No records from calibration.
export function transfer(seed: string) {
  let index = 0
  const roll = (n: number) => createHash('sha256').update('transfer/' + seed + '/' + index++).digest().readUInt32LE() % n
  const shuffle = <T>(items: T[]) => items.map(item => ({ item, k: roll(1e9) })).sort((x,y) => x.k-y.k).map(x => x.item)
  return shuffle(['music','volunteering','printing'].flatMap((domain,d) => Array.from({length: 10}, (_,i) => {
    const length = roll(25) + 60
    const style = ['jazz','folk','blues'][roll(3)], shift = ['morning','evening'][roll(2)]
    const day = ['Monday','Friday','Sunday'][roll(3)], finish = ['silver','gold'][roll(2)]
    const pages = roll(60) + 40
    const objective = [
      `Which ${style} track fits a ${length}-second break? Shorter is fine.`,
      `I can volunteer on ${day} in the ${shift}. Which shift can I cover?`,
      `Who offers ${finish} foil and can bind a ${pages}-page notebook in one volume?`
    ][d] + ' Choose A, B or C, or X when none qualifies.'
    const entries = shuffle([[true,false],[false,true], i < 3 ? [false,false] : [true,true]])
    const rows = entries.map(([ok,other]) => [
      [ok ? style : 'rock', other ? length-roll(9) : length+1+roll(9)],
      [ok ? day : 'Tuesday', other ? shift : 'afternoon'],
      [ok ? finish : 'copper', other ? pages+roll(9) : pages-1-roll(9)]
    ][d])
    const record = (j: number) => [['Genre','Duration in seconds'],['Day','Period'],['Foil','Maximum pages']][d][j] +
      ' ' + shuffle([0,1,2]).map(k => 'ABC'[k] + '=' + rows[k][j]).join(', ')
    const first = roll(2)
    return { domain, objective, a: record(first), b: record(1-first), answer: 'ABC'[entries.findIndex(([a,b]) => a && b)] ?? 'X' }
  })))
}
