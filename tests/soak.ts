import RAPIER from '@dimforge/rapier3d-compat'
import { GameManager } from '../src/GameManager'
await RAPIER.init()
const g = new GameManager()
const log: string[] = []
let longest = 0,
  stuck = 0,
  nudges = 0,
  escape = 0,
  total = 0
const types = new Map<string, number>()
g.onHit = (e) => {
  if (log.length > 24) log.shift()
  log.push(e.target.id)
  types.set(e.target.kind, (types.get(e.target.kind) || 0) + 1)
}
g.onCue = (e) => {
  if (e === 'nudge') nudges++
}
for (let i = 0; i < 100; i++) {
  g.start()
  g.launch((i + 0.5) / 100)
  for (let frame = 0; frame < 60 * 60 && g.phase === 'playing'; frame++) {
    g.update(1 / 60)
    const p = g.pm.ball.p
    if (Math.abs(p.x) > 6 || p.y < -0.02 || p.z < -9.6 || p.z > 9.6) escape++
  }
  longest = Math.max(longest, g.pm.time)
  total += g.pm.time
  if (g.phase === 'playing') {
    console.log('Timeout at', i, 'position', g.pm.ball.p, 'recent contacts', log)
    stuck++
  }
}
g.pm.dispose()
console.log(
  '100 unassisted shots',
  { longest, mean: total / 100, nudges, escape, stuck },
  Object.fromEntries(types),
)
if (escape || stuck) throw Error('Field containment / drain timeout')
