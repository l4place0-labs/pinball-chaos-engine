import * as T from 'three'
import { blue, gold, ice, lemon } from './graphics'
import type { Hit } from './ScoreManager'
import type { GameManager } from './GameManager'
import { bumpers } from './layout'

export class CameraManager {
  camera = new T.PerspectiveCamera(24, 1, 0.5, 100)
  private power = 0
  private life = 0
  private duration = 1
  private zoom = 0
  private base = 0
  shake = true
  resize(w: number, h: number) {
    const cam = this.camera
    cam.aspect = w / h
    cam.position.set(0, 37, cam.aspect < 0.82 ? 17.8 : 23.9)
    cam.lookAt(0, 0, 0)
    cam.fov = 27
    cam.clearViewOffset()
    cam.updateMatrixWorld()
    let min = 1,
      max = -1,
      edge = 0
    for (const x of [-6.48, 6.48])
      for (const z of [-9.99, 9.99])
        for (const y of [-1.15, 1.36]) {
          const v = new T.Vector3(x, y, z).project(cam)
          min = Math.min(min, v.y)
          max = Math.max(max, v.y)
          edge = Math.max(edge, Math.abs(v.x))
        }
    const scale = Math.max((max - min) / 1.922, edge / 0.969)
    cam.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(13.5)) * scale))
    this.base = (max + min) / (2 * scale)
    cam.setViewOffset(w, h, 0, (-this.base * h) / 2, w, h)
  }
  pulse(level: number) {
    const power = [0, 0, 0.051, 0.063, 0.146, 0.19][level]
    if (!this.shake || power <= 0 || power < (this.power * this.life) / this.duration) return
    this.power = power
    this.life = this.duration = level >= 4 ? 0.43 : 0.145
    if (level === 5) this.zoom = 1
  }
  update(dt: number) {
    this.life = Math.max(0, this.life - dt)
    this.zoom = Math.max(0, this.zoom - dt * 0.83)
    const cam = this.camera
    const amount = this.shake ? this.power * (this.life / this.duration) ** 2 : 0
    cam.position.x = amount * (Math.random() * 2 - 1)
    cam.position.y = 37 + amount * (Math.random() * 2 - 1)
    cam.zoom = this.shake ? 1 + 0.032 * Math.sin(this.zoom * Math.PI) : 1
    cam.updateProjectionMatrix()
  }
  reset() {
    this.life = this.zoom = 0
  }
}
const rand = () => Math.random() * 2 - 1
const tmp = new T.Object3D(),
  tint = new T.Color()
function particle() {
  return {
    life: 0,
    birth: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    s: 0,
    x: 0,
    y: 0,
    z: 0,
    t: 0,
    col: 0,
    shard: false,
    flat: false,
  }
}

export class VFXManager {
  low = false
  particles = Array.from({ length: 256 }, particle)
  cursor = 0
  pieces = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 256)
  rings = Array.from({ length: 9 }, () => {
    const mesh = new T.Mesh(
      new T.RingGeometry(0.936, 1, 48),
      new T.MeshBasicMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    mesh.rotation.x = -Math.PI / 2
    mesh.visible = false
    return { mesh, life: 0, span: 0 }
  })
  position = 0
  flash = new T.PointLight(blue, 0, 5, 2)
  ribbon = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  trail = Array.from({ length: 23 }, () => new T.Vector3())
  trailCount = 0
  arc = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: ice, transparent: true, depthWrite: false }),
  )
  sparkTime = 0
  arcFrom = new T.Vector3()
  arcTo = new T.Vector3()
  hits = new Map<string, number>()
  constructor(
    scene: T.Scene,
    private camera: CameraManager,
  ) {
    this.pieces.frustumCulled = this.ribbon.frustumCulled = this.arc.frustumCulled = false
    this.pieces.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.pieces.count = 0
    this.arc.visible = false
    this.arc.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 17), 3))
    const index: number[] = []
    for (let i = 0; i < 22; i++) {
      const j = i * 2
      index.push(j, j + 1, j + 2, j + 1, j + 2, j + 3)
    }
    for (const a of ['position', 'color'])
      this.ribbon.geometry.setAttribute(a, new T.BufferAttribute(new Float32Array(23 * 6), 3))
    this.ribbon.geometry.setIndex(index)
    scene.add(this.pieces, ...this.rings.map((r) => r.mesh), this.flash, this.ribbon, this.arc)
  }
  reset() {
    this.particles.forEach((p) => (p.life = 0))
    this.rings.forEach((r) => {
      r.life = 0
      r.mesh.visible = false
    })
    this.flash.intensity = this.sparkTime = this.trailCount = this.pieces.count = 0
    this.hits.clear()
    this.camera.reset()
    this.arc.visible = this.ribbon.visible = false
  }
  burst(x: number, y: number, z: number, col: number, count: number, shard = false, flat = false) {
    if (this.low) count = Math.ceil(count * 0.36)
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor++ % this.particles.length]
      p.x = x
      p.y = y
      p.z = z
      p.shard = shard
      p.flat = flat
      p.life = p.birth = shard ? 0.44 + Math.random() * 0.49 : 0.14 + Math.random() * 0.26
      p.s = shard ? 0.08 + Math.random() * 0.16 : 0.02 + Math.random() * 0.034
      p.dy = 1 + Math.random() * (shard ? 8 : 5)
      p.dx = rand() * 8
      p.dz = rand() * 8
      p.t = Math.atan2(-p.dz, p.dx)
      p.col = i % 5 ? col : 0xffffff
    }
  }
  wave(x: number, z: number, color: number, span: number) {
    const r = this.rings[this.position++ % this.rings.length]
    r.mesh.material.color.setHex(color)
    r.mesh.position.set(x, 0.49, z)
    r.mesh.visible = true
    r.life = 1
    r.span = span
  }
  hit(h: Hit) {
    const { x, y, z, level: l, broken, target: t } = h
    const charge = t.kind === 'cell' && broken
    const col =
      t.kind === 'glass'
        ? ice
        : t.id === 'gold' || t.kind === 'wood' || t.kind === 'cell' || l >= 4
          ? gold
          : blue
    this.hits.set(t.id, 0.19)
    this.burst(x, y + 0.2, z, l === 0 ? lemon : col, [4, 7, 19, 15, 58, 82][l])
    if (broken) {
      const colors: Record<string, number> = {
        wood: 0xb96323,
        cell: 0xff550a,
        metal: 0x9bacbf,
        motor: 0x6085b7,
        glass: 0x66eaff,
      }
      this.burst(t.x, 0.39, t.z, colors[t.id], t.kind === 'glass' ? 32 : 17, true, t.kind !== 'motor')
      if (charge) this.burst(t.x, 0.64, t.z, gold, 66)
    }
    if (l >= 2 || broken) {
      this.wave(x, z, col, l >= 4 ? 4.68 : broken ? 2.53 : 1.64)
      this.flash.color.setHex(col)
      this.flash.position.set(x, 1.84, z)
      this.flash.intensity = l >= 4 ? 32 : broken ? 21 : 10
      this.camera.pulse(l >= 4 ? l : broken ? 3 : l)
    }
    if (l >= 4 || t.kind === 'energy' || charge) {
      this.arcFrom.set(x, 0.83, z)
      this.arcTo.set(l >= 4 ? 0 : 2.1, 0.88, l >= 4 ? -2.12 : -0.35)
      this.sparkTime = l >= 4 ? 0.39 : 0.18
    }
    if (l === 5)
      for (const b of bumpers) {
        this.wave(b.x, b.z, gold, 4.6)
        this.burst(b.x, 1, b.z, lemon, 39)
      }
  }
  private path(game: GameManager) {
    const ball = game.pm.ball.p,
      s = game.score,
      arr = this.trail
    if (game.phase !== 'playing') {
      this.trailCount = 0
      this.ribbon.visible = false
      return
    }
    const p = arr.pop()!
    p.set(ball.x, ball.y, ball.z)
    arr.unshift(p)
    this.trailCount = Math.min(
      this.trailCount + 1,
      this.low ? 6 : s.rewards.drive ? 23 : s.combo.count >= 3 ? 15 : 9,
    )
    const pos = this.ribbon.geometry.getAttribute('position'),
      c = this.ribbon.geometry.getAttribute('color')
    tint.setHex(s.rewards.drive ? 0xff730a : s.combo.count >= 3 ? 0x11bcff : 0x79b6ec)
    let length = 0,
      used = 0
    for (let i = 0; i < this.trailCount; i++) {
      const v = arr[i],
        next = arr[i === this.trailCount - 1 ? i - 1 : i + 1] || v
      const dx = next.x - v.x,
        dz = next.z - v.z
      const dist = Math.hypot(dx, dz)
      if (i > 0) length += v.distanceTo(arr[i - 1])
      if (length > (s.rewards.drive ? 4.33 : 2.59)) break
      let f = 1 - i / this.trailCount
      const r = ((f * (s.rewards.drive ? 0.196 : 0.131)) / (dist || 1)) * (i === this.trailCount - 1 ? -1 : 1)
      f *= s.combo.count ? 0.69 : 0.47
      for (let j = 0; j < 2; j++) {
        const sign = j === 0 ? 1 : -1
        pos.setXYZ(i * 2 + j, v.x + sign * r * dz, v.y, v.z - sign * r * dx)
        c.setXYZ(i * 2 + j, tint.r * f, tint.g * f, tint.b * f)
      }
      used++
    }
    this.ribbon.geometry.setDrawRange(0, Math.max(0, (used - 1) * 6))
    this.ribbon.visible = used > 1
    pos.needsUpdate = c.needsUpdate = true
  }
  update(dt: number, game: GameManager) {
    let n = 0
    for (const p of this.particles) {
      if (p.life <= 0) continue
      p.life -= dt
      if (p.life <= 0) continue
      p.x += p.dx * dt
      p.z += p.dz * dt
      p.y += p.dy * dt
      p.dy -= 23 * dt
      if (p.y < 0.054) {
        p.y = 0.055
        p.dy = Math.abs(p.dy) * 0.44
      }
      const f = Math.min(1, (p.life / p.birth) * 2.1),
        s = p.s * f
      tmp.position.set(p.x, p.y, p.z)
      if (p.shard) {
        p.t += dt * p.dx * 2
        tmp.rotation.set(p.t * 0.78, p.t, p.t * 0.42)
        tmp.scale.set(s * 1.39, s * (p.flat ? 0.21 : 0.62), s * 0.73)
      } else {
        tmp.rotation.set(0, p.t, Math.atan2(p.dy, 7))
        tmp.scale.set(s * 4.6, s, s)
      }
      tmp.updateMatrix()
      this.pieces.setMatrixAt(n, tmp.matrix)
      this.pieces.setColorAt(n++, tint.setHex(p.col))
    }
    this.pieces.count = n
    if (n) {
      this.pieces.instanceMatrix.needsUpdate = true
      this.pieces.instanceColor!.needsUpdate = true
    }
    for (const r of this.rings) {
      if (!r.mesh.visible) continue
      r.life = Math.max(0, r.life - dt * (r.span > 3 ? 1.9 : 3.75))
      r.mesh.visible = r.life > 0
      r.mesh.scale.setScalar(r.span * (1 - r.life * r.life) + 0.09)
      r.mesh.material.opacity = r.life * 0.81
    }
    this.sparkTime -= dt
    this.arc.visible = this.sparkTime > 0 && !this.low
    if (this.arc.visible) {
      const v = this.arc.geometry.getAttribute('position')
      for (let i = 0; i <= 16; i++) {
        const p = tmp.position.lerpVectors(this.arcFrom, this.arcTo, i / 16)
        v.setXYZ(i, p.x + rand() * 0.17, p.y + rand() * 0.166, p.z + rand() * 0.182)
      }
      v.needsUpdate = true
      this.arc.material.opacity = Math.min(1, this.sparkTime * 9)
    }
    this.flash.intensity *= Math.exp(-dt * 15)
    for (const [id, t] of this.hits) t <= dt ? this.hits.delete(id) : this.hits.set(id, t - dt)
    this.path(game)
  }
}
