import { maxScoreTime, price, Target } from './layout'

export const levels = ['HIT', 'GREAT', 'COMBO', 'OVERDRIVE', 'JACKPOT'] as const
export interface Hit {
  target: Target
  x: number
  y: number
  z: number
  speed: number
  points: number
  level: number
  combo: number
  broken: boolean
  bonus: string
}
export class ComboManager {
  count = 0
  timer = 0
  best = 0
  get multiplier() {
    return Math.min(6, 1 + Math.floor(this.count / 3))
  }
  add() {
    this.count++
    this.best = Math.max(this.best, this.count)
    this.timer = maxScoreTime
  }
  tick(dt: number) {
    if (this.timer > 0 && (this.timer -= dt) <= 0) this.reset()
  }
  reset() {
    this.count = this.timer = 0
  }
}
export class RewardManager {
  charge = 0
  specials = 0
  jackpots = 0
  drive = 0
  spotlight = 0
  level = 0
  lanes = 0
  breakLock = false
  tick(dt: number, combo: number) {
    this.drive = Math.max(0, this.drive - dt)
    this.spotlight = Math.max(0, this.spotlight - dt)
    if (!this.spotlight) this.level = this.drive ? 4 : combo >= 3 ? 3 : combo ? 1 : 0
  }
  evaluate(t: Target, c: ComboManager, broken: boolean) {
    let bonus = '',
      extra = 0
    if (t.kind === 'energy') this.lanes |= 1 << Number(t.id.slice(-1))
    if (this.lanes === 7) {
      this.lanes = 0
      bonus = 'TRIPLE GATE'
      extra = 2400
      this.specials++
    }
    this.charge = Math.min(
      100,
      this.charge +
        (broken ? 21 : t.kind === 'bumper' ? 10 : price[t.kind] >= 300 ? 14 : 5) +
        (extra ? 25 : 0),
    )
    if (broken) this.breakLock = true
    let level = price[t.kind] >= 200 || broken ? 2 : 1
    if (c.count >= 3) level = 3
    if (c.count >= 8 && !this.drive) {
      this.drive = 7
      this.specials++
      level = 4
      bonus = 'OVERDRIVE'
      extra += 3500
    }
    if ((this.charge === 100 && this.breakLock) || t.kind === 'secret') {
      this.charge = 0
      this.breakLock = false
      this.jackpots++
      this.specials++
      this.drive = 9
      bonus = 'JACKPOT'
      level = 5
      extra += 25000
    }
    if (level >= this.level || this.spotlight <= 0) {
      this.level = level
      this.spotlight = level === 5 ? 2.3 : level === 4 ? 1.42 : 0.65
    }
    return { level, extra, bonus }
  }
}
export class ScoreManager {
  total = 0
  combo = new ComboManager()
  rewards = new RewardManager()
  destroyed = 0
  get multiplier() {
    return this.combo.multiplier * (this.rewards.drive > 0 ? 2 : 1)
  }
  tick(dt: number) {
    this.combo.tick(dt)
    this.rewards.tick(dt, this.combo.count)
  }
  drain() {
    this.combo.reset()
    this.rewards.drive = this.rewards.level = this.rewards.spotlight = 0
  }
  hit(target: Target, speed: number, p: { x: number; y: number; z: number }, broken: boolean): Hit {
    const base = price[target.kind]
    let points = 0,
      level = 0,
      bonus = ''
    if (base) {
      if (broken) this.destroyed++
      this.combo.add()
      const r = this.rewards.evaluate(target, this.combo, broken)
      level = r.level
      bonus = r.bonus
      points = (base + (broken ? 800 : 0)) * this.multiplier + r.extra
      this.total += points
    }
    return { target, x: p.x, y: p.y, z: p.z, speed, points, level, combo: this.combo.count, broken, bonus }
  }
}
