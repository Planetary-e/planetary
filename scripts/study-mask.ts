import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from './open-briefs.ts'
import { screen } from './study-owners.ts'
import type { Cost } from './open-score.ts'

export function maskStudy(run: string, seed: string, mask: string,
  rows: {goal:string, a:string, b:string}[], outcomes: { notes:string[], stats:Cost }[][]) {
  const indices = outcomes[0].map((_,i) => i)
  const order = (i: number, n: number, label: string) => digest([mask,i,n,label])
  const ranking = rows.map((_,i) => [...indices].sort((a,b) => order(i,a,'arm').localeCompare(order(i,b,'arm'))))
  const packets = indices.map(pass => rows.map(({goal,a,b},i) => {
    const arm = ranking[i][pass]
    const notes = [...outcomes[i][arm].notes]
    if (order(i,pass,'notes')[0] < '8') notes.reverse()
    return { i, arm, contents: [goal,a,b,...notes] }
  }).sort((x,y) => order(x.i,pass,'case').localeCompare(order(y.i,pass,'case'))))
  const save = (name: string, data: unknown) =>
    writeFileSync(join(run,name),JSON.stringify(screen(data)), {flag:'wx',mode:0o600})
  save('review.json', packets.map(pass => pass.map(x => x.contents)))
  save('key.json', { seed, bank: digest(rows), map: packets.map(pass => pass.map(({i,arm}) => [i,arm])),
    stats: outcomes.map(cases => cases.map(c => c.stats)) })
}
