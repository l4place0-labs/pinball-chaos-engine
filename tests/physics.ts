import RAPIER from '@dimforge/rapier3d-compat'
import { GameManager } from '../src/GameManager'
import { DT, REST, UP, shields, maxScoreTime } from '../src/layout'
import { ComboManager } from '../src/ScoreManager'
await RAPIER.init()
function check(ok: boolean, detail: string) {
  if (!ok) throw Error(detail)
}
const game = new GameManager(),
  pm = game.pm
function simulate(s: number) {
  for (let i = 0; i < Math.round(s * 180); i++) game.update(DT)
}
game.start()
check(pm.ball.body.isCcdEnabled() && Math.abs(pm.ball.body.mass() - 0.083) < 1e-4, 'CCD or mass')
for (const side of [0, 1]) {
  game.hold(side, true)
  simulate(0.1)
  check(Math.abs(pm.arms[side].angle - UP) < 0.001 && pm.arms[1 - side].angle === REST, 'independent flipper')
  game.hold(side, false)
  simulate(0.15)
  check(pm.arms[side].angle === REST, 'flipper return')
}
const combo = new ComboManager()
for (let i = 0; i < 6; i++) combo.add()
check(combo.count === 6 && combo.multiplier === 3, 'combo tier')
combo.tick(maxScoreTime + 0.1)
check(combo.count === 0 && combo.multiplier === 1 && combo.best === 6, 'combo decay')
game.launch(0.3)
simulate(0.35)
check(pm.ball.p.z < 0 && pm.ball.v.z < -15, 'spring ejection')
game.pause()
const snapshot = () =>
  JSON.stringify([
    pm.ball.p,
    pm.ball.v,
    pm.time,
    game.score.total,
    game.score.combo.timer,
    game.balls,
    pm.obstacles.slide,
  ])
const frozen = snapshot()
simulate(2.5)
check(snapshot() === frozen, 'pause changed physical state')
game.pause()
simulate(0.1)
check(snapshot() !== frozen, 'resume failed')
console.log('PASS  CCD, independent bats, combo tiers / timeout, launch and pause')
let all = new Set<string>(),
  broken = new Set<string>(),
  levels = new Set<number>(),
  returns = new Set<string>()
let shotCount = 0,
  autoSaves = 0
game.onCue = (e) => {
  if (e === 'nudge') autoSaves++
}
game.onHit = (e) => {
  all.add(e.target.kind)
  levels.add(e.level)
  if (e.broken) {
    check(!pm.obstacles.blocks.get(e.target.id)!.isEnabled(), 'break did not remove collider')
    broken.add(e.target.id)
  }
  if (e.target.kind === 'flip' && pm.ball.v.z < -8) returns.add(e.target.id)
}
for (let round = 0; round < 5; round++) {
  game.start()
  check(
    game.score.total === 0 && game.balls === 3 && game.phase === 'ready' && game.score.destroyed === 0,
    'new game',
  )
  for (let j = 0; j < 3; j++) {
    game.launch((round * 3 + j) / 14)
    let min = 10,
      max = 0,
      steps = 0,
      total = game.score.total
    while (game.phase === 'playing' && steps++ < 3600) {
      game.update(1 / 60)
      min = Math.min(min, pm.ball.p.z)
      max = Math.max(max, Math.abs(pm.ball.p.x))
      check(pm.ball.p.y > -0.02 && pm.ball.p.y < 2.07 && max < 5.96, 'escaped table')
    }
    check(min < -6 && steps < 3600, 'unattended ball stuck')
    check(game.score.total >= total, 'negative points')
    check(game.balls === 2 - j && game.score.combo.count === 0, 'drain failed')
    simulate(1.05)
    check(game.phase === (j === 2 ? 'gameover' : 'ready'), 'incorrect lifecycle')
    shotCount++
  }
  check(game.score.total > 0 && game.score.combo.best > 1, 'no points or combo')
}
console.log('PASS ', shotCount, 'natural drains, three-ball games, game over, restart')
for (let j = 0; j < 12; j++) {
  game.start()
  game.launch(j / 11)
  for (let i = 0; i < 60 * 39 && game.phase === 'playing'; i++) {
    const p = pm.ball.p
    for (const [index, arm] of pm.arms.entries()) {
      const swing = p.x * arm.side > 0 && p.z > 5.55 && p.z < 7.42 && Math.abs(p.x) < 2.28 && pm.ball.v.z > 0
      game.hold(index, swing || (arm.held && arm.angle > UP + 0.01))
    }
    game.update(1 / 60)
  }
}
check(returns.size === 2, 'both flippers must return real shots')
check(
  [1, 2, 3, 4, 5].every((l) => levels.has(l)),
  'not all reward levels',
)
check(
  shields.every((t) => broken.has(t.id)),
  'missing destruction ' + [...broken].join(','),
)
check(
  ['spinner', 'moving', 'bumper', 'gate', 'ramp', 'energy', 'secret'].every((t) => all.has(t)),
  'missing targets ' + [...all].join(','),
)
console.log('PASS  physical returns from both bats, 5 reward tiers, 5 breakable types and special mechanisms')
console.log('Actual hits:', [...all].join(', '), '. Recovery impulses:', autoSaves)
pm.dispose()
