import RAPIER from '@dimforge/rapier3d-compat'
import {
  DT,
  R,
  FL,
  PIVOT,
  REST,
  UP,
  FZ,
  rails,
  ramp,
  guide,
  sling,
  shields,
  pins,
  movers,
  lanes,
  bumpers,
  secret,
  Target,
  XY,
} from './layout'

const vec = (x: number, y: number, z: number) => ({ x, y, z })
const yaw = (a: number) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
const { ColliderDesc: C, RigidBodyDesc: B, CoefficientCombineRule: Combine } = RAPIER
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export class BallController {
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  private anchor = { x: 0, z: 0 }
  stuck = 0
  nudges = 0
  constructor(world: RAPIER.World) {
    this.body = world.createRigidBody(
      B.dynamic()
        .setTranslation(5.27, R + 0.012, 7.31)
        .setCcdEnabled(true)
        .setCanSleep(false)
        .setLinearDamping(0.073)
        .setAngularDamping(0.45)
        .setAdditionalSolverIterations(4),
    )
    this.collider = world.createCollider(
      C.ball(R)
        .setMass(0.083)
        .setFriction(0.19)
        .setRestitution(0.54)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.body,
    )
  }
  serve() {
    // Only a newly served ball gets a spawn transform.
    this.body.setTranslation(vec(5.27, R + 0.012, 7.31), true)
    this.body.setLinvel(vec(0, 0, 0), true)
    this.body.setAngvel(vec(0, 0, 0), true)
    this.stuck = this.nudges = 0
  }
  kick(vx: number, vz: number, vy = 0) {
    const mass = this.body.mass()
    this.body.applyImpulse(vec(mass * vx, mass * vy, mass * vz), true)
  }
  get p() {
    return this.body.translation()
  }
  get v() {
    return this.body.linvel()
  }
  limit() {
    const { x, y, z } = this.v,
      s = Math.hypot(x, z)
    if (s > 35 || Math.abs(y) > 11) {
      const q = Math.min(1, 35 / s)
      this.body.setLinvel(vec(x * q, clamp(y, -11, 11), z * q), true)
    }
  }
  unstick(time: number) {
    const { x, z } = this.p
    if (Math.hypot(x - this.anchor.x, z - this.anchor.z) > 0.85) {
      this.anchor = { x, z }
      this.stuck = 0
      this.nudges = 0
    } else if ((this.stuck += DT) > 1.6) {
      this.stuck = 0
      this.nudges++
      const s = this.nudges % 2 ? (x >= 0 ? -1 : 1) : x >= 0 ? 1 : -1
      this.kick(
        s * (4 + 2 * Math.sin(time)),
        this.nudges % 3 === 0 ? 5 : -9 - Math.min(10, this.nudges * 2),
        2,
      )
      return true
    }
    return false
  }
}
export class FlipperController {
  body: RAPIER.RigidBody
  angle = REST
  held = false
  constructor(
    pm: PhysicsManager,
    public side: number,
  ) {
    this.body = pm.world.createRigidBody(
      B.kinematicPositionBased()
        .setTranslation(side * PIVOT, 0, FZ)
        .setRotation(yaw(side * REST)),
    )
    const pts: number[] = []
    for (const x of [0, FL])
      for (const y of [0.018, 0.59])
        for (let i = 0; i < 16; i++) {
          const t = (i * Math.PI) / 8,
            r = x ? 0.251 : 0.343
          pts.push(-side * x + Math.cos(t) * r, y, Math.sin(t) * r)
        }
    pm.add(
      C.convexHull(new Float32Array(pts))!.setFriction(0.27).setRestitution(0.61),
      { kind: 'flip', id: 'flip' + side, x: side * PIVOT, z: FZ },
      this.body,
    )
  }
  reset() {
    this.angle = REST
    this.held = false
    this.body.setRotation(yaw(this.side * REST), true)
    this.body.setNextKinematicRotation(yaw(this.side * REST))
  }
  step() {
    const delta = (this.held ? UP : REST) - this.angle
    const speed = this.held ? 14.7 : 9.2
    this.angle += clamp(delta, -DT * speed, DT * speed)
    this.body.setNextKinematicRotation(yaw(this.side * this.angle))
  }
}
export class ObstacleManager {
  spin = 0
  omega = 0
  gate = 0
  slide = 0
  open = 0
  laneTime = [0, 0, 0]
  piston = 0
  slingCooldown = 0
  launchTime = -1
  power = 18
  bodies = new Map<string, RAPIER.RigidBody>()
  blocks = new Map<string, RAPIER.Collider>()
  hidden!: RAPIER.Collider
  constructor(private pm: PhysicsManager) {
    for (const t of [...bumpers, ...pins, ...shields]) {
      const c = t.r ? C.cylinder(0.84, t.r) : C.roundCuboid(t.w! / 2 - 0.037, 0.79, t.d! / 2 - 0.037, 0.037)
      c.setTranslation(t.x, 0.81, t.z)
        .setRestitution(t.kind === 'bumper' ? 0.95 : 0.69)
        .setFriction(0.09)
      if (t.a) c.setRotation(yaw(-t.a))
      this.blocks.set(t.id, pm.add(c, t))
    }
    for (const t of lanes)
      pm.add(
        C.cuboid(t.w! / 2, 1, t.d! / 2)
          .setTranslation(t.x, 0.8, t.z)
          .setSensor(true),
        t,
      )
    this.hidden = pm.add(C.ball(0.39).setSensor(true).setTranslation(0, 0.32, secret.z), secret)
    this.hidden.setEnabled(false)
    pm.add(C.cuboid(0.51, 0.76, 0.21).setSensor(true).setTranslation(-5.26, 1.25, -2.66), {
      id: 'ramp',
      kind: 'ramp',
      x: -5.26,
      z: -2.66,
    })
    for (const t of [
      ...movers,
      { id: 'spring', kind: 'spring' as const, x: 5.27, z: 7.83, w: 0.86, d: 0.44 },
    ]) {
      const body = pm.world.createRigidBody(B.kinematicPositionBased().setTranslation(t.x, 0.404, t.z))
      this.bodies.set(t.id, body)
      pm.add(
        C.roundCuboid(t.w! / 2 - 0.052, 0.43, t.d! / 2 - 0.052, 0.052)
          .setFriction(0.15)
          .setRestitution(t.kind === 'spring' ? 0.94 : 0.77),
        t,
        body,
      )
    }
  }
  reset() {
    this.spin = this.omega = this.slide = this.gate = this.open = this.piston = 0
    this.laneTime.fill(0)
    this.launchTime = -1
    this.slingCooldown = 0
    this.hidden.setEnabled(false)
    for (const c of this.blocks.values()) c.setEnabled(true)
    for (const [id, b] of this.bodies) {
      const t = movers.find((t) => t.id === id)
      const p = vec(t?.x ?? 5.27, 0.404, t?.z ?? 7.83)
      b.setTranslation(p, true)
      b.setNextKinematicTranslation(p)
      b.setRotation(yaw(0), true)
      b.setNextKinematicRotation(yaw(0))
    }
  }
  fire(power: number) {
    this.launchTime = 0
    this.power = 17.1 + power * 1.65
  }
  step(t: number) {
    if (this.launchTime >= 0) {
      this.launchTime += DT
      this.piston =
        this.launchTime < 0.03334
          ? this.power * this.launchTime
          : Math.max(0, this.power / 30 - (this.launchTime - 0.03334) * 3)
      this.bodies.get('spring')!.setNextKinematicTranslation(vec(5.27, 0.404, 7.83 - this.piston))
      if (this.piston === 0) this.launchTime = -1
    }
    this.omega *= Math.exp(-1.11 * DT)
    this.spin += this.omega * DT
    this.slingCooldown = Math.max(0, this.slingCooldown - DT)
    this.open = Math.max(0, this.open - DT)
    for (let i = 0; i < 3; i++) this.laneTime[i] = Math.max(0, this.laneTime[i] - DT)
    this.gate += this.open > 0 ? clamp(Math.PI / 2 - this.gate, -0.08, 0.08) : DT * 1.94
    this.gate %= Math.PI * 2
    this.slide = 1.32 * Math.sin(t * 1.84)
    this.bodies.get('spinner')!.setNextKinematicRotation(yaw(-this.spin))
    this.bodies.get('gate')!.setNextKinematicRotation(yaw(-this.gate))
    this.bodies.get('moving')!.setNextKinematicTranslation(vec(this.slide, 0.404, 1.21))
  }
  contact(t: Target, speed: number, boost: boolean) {
    const ball = this.pm.ball,
      p = ball.p,
      v = ball.v
    if (t.kind === 'spinner') {
      this.omega = clamp(
        this.omega + Math.sign((p.x - t.x) * v.z - (p.z - t.z) * v.x || 1) * Math.max(6, speed * 0.74),
        -23,
        23,
      )
    }
    if (t.kind === 'energy') {
      const i = lanes.indexOf(t)
      this.laneTime[i] = 8
      this.open = Math.max(this.open, 3)
      ball.kick(0, Math.sign(v.z || 1) * 3)
    }
    if (t.kind === 'bumper') {
      const dx = p.x - t.x,
        dz = p.z - t.z,
        dist = Math.hypot(dx, dz) || 1
      const impulse = Math.max(3.5, (boost ? 23 : 16) - (dx * v.x + dz * v.z) / dist)
      ball.kick((dx / dist) * impulse, (dz / dist) * impulse)
    }
    if (t.kind === 'sling' && !this.slingCooldown) {
      ball.kick(-Math.sign(t.x) * (boost ? 5 : 2.7), -3.4)
      this.slingCooldown = 1.82
    }
    if (t.kind === 'ramp') ball.kick(0, Math.sign(v.z || 1) * 4)
    if (t.kind === 'flip') {
      const arm = this.pm.arms[t.x < 0 ? 0 : 1]
      if (arm.held && arm.angle > UP + 0.01 && p.z < FZ + 0.42 && v.z > -17)
        ball.kick(-Math.sign(p.x) * 2, -Math.min(9, 17 + v.z))
    }
  }
}
export type Collision = (t: Target, speed: number) => void
export class PhysicsManager {
  world = new RAPIER.World(vec(0, -57, 15.2))
  queue = new RAPIER.EventQueue(true)
  colliders = new Map<number, Target>()
  recent = new Map<string, number>()
  ball: BallController
  arms: FlipperController[]
  obstacles: ObstacleManager
  time = 0
  constructor() {
    this.world.timestep = DT
    this.world.maxCcdSubsteps = 5
    this.world.numSolverIterations = 7
    this.ball = new BallController(this.world)
    this.arms = [new FlipperController(this, -1), new FlipperController(this, 1)]
    this.field()
    this.obstacles = new ObstacleManager(this)
  }
  add(desc: RAPIER.ColliderDesc, t: Target, body?: RAPIER.RigidBody) {
    const c = this.world.createCollider(desc, body)
    this.colliders.set(c.handle, t)
    return c
  }
  field() {
    const w = this.world
    w.createCollider(
      C.cuboid(6.1, 0.25, 10.3)
        .setTranslation(0, -0.25, 0)
        .setFriction(0.208)
        .setRestitution(0)
        .setRestitutionCombineRule(Combine.Min),
    )
    w.createCollider(C.cuboid(6, 0.12, 10.5).setTranslation(0, 2.12, 0).setRestitution(0.14))
    const wall = (ps: XY[], id: string, width = 0.205, bounce = 0.59, kind: Target['kind'] = 'wall') => {
      for (let i = 1; i < ps.length; i++) {
        const [x, z] = ps[i - 1],
          [u, v] = ps[i],
          mx = (x + u) / 2,
          mz = (z + v) / 2
        const d = Math.hypot(u - x, v - z)
        this.add(
          C.roundCuboid(d / 2, 0.98, width / 2 - 0.044, 0.044)
            .setTranslation(mx, 0.96, mz)
            .setRotation(yaw(-Math.atan2(v - z, u - x)))
            .setFriction(0.038)
            .setRestitution(bounce),
          { id, kind, x: mx, z: mz },
        )
      }
    }
    wall(rails, 'orbit', 0.217, 0.28)
    for (const s of [-1, 1]) {
      wall(
        [
          [s * 4.68, -6.08],
          [s * 4.68, s === 1 ? 9.8 : 3.43],
        ],
        'spine' + s,
        0.198,
        0.62,
      )
      wall(guide(s), 'guide' + s, 0.218, 0.31)
      wall(
        [
          [s * 2.58, FZ],
          [s * 1.2, 9.85],
        ],
        'drain' + s,
        0.196,
        0.3,
      )
      const ps = sling(s)
      wall([...ps, ps[0]], 'sling' + s, 0.184, 0.85, 'sling')
    }
    wall(
      [
        [4.68, 9.42],
        [5.81, 9.42],
      ],
      'end',
    )
    for (let i = 1; i < ramp.length; i++) {
      const [z, y] = ramp[i - 1],
        [e, h] = ramp[i]
      const angle = -Math.atan2(h - y, e - z)
      w.createCollider(
        C.cuboid(0.55, 0.07, Math.hypot(h - y, e - z) * 0.5 + 0.014)
          .setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) })
          .setTranslation(-5.24, (y + h) / 2 - 0.069, (z + e) / 2)
          .setFriction(0.135)
          .setRestitution(0.05)
          .setRestitutionCombineRule(Combine.Min),
      )
    }
  }
  reset() {
    this.time = 0
    this.obstacles.reset()
    this.serve()
  }
  serve() {
    this.queue.clear()
    this.recent.clear()
    this.obstacles.slingCooldown = 0
    for (const a of this.arms) a.reset()
    this.ball.serve()
    this.obstacles.launchTime = -1
    this.obstacles.piston = 0
    const body = this.obstacles.bodies.get('spring')!
    body.setTranslation(vec(5.27, 0.404, 7.83), true)
    body.setNextKinematicTranslation(vec(5.27, 0.404, 7.83))
  }
  step(hit: Collision, boost = false) {
    this.time += DT
    const v = this.ball.v,
      spd = Math.hypot(v.x, v.z)
    this.arms.forEach((a) => a.step())
    this.obstacles.step(this.time)
    this.world.step(this.queue)
    const contacts: Target[] = []
    this.queue.drainCollisionEvents((a, b, started) => {
      if (!started) return
      const t = this.colliders.get(a === this.ball.collider.handle ? b : a)
      if (!t || t.kind === 'spring') return
      const interval = t.kind === 'wall' ? 0.106 : t.kind === 'energy' ? 0.8 : 0.21
      if (this.time - (this.recent.get(t.id) ?? -1) < interval) return
      if (spd < 1.15 && t.kind !== 'flip' && t.kind !== 'bumper') return
      this.recent.set(t.id, this.time)
      contacts.push(t)
    })
    for (const t of contacts) {
      this.obstacles.contact(t, spd, boost)
      hit(t, spd)
    }
    const p = this.ball.p
    if (p.x > 4.87 && p.z > 7.21 && this.ball.v.z > -0.01 && this.obstacles.launchTime < 0)
      this.obstacles.fire(0.73)
    this.ball.limit()
    return (p.z > 8.97 && p.x < 4.78) || p.y < -0.7 || Math.abs(p.x) > 6.3 || p.z < -10 || p.z > 10
  }
  dispose() {
    this.queue.free()
    this.world.free()
  }
}
