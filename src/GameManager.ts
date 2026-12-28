import { DT, Target } from './layout'
import { PhysicsManager } from './PhysicsManager'
import { DestructionManager } from './DestructionManager'
import { Hit, ScoreManager } from './ScoreManager'
export type Phase = 'menu' | 'ready' | 'playing' | 'lost' | 'paused' | 'gameover'
export type Cue =
  | 'serve'
  | 'launch'
  | 'left'
  | 'right'
  | 'lost'
  | 'end'
  | 'nudge'
  | 'menu'
  | 'pause'
  | 'resume'
export class GameManager {
  pm = new PhysicsManager()
  score = new ScoreManager()
  damage = new DestructionManager(this.pm)
  phase: Phase = 'menu'
  beforePause: Phase = 'menu'
  balls = 3
  slow = 0
  accumulator = 0
  wait = 0
  age = 0
  onHit: (e: Hit) => void = () => {}
  onCue: (cue: Cue) => void = () => {}
  start() {
    this.pm.reset()
    this.score = new ScoreManager()
    this.damage.reset()
    this.balls = 3
    this.phase = 'ready'
    this.slow = this.accumulator = this.wait = this.age = 0
    this.onCue('serve')
  }
  menu() {
    this.start()
    this.phase = 'menu'
    this.onCue('menu')
  }
  launch(strength = Math.random()) {
    if (this.phase === 'menu' || this.phase === 'gameover') this.start()
    if (this.phase !== 'ready') return
    this.pm.obstacles.fire(strength)
    this.phase = 'playing'
    this.onCue('launch')
  }
  hold(index: number, down: boolean) {
    const a = this.pm.arms[index]
    if (down && this.phase !== 'playing' && this.phase !== 'ready') return
    if (a.held !== down && down) this.onCue(index === 0 ? 'left' : 'right')
    a.held = down
  }
  pause() {
    if (this.phase === 'paused') {
      this.phase = this.beforePause
      this.onCue('resume')
    } else if (['playing', 'ready', 'lost'].includes(this.phase)) {
      this.beforePause = this.phase
      this.phase = 'paused'
      this.onCue('pause')
    }
    this.pm.arms.forEach((a) => (a.held = false))
  }
  private contact = (t: Target, speed: number) => {
    const broken = this.damage.impact(t, speed)
    const h = this.score.hit(t, speed, this.pm.ball.p, broken)
    if (h.level >= 4 || (broken && t.kind === 'cell')) {
      this.slow = Math.max(this.slow, h.level === 5 ? 0.56 : h.level === 4 ? 0.34 : 0.13)
      const obs = this.pm.obstacles
      obs.open = Math.max(obs.open, 5)
      obs.omega = h.level === 5 ? 29 : 17
      if (h.level === 5) obs.laneTime.fill(9)
    }
    this.onHit(h)
  }
  private drain() {
    this.balls--
    this.pm.arms.forEach((a) => (a.held = false))
    this.slow = 0
    this.score.drain()
    if (!this.balls) {
      this.phase = 'gameover'
      this.onCue('end')
    } else {
      this.phase = 'lost'
      this.wait = 0.98
      this.onCue('lost')
    }
  }
  update(seconds: number) {
    if (this.phase === 'paused' || this.phase === 'gameover') return
    this.age += seconds
    if (this.phase === 'menu') return
    if (this.phase === 'lost') {
      if ((this.wait -= seconds) <= 0) {
        this.pm.serve()
        this.damage.repair()
        this.phase = 'ready'
        this.onCue('serve')
      }
      return
    }
    if (this.phase === 'ready') {
      // Move the bats for a rehearsal without letting gravity release the ball.
      this.accumulator += seconds
      while (this.accumulator >= DT) {
        for (const f of this.pm.arms) {
          f.step()
          f.body.setRotation(f.body.nextRotation(), true)
        }
        this.accumulator -= DT
      }
      return
    }
    this.accumulator += seconds * (this.slow > 0 ? 0.39 : 1)
    this.slow = Math.max(0, this.slow - seconds)
    while (this.accumulator >= DT) {
      this.accumulator -= DT
      this.score.tick(DT)
      this.damage.tick(DT)
      if (this.pm.step(this.contact, !!this.score.rewards.drive)) {
        this.accumulator = 0
        this.drain()
        break
      }
      if (this.pm.ball.unstick(this.pm.time)) this.onCue('nudge')
    }
  }
}
