import { shields, Target } from './layout'
import type { PhysicsManager } from './PhysicsManager'

export class DestructionManager {
  hp = new Map<string, number>()
  secretTime = 0
  stun = 0
  constructor(private pm: PhysicsManager) {
    this.reset()
  }
  reset() {
    for (const t of shields) this.hp.set(t.id, t.hp!)
    this.secretTime = this.stun = 0
  }
  repair() {
    this.reset()
    for (const t of shields) this.pm.obstacles.blocks.get(t.id)!.setEnabled(true)
    this.pm.obstacles.hidden.setEnabled(false)
  }
  tick(dt: number) {
    if (this.secretTime > 0 && this.secretTime < 17.78 && !this.pm.obstacles.hidden.isEnabled())
      this.pm.obstacles.hidden.setEnabled(true)
    if (this.secretTime > 0 && (this.secretTime -= dt) <= 0) this.pm.obstacles.hidden.setEnabled(false)
    if (this.stun > 0) {
      this.stun -= dt
      this.pm.obstacles.omega = 0
    }
  }
  impact(t: Target, speed: number) {
    const obstacle = this.pm.obstacles
    if (t.kind === 'secret') {
      this.secretTime = 0
      obstacle.hidden.setEnabled(false)
      return false
    }
    const n = this.hp.get(t.id)
    if (!n || speed < 2) return false
    const hp = Math.max(0, n - (speed > 22 && t.kind === 'cell' ? 2 : 1))
    this.hp.set(t.id, hp)
    if (hp > 0) return false
    obstacle.blocks.get(t.id)!.setEnabled(false)
    if (t.kind === 'glass') {
      obstacle.hidden.setEnabled(false)
      this.secretTime = 18
    }
    if (t.kind === 'cell') {
      obstacle.omega = 24
      obstacle.open = 7
      this.pm.ball.kick(8, -6)
    }
    if (t.kind === 'motor') {
      obstacle.open = 16
      this.stun = 6
    }
    return true
  }
}
