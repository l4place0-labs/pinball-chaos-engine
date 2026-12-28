import * as T from 'three'
import { Kit, blue, ice, gold, red, canvasMap } from './graphics'
import { deckPrint } from './deck'
import {
  sides,
  rails,
  ramp,
  guide,
  sling,
  bumpers,
  pins,
  shields,
  movers,
  lanes,
  XY,
  Target,
  FZ,
  FL,
  PIVOT,
  REST,
  R,
} from './layout'

export class Table {
  k = new Kit()
  fixed = new T.Group()
  flippers: T.Group[] = []
  actors = new Map<string, T.Group>()
  damage = new Map<string, T.Group>()
  lampMats: T.MeshBasicMaterial[] = []
  ball: T.Mesh
  shadow: T.Mesh
  aura: T.Mesh
  piston: T.Group
  constructor(public scene: T.Scene) {
    const k = this.k,
      m = k.mats,
      f = this.fixed
    scene.add(f)
    k.box(f, m.black, 0, -0.68, 0, 12.32, 1.16, 19.92, 0.22)
    k.box(f, m.alu, 0, -0.132, 0, 12.22, 0.18, 19.75, 0.068)
    k.plane(
      f,
      new T.MeshPhongMaterial({ map: deckPrint(), specular: 0x06101c, shininess: 32 }),
      0,
      0,
      0,
      12,
      20,
    )
    this.cabinet()
    this.orbit()
    this.targets()
    this.piston = k.group(scene, 5.27, 0, 7.83)
    k.box(this.piston, m.chrome, 0, 0.35, 0, 0.83, 0.48, 0.24, 0.06)
    k.box(this.piston, m.rubber, 0, 0.34, -0.12, 0.76, 0.36, 0.11, 0.04)
    k.box(this.piston, m.hot, 0, 0.605, 0, 0.63, 0.012, 0.05)
    k.box(this.piston, m.steel, 0, 0.32, 0.81, 0.23, 0.25, 1.51)
    for (const s of sides) this.lower(s)
    for (const t of shields) this.breakable(t)
    for (const t of movers) this.mover(t)
    k.batch(f)
    this.ball = k.mesh(
      scene,
      new T.SphereGeometry(R, 40, 28),
      new T.MeshStandardMaterial({
        color: 0xfbfcff,
        metalness: 0.94,
        roughness: 0.105,
        envMapIntensity: 2.75,
      }),
      5.27,
      R,
      7.31,
    )
    this.shadow = k.glow(scene, 0, 5.27, 0.024, 7.31, 1.22, 1.25, 1)
    this.aura = k.glow(scene, 0x6ddfff, 5.27, 0.077, 7.31, 1.22, 1.22, 0.82)
  }
  cabinet() {
    const k = this.k,
      m = k.mats,
      f = this.fixed
    for (const s of sides) {
      // Outer rails and individual LED channels
      k.box(f, m.dark, s * 6.02, 0.095, 0, 0.55, 0.91, 19.54, 0.1)
      k.box(f, m.steel, s * 6.21, 0.405, 0, 0.105, 0.32, 19.38, 0.04)
      k.box(f, m.rubber, s * 5.99, 0.55, 0, 0.31, 0.07, 19.52, 0.02)
      for (let j = 0; j < 5; j++) {
        const z = -7.68 + j * 3.83
        k.box(f, m.blue, s * 6, 0.57, z, 0.24, 0.073, 3.35, 0.03)
        k.box(f, m.sky, s * 6, 0.616, z, 0.118, 0.028, 3.31)
        k.box(f, m.light, s * 6, 0.633, z, 0.056, 0.012, 3.21)
        k.glow(f, blue, s * 6, 0.66, z, 0.86, 5, 0.65)
        k.box(f, m.alu, s * 6, 0.587, z + 1.88, 0.5, 0.147, 0.38, 0.042)
        k.bolt(f, s * 6, 0.67, z + 1.88, 0.092)
      }
      for (const z of [-8.85, -4.7, 0.95, 5.57, 8.72]) {
        k.box(f, m.black, s * 6.25, 0.192, z, 0.38, 1.025, 1.43, 0.082)
        k.box(f, m.alu, s * 6.3, 0.663, z, 0.286, 0.145, 1.23, 0.05)
        for (let i = -2; i <= 2; i++)
          k.box(
            f,
            i === 0 ? m.yellow : m.rubber,
            s * 6.31,
            0.744,
            z + 0.19 * i,
            0.209,
            0.024,
            0.093,
            0,
            0.26 * s,
          )
      }
      for (const z of [-8.86, 8.9]) {
        k.box(f, m.alu, s * 5.99, 0.6, z, 0.67, 0.25, 1.47, 0.085)
        k.box(f, m.black, s * 5.99, 0.73, z, 0.49, 0.06, 0.91, 0.015)
        for (let j = 0; j < 4; j++)
          k.box(f, m.amber, s * 5.99, 0.767, z + j * 0.204 - 0.31, 0.39, 0.025, 0.112, 0, -0.31 * s)
        for (const dz of [-0.6, 0.6]) k.bolt(f, s * 5.99, 0.73, z + dz, 0.095)
      }
      // Corner armor, wiring and hazard indicators
      k.prism(
        f,
        m.dark,
        [
          [s * 3.29, -9.55],
          [s * 5.73, -9.55],
          [s * 5.73, -7.06],
          [s * 4.84, -8.57],
        ],
        0,
        0.32,
      )
      for (let j = 0; j < 4; j++)
        k.box(
          f,
          j === 0 ? m.yellow : m.black,
          s * (4.84 + j * 0.181),
          0.36,
          -9.17 + j * 0.17,
          0.117,
          0.075,
          0.54,
          0.016,
          0.69 * s,
        )
      k.bolt(f, s * 5.46, 0.348, -9.26, 0.126)
    }
    k.box(f, m.dark, 0, 0.08, -9.72, 12.13, 1, 0.54, 0.115)
    k.box(f, m.steel, 0, 0.56, -9.73, 11.84, 0.085, 0.21)
    k.rail(f, m.alu, rails, 0.31, 0.219, 0.58)
    k.rail(f, m.chrome, rails, 0.614, 0.16, 0.066)
    k.rail(f, m.sky, rails, 0.659, 0.064, 0.036)
    for (const s of sides) {
      const r = rails.slice(1, 18).map(([x, z]): XY => [s * x, z])
      k.tube(
        f,
        m.chrome,
        r.map(([x, z]) => new T.Vector3(x, 0.92, z)),
        0.049,
      )
      for (let i = 1; i < 16; i += 4) {
        const [x, z] = r[i]
        k.cyl(f, m.black, x, 0.826, z, 0.095, 0.37, 12)
        k.bolt(f, x, 1.01, z)
        k.glow(f, blue, x, 0.78, z, 1.8, 1.8, 0.52)
      }
    }
    // Raised nameplate and rollover lights
    k.box(f, m.alu, 0, 0.89, -9.45, 5.42, 0.59, 1.02, 0.156)
    k.box(f, m.rubber, 0, 1.14, -9.39, 5.13, 0.184, 0.889, 0.09)
    const banner = canvasMap(1024, 170, (c) => {
      c.fillStyle = '#060d1a'
      c.fillRect(0, 0, 1024, 170)
      c.font = '900 106px Orbitron,sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#ffd062'
      c.shadowColor = '#ff7c00'
      c.shadowBlur = 21
      c.fillText('JACKPOT', 512, 125)
      for (const x of [105, 919]) {
        c.fillStyle = '#ffad0c'
        c.font = 'bold 99px sans-serif'
        c.fillText('★', x, 122)
      }
    })
    k.plane(f, new T.MeshBasicMaterial({ map: banner }), 0, 1.24, -9.37, 4.81, 0.8)
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        k.box(f, m.yellow, s * (2.88 + 0.26 * j), 0.653, -9.59, 0.131, 0.076, 0.35, 0, 0.31 * s)
      }
      k.glow(f, gold, s * 3.21, 0.7, -9.58, 2, 1, 0.62)
    }
    k.box(f, m.dark, 0, -0.1, 9.5, 12.24, 0.86, 0.81, 0.11)
    k.box(f, m.black, 0, 0.3, 9.54, 11.64, 0.11, 0.469, 0.055)
    k.box(f, m.steel, 0, 0.395, 9.74, 11.85, 0.097, 0.1)
    k.box(f, m.rubber, 0, 0.038, 8.88, 1.93, 0.104, 1.03, 0.045)
    for (const s of sides) {
      k.box(f, m.alu, s * 3.21, 0.356, 9.53, 4.03, 0.116, 0.47, 0.039)
      k.box(f, m.rubber, s * 3.21, 0.431, 9.51, 3.34, 0.04, 0.297)
      k.box(f, m.sky, s * 3.21, 0.46, 9.51, 3.06, 0.04, 0.092)
      k.glow(f, blue, s * 3.21, 0.49, 9.51, 5.36, 0.62)
      for (let i = 0; i < 4; i++) k.bolt(f, s * (0.86 + i * 1.55), 0.46, 9.53)
    }
    for (let j = -2; j <= 2; j++) k.box(f, m.warn, j * 0.25, 0.393, 9.51, 0.15, 0.08, 0.182)
    k.glow(f, red, 0, 0.46, 9.5, 2.73, 0.9, 0.54)
  }
  orbit() {
    const f = this.fixed,
      k = this.k,
      m = k.mats
    for (const s of sides) {
      const end = s === 1 ? 9.3 : 3.43
      const wall: XY[] = [
        [s * 4.68, -6.08],
        [s * 4.68, end],
      ]
      k.rail(f, m.dark, wall, 0.326, 0.19, 0.66)
      k.rail(f, m.chrome, wall, 0.682, 0.16, 0.083)
      k.rail(f, s === 1 ? m.yellow : m.sky, wall, 0.738, 0.065, 0.035)
      for (let i = -6; i < end; i += 2.34) {
        k.cyl(f, m.alu, s * 4.68, 0.41, i, 0.134, 0.786, 10)
        k.bolt(f, s * 4.68, 0.816, i)
      }
      const h = s === 1 ? 0.84 : 1.61
      k.box(f, m.glass, s * 5.24, h, -1.87, 1.04, 0.04, 6.94)
      for (const x of [4.8, 5.69]) k.box(f, m.steel, s * x, h + 0.04, -1.87, 0.045, 0.069, 7.03)
      for (const z of [-5.31, -3.01, 1.57]) {
        k.box(f, m.alu, s * 5.24, h + 0.06, z, 1.08, 0.17, 0.14, 0.026)
        k.box(f, s === 1 ? m.hot : m.light, s * 5.24, h + 0.16, z, 0.51, 0.03, 0.041)
        for (const x of [4.8, 5.69]) k.cyl(f, m.steel, s * x, h * 0.5, z, 0.058, h, 10)
      }
    }
    for (let i = 1; i < ramp.length; i++) {
      const [z, y] = ramp[i - 1],
        [z1, y1] = ramp[i],
        len = Math.hypot(z1 - z, y1 - y)
      const strip = k.group(f, -5.24, (y + y1) / 2, (z + z1) / 2)
      strip.rotation.x = -Math.atan2(y1 - y, z1 - z)
      k.box(strip, m.alu, 0, -0.064, 0, 1.02, 0.13, len)
      k.box(strip, m.dark, 0, 0.009, 0, 0.86, 0.015, len)
      for (const s of sides) {
        k.box(strip, m.chrome, s * 0.466, 0.164, 0, 0.059, 0.34, len)
        k.box(strip, m.sky, s * 0.466, 0.337, 0, 0.041, 0.018, len)
      }
      for (let j = -1; j <= 1; j++) {
        const point = j * 0.66
        k.rail(
          strip,
          j === 1 ? m.hot : m.light,
          [
            [-0.21, point],
            [0, point + 0.13],
            [0.21, point],
          ],
          0.03,
          0.062,
          0.021,
        )
      }
    }
    const spring = []
    for (let n = 0; n < 140; n++)
      spring.push(
        new T.Vector3(5.27 + 0.268 * Math.sin(n * 0.47), 0.344 + 0.26 * Math.cos(n * 0.47), 7.91 + n * 0.009),
      )
    k.tube(f, m.chrome, spring, 0.055, 180)
    k.glow(f, gold, 5.27, 0.052, 7.51, 1.48, 3, 0.49)
  }
  targets() {
    const f = this.fixed,
      k = this.k,
      m = k.mats
    for (const [i, { x, z }] of lanes.entries()) {
      const mat = new T.MeshBasicMaterial({ color: 0x228dff })
      this.lampMats.push(mat)
      k.ring(f, mat, x, 0.044, z, 0.39, 0.034, 24)
      k.glow(f, blue, x, 0.047, z, 1.62, 1.82)
      k.box(f, m.alu, x, 0.01, z + 0.65, 0.84, 0.037, 0.16, 0.018)
      k.box(f, mat, x, 0.041, z + 0.65, 0.71, 0.04, 0.088)
    }
    for (const { x, z } of pins) {
      k.cyl(f, m.black, x, 0.326, z, 0.174, 0.65, 12)
      k.cyl(f, m.yellow, x, 0.44, z, 0.183, 0.21, 12)
      k.bolt(f, x, 0.663, z, 0.131)
      k.glow(f, gold, x, 0.688, z, 1.03, 1.03)
    }
    for (const { x, z, id, r = 1 } of bumpers) {
      const yellow = !x,
        neon = yellow ? m.yellow : m.sky,
        lit = yellow ? m.hot : m.light,
        col = yellow ? gold : blue
      k.glow(f, 0, x, 0.021, z, 3.8, 3.8, 1)
      k.cyl(f, m.black, x, 0.086, z, r + 0.15, 0.17, 12, r + 0.09)
      k.ring(f, neon, x, 0.17, z, r + 0.049, 0.052)
      k.cyl(f, m.chrome, x, 0.245, z, r, 0.17, 40, r * 0.83)
      k.cyl(f, neon, x, 0.423, z, r * 0.76, 0.33)
      k.cyl(f, m.rubber, x, 0.39, z, r, 0.24)
      k.ring(f, m.steel, x, 0.501, z, r, 0.035)
      const g = k.group(this.scene, x, 0, z)
      this.actors.set(id, g)
      k.cyl(g, m.alu, 0, 0.635, 0, r, 0.179, 12, r + 0.036)
      k.cyl(g, m.chrome, 0, 0.726, 0, r + 0.038, 0.1, 12, r - 0.035)
      k.cyl(g, m.black, 0, 0.778, 0, r - 0.046, 0.06, 24)
      k.ring(g, neon, 0, 0.815, 0, r * 0.798, 0.093)
      k.ring(g, lit, 0, 0.866, 0, r * 0.794, 0.054)
      k.cyl(g, yellow ? m.amber : m.blue, 0, 0.855, 0, r * 0.65, 0.111, 32, r * 0.56)
      k.cyl(g, m.rubber, 0, 0.925, 0, r * 0.529, 0.064, 32, r * 0.47)
      k.ring(g, m.chrome, 0, 0.947, 0, r * 0.476, 0.017, 28)
      k.cyl(g, neon, 0, 0.972, 0, r * 0.354, 0.039, 8, r * 0.313)
      k.cyl(g, lit, 0, 0.995, 0, r * 0.202, 0.017, 8)
      for (let i = 0; i < 6; i++) {
        const dx = Math.sin(i * 1.047),
          dz = Math.cos(i * 1.047)
        k.box(g, m.dark, r * 0.88 * dx, 0.893, r * 0.88 * dz, 0.15, 0.082, 0.24, 0.026, -i * 1.047)
        k.bolt(g, r * 0.924 * dx, 0.937, r * 0.924 * dz, 0.055)
      }
      k.glow(g, col, 0, 1.036, 0, 2.25, 2.25, 0.67)
      k.glow(f, col, x, 0.22, z, 4, 4, 0.74)
      k.batch(g)
    }
  }
  lower(s: number) {
    const k = this.k,
      m = k.mats,
      f = this.fixed,
      p = guide(s)
    k.prism(f, m.dark, [...p, [s * 1.49, 8.61], [s * 4.63, 8.61], [s * 4.63, 5.61]], 0.015, 0.162)
    k.rail(
      f,
      m.alu,
      [
        [s * 2.5, 6.66],
        [s * 1.42, 8.68],
        [s * 4.59, 8.68],
      ],
      0.188,
      0.127,
      0.147,
    )
    k.rail(
      f,
      m.warn,
      [
        [s * 1.9, 7.86],
        [s * 1.47, 8.63],
      ],
      0.272,
      0.053,
      0.039,
    )
    k.glow(f, red, s * 1.67, 0.288, 8.24, 0.78, 1.77, 0.57, s * 0.484)
    k.bolt(f, s * 4.41, 0.22, 8.37)
    k.bolt(f, s * 1.92, 0.22, 8.37)
    k.rail(f, m.alu, p, 0.29, 0.26, 0.59)
    k.rail(f, m.chrome, p, 0.603, 0.19, 0.072)
    k.rail(f, m.sky, p, 0.66, 0.085, 0.041)
    k.tube(
      f,
      m.chrome,
      p.map(([x, z]) => new T.Vector3(x, 0.87, z)),
      0.047,
      16,
    )
    for (const [x, z] of p) {
      k.cyl(f, m.black, x, 0.46, z, 0.108, 0.9, 12)
      k.bolt(f, x, 0.922, z)
    }
    for (let j = 0; j < 7; j++) {
      k.box(
        f,
        m.rubber,
        s * (2.37 + j * 0.304),
        0.201,
        8.127 - j * 0.13,
        0.15,
        0.083,
        0.41 + j * 0.16,
        0.028,
        s * 0.33,
      )
      k.box(
        f,
        j < 2 ? m.warn : m.alu,
        s * (2.37 + j * 0.304),
        0.242,
        8.104 - j * 0.13,
        0.065,
        0.038,
        0.29 + j * 0.16,
        0,
        s * 0.33,
      )
    }
    const ps = sling(s),
      cx = s * 3.288,
      cz = 4.1
    const scaled = (d: number) => ps.map(([x, z]): XY => [cx + (x - cx) * d, cz + (z - cz) * d])
    const edge = (d: number) => {
      const p = scaled(d)
      return [...p, p[0]]
    }
    k.prism(f, m.rubber, ps, 0, 0.38, 0.077)
    k.rail(f, m.yellow, edge(1), 0.4, 0.11, 0.13, 0.02)
    k.prism(f, m.steel, ps, 0.455, 0.135, 0.034)
    k.prism(f, m.black, scaled(0.86), 0.592, 0.077)
    k.rail(f, m.sky, edge(0.73), 0.702, 0.087, 0.069)
    k.rail(f, m.light, edge(0.72), 0.746, 0.043, 0.016)
    k.prism(f, m.blue, scaled(0.56), 0.67, 0.024)
    for (let j = 0; j < 3; j++)
      k.box(
        f,
        m.light,
        cx + s * (j - 1) * 0.107,
        0.737,
        cz - (j - 1) * 0.219,
        0.34 - j * 0.049,
        0.035,
        0.119,
        0,
        0.44 * s,
      )
    k.glow(f, blue, cx, 0.784, cz, 1.8, 3.06, 0.46, s * 0.44)
    for (const [x, z] of scaled(0.9)) k.bolt(f, x, 0.71, z, 0.085)

    k.cyl(f, m.rubber, s * PIVOT, 0.112, FZ, 0.434, 0.191)
    k.ring(f, m.sky, s * PIVOT, 0.216, FZ, 0.393, 0.037, 32)
    const arm = k.group(this.scene, s * PIVOT, 0, FZ)
    arm.rotation.y = s * REST
    this.flippers.push(arm)
    const blade = (r: number): XY[] => {
      let list: XY[] = []
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / 10
        list.push([-s * (FL + r * 0.74 * Math.cos(a)), r * 0.74 * Math.sin(a)])
      }
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI / 2 + (Math.PI * i) / 10
        list.push([-s * r * Math.cos(a), r * Math.sin(a)])
      }
      return list
    }
    k.prism(arm, m.rubber, blade(0.319), 0.067, 0.235, 0.042)
    k.prism(arm, m.amber, blade(0.315), 0.235, 0.184, 0.046)
    k.prism(arm, m.hot, blade(0.279), 0.422, 0.055, 0.012)
    k.prism(arm, m.amber, blade(0.219), 0.489, 0.04, 0.016)
    k.box(arm, m.hot, -s * 1.21, 0.553, 0, 1.43, 0.031, 0.078, 0.012)
    k.cyl(arm, m.black, 0, 0.527, 0, 0.217, 0.108, 24)
    k.bolt(arm, 0, 0.595, 0, 0.146)
    k.glow(arm, gold, -s * 1.13, 0.573, 0, 3.17, 0.77, 0.36)
    k.batch(arm)
  }
  mover(t: Target) {
    const k = this.k,
      m = k.mats,
      g = k.group(this.scene, t.x, 0, t.z)
    this.actors.set(t.id, g)
    const w = t.w!,
      d = t.d!,
      slide = t.kind === 'moving'
    k.glow(g, 0, 0, 0.026, 0, w * 1.7, 1.13, 0.88)
    k.box(g, m.black, 0, 0.257, 0, w, 0.461, d, 0.086)
    k.box(g, m.steel, 0, 0.51, 0, w, 0.099, d, 0.041)
    for (const s of sides) {
      k.box(g, slide ? m.blue : m.amber, s * w * 0.38, 0.389, 0, 0.35, 0.48, d + 0.052, 0.052)
      k.box(g, slide ? m.light : m.hot, s * w * 0.38, 0.639, 0, 0.19, 0.047, d * 0.76, 0.019)
      k.glow(g, slide ? blue : gold, s * w * 0.38, 0.69, 0, 0.82, 0.67, 0.47)
    }
    if (!slide) {
      k.cyl(g, m.black, 0, 0.569, 0, 0.226, 0.26, 12)
      k.ring(g, t.kind === 'spinner' ? m.sky : m.yellow, 0, 0.699, 0, 0.172, 0.039, 18)
      k.bolt(g, 0, 0.709, 0, 0.112)
    } else {
      k.box(this.fixed, m.black, 0, 0.026, t.z, 4.24, 0.063, 0.184, 0.026)
      k.box(this.fixed, m.alu, 0, 0.067, t.z, 4.14, 0.026, 0.069)
      for (let j = -2; j <= 2; j++) k.box(g, m.sky, j * 0.115, 0.574, 0, 0.047, 0.025, 0.224, 0, 0.31)
    }
  }
  breakable(t: Target) {
    const k = this.k,
      m = k.mats,
      g = k.group(this.scene, t.x, 0, t.z)
    this.actors.set(t.id, g)
    g.rotation.y = -(t.a || 0)
    const h = k.group(g)
    this.damage.set(t.id, h)
    h.visible = false
    k.glow(g, 0, 0, 0.036, 0, 2.23, 1.5, 0.91)
    if (t.kind === 'glass') {
      k.box(g, m.glass, 0, 0.429, 0, 1.82, 0.823, 0.23, 0.021)
      k.box(g, m.sky, 0, 0.19, 0, 1.8, 0.167, 0.22)
      for (const s of sides) {
        k.box(g, m.chrome, s * 0.873, 0.409, 0, 0.103, 0.839, 0.337, 0.033)
        k.box(g, m.light, 0, 0.848, s * 0.104, 1.77, 0.036, 0.046)
        k.rail(
          h,
          m.light,
          [
            [s * 0.62, 0.137],
            [s * 0.326, -0.083],
            [s * 0.18, 0.097],
            [0, 0],
          ],
          0.885,
          0.048,
          0.024,
        )
      }
      k.glow(g, blue, 0, 0.877, 0, 2.71, 1.1, 0.68)
    } else if (t.kind === 'metal' || t.kind === 'wood') {
      const wood = t.kind === 'wood'
      const wall = wood ? k.metal(0xb4581b, 0.06, 0.74) : m.alu
      k.box(g, m.black, 0, 0.326, 0, 1.19, 0.635, 0.48, 0.039)
      for (let i = 0; i < 5; i++) {
        k.box(g, wall, (i - 2) * 0.229, 0.419, 0, 0.212, 0.664, 0.497, 0.024)
        k.box(
          g,
          wood ? k.metal(0xf59639, 0.1, 0.66) : m.yellow,
          (i - 2) * 0.202,
          0.769,
          0,
          0.103,
          0.034,
          0.446,
          0,
          0.443,
        )
      }
      for (const s of sides) {
        k.box(g, wood ? wall : m.chrome, s * 0.515, 0.452, 0, 0.108, 0.707, 0.547, 0.023)
        k.bolt(g, s * 0.512, 0.81, 0, 0.048)
      }
      k.box(h, m.warn, 0, 0.789, 0, 0.79, 0.066, 0.063)
    } else {
      const cell = t.kind === 'cell',
        tint = cell ? m.yellow : m.sky
      k.cyl(g, m.black, 0, 0.28, 0, 0.49, 0.548, 8)
      k.cyl(g, tint, 0, 0.42, 0, 0.519, 0.179, 8)
      k.cyl(g, m.alu, 0, 0.59, 0, 0.524, 0.18, 8, 0.43)
      k.cyl(g, m.rubber, 0, 0.697, 0, 0.374, 0.064, 14)
      k.ring(g, tint, 0, 0.754, 0, 0.321, 0.032, cell ? 8 : 20)
      for (let j = 0; j < 3; j++) {
        if (cell) k.box(g, m.hot, 0, 0.757, (j - 1) * 0.123, 0.242, 0.039, 0.059)
        else k.box(g, m.steel, 0, 0.764, 0, 0.47, 0.081, 0.113, 0.023, (j * Math.PI) / 3)
      }
      k.glow(g, cell ? gold : blue, 0, 0.837, 0, 1.31, 1.31, 0.71)
      k.glow(h, red, 0, 0.86, 0, 2.41, 2.41, 0.9)
      k.ring(h, m.warn, 0, 0.81, 0, 0.409, 0.061, 8)
    }
  }
}
