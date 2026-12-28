import * as T from 'three'
import { StaticPass } from './StaticPass'
import { Table } from './Table'
import { CameraManager, VFXManager } from './VFXManager'
import { GameManager } from './GameManager'
import { blue, workshop, gold } from './graphics'
import { bumpers, shields, ramp, secret } from './layout'

export class Scene {
  scene = new T.Scene()
  renderer: T.WebGLRenderer
  view = new CameraManager()
  table: Table
  fx: VFXManager
  ambient = new T.HemisphereLight(0xc8e3ff, 0x466ca7, 1.54)
  back = new T.DirectionalLight(0x60a4ff, 1.7)
  bonus: T.Group
  low = false
  staticPass: StaticPass
  software = false
  w = 0
  h = 0
  dirty = true
  constructor(public host: HTMLElement) {
    const scene = this.scene
    this.renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0, 0)
    this.renderer.domElement.setAttribute('aria-label', '三维机械弹球台')
    host.prepend(this.renderer.domElement)
    this.software = !!StaticPass.software(this.renderer)
    if (!this.software) scene.environment = workshop()
    scene.environmentIntensity = 1.13
    const key = new T.DirectionalLight(0xfff5e6, 2.21)
    key.position.set(-4, 11, -5)
    this.back.position.set(3, 4, 7)
    scene.add(key, this.back, this.ambient)
    this.table = new Table(scene)
    const k = this.table.k
    this.bonus = k.group(scene, secret.x, 0.076, secret.z)
    k.ring(this.bonus, k.mats.hot, 0, 0, 0, 0.457, 0.055, 6)
    k.ring(this.bonus, k.mats.yellow, 0, 0, 0, 0.3, 0.056, 6)
    k.glow(this.bonus, gold, 0, 0.09, 0, 1.94, 1.83, 0.86)
    this.staticPass = new StaticPass(this.renderer, this.table.fixed)
    if (this.software) this.staticPass.simplify(scene)
    this.fx = new VFXManager(scene, this.view)
  }
  resize(force = false) {
    if (!force && this.w === this.host.clientWidth && this.h === this.host.clientHeight) return
    this.dirty = true
    this.w = this.host.clientWidth || 1
    this.h = this.host.clientHeight || 1
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        this.low ? 0.89 : this.software ? 1.28 : 1.72,
        this.low ? 840 / this.h : 1610 / this.h,
      ),
    )
    this.renderer.setSize(this.w, this.h, false)
    this.view.resize(this.w, this.h)
    this.staticPass.invalidate()
  }
  quality(low: boolean) {
    this.low = low
    this.fx.low = low
    this.staticPass.release()
    this.resize(true)
  }
  project(x: number, y: number, z: number) {
    const v = new T.Vector3(x, y, z).project(this.view.camera)
    return { x: ((v.x + 1) * this.w) / 2, y: ((1 - v.y) * this.h) / 2 }
  }
  draw(game: GameManager, dt: number) {
    this.dirty = false
    const table = this.table,
      pm = game.pm,
      obs = pm.obstacles,
      t = game.age,
      drive = game.score.rewards.drive
    const p = pm.ball.p
    table.ball.position.copy(p)
    table.ball.quaternion.copy(pm.ball.body.rotation())
    table.ball.visible = game.phase !== 'lost' && game.phase !== 'gameover'
    let floor = 0
    if (p.x < -4.73)
      for (let i = 1; i < ramp.length; i++) {
        const [a, y] = ramp[i - 1],
          [b, h] = ramp[i]
        if (p.z > a && p.z < b) floor = y + ((p.z - a) / (b - a)) * (h - y)
      }
    table.shadow.position.set(p.x + 0.047, floor + 0.024, p.z + 0.085)
    table.aura.position.set(p.x, floor + 0.043, p.z)
    table.aura.visible = table.shadow.visible = table.ball.visible
    table.aura.scale.setScalar(drive ? 1.73 : game.phase === 'playing' ? 1.55 : 1.95 + 0.28 * Math.sin(t * 4))
    table.piston.position.z = 7.83 - obs.piston
    table.flippers.forEach((o, i) => (o.rotation.y = pm.arms[i].side * pm.arms[i].angle))
    for (const e of shields) {
      const obj = table.actors.get(e.id)!,
        hp = game.damage.hp.get(e.id)!,
        cracked = hp < (e.hp || 1)
      obj.visible = hp > 0
      table.damage.get(e.id)!.visible = cracked
      if (e.kind === 'cell') obj.scale.setScalar(cracked ? 1.095 + 0.057 * Math.cos(t * 22) : 1)
      if (e.kind === 'metal') obj.rotation.z = cracked ? -0.206 : 0
      if (e.kind === 'motor') obj.rotation.y = cracked ? Math.sin(t * 14) * 0.077 : t * 0.87
    }
    this.bonus.visible = game.damage.secretTime > 0
    this.bonus.rotation.y = t * 2.32
    table.actors.get('spinner')!.rotation.y = -obs.spin
    table.actors.get('gate')!.rotation.y = -obs.gate
    table.actors.get('moving')!.position.x = obs.slide
    for (const b of bumpers) {
      const mesh = table.actors.get(b.id)!
      const hit = (this.fx.hits.get(b.id) || 0) / 0.19
      mesh.position.y = -hit * 0.111
      mesh.scale.set(1 + hit * 0.136, 1, 1 + hit * 0.136)
    }
    table.lampMats.forEach((m, i) => {
      m.color.setHex(obs.laneTime[i] > 0 || game.score.rewards.lanes & (1 << i) ? gold : blue)
      m.color.multiplyScalar(1.27 + 0.46 * Math.sin(3 * t + i * 1.92))
    })
    this.back.color.setHex(drive ? 0xff780e : 0x60a4ff)
    this.back.intensity = drive ? 3.8 + Math.sin(t * 7) : 1.67 + 0.084 * Math.sin(t * 2)
    this.ambient.intensity = drive ? 2.17 : 1.54
    this.fx.update(dt, game)
    this.view.update(dt)
    if (this.software || this.low) this.staticPass.draw(this.scene, this.view.camera, !!drive)
    else this.renderer.render(this.scene, this.view.camera)
  }
  dispose() {
    this.staticPass.dispose()
    const geo = new Set<T.BufferGeometry>(),
      mats = new Set<T.Material>(),
      textures = new Set<T.Texture>()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) {
        geo.add(o.geometry)
        mats.add(o.material as T.Material)
        if (o instanceof T.InstancedMesh) o.dispose()
      }
    })
    for (const m of this.table.k.materials.values()) mats.add(m)
    for (const m of mats) {
      for (const t of Object.values(m)) if (t instanceof T.Texture) textures.add(t)
      m.dispose()
    }
    for (const g of this.table.k.geometries.values()) geo.add(g)
    geo.forEach((g) => g.dispose())
    textures.forEach((t) => t.dispose())
    this.scene.environment?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
