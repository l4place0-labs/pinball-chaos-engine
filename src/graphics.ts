import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { XY } from './layout'

export const blue = 0x17b7ff,
  ice = 0xa5f5ff,
  gold = 0xff9a13,
  lemon = 0xffed95,
  red = 0xff4221
export function canvasMap(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const can = document.createElement('canvas')
  can.width = w
  can.height = h
  paint(can.getContext('2d')!)
  const t = new T.CanvasTexture(can)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function workshop() {
  // Contrasting long softboxes and a dark horizon for polished steel
  const tex = canvasMap(384, 192, (c) => {
    c.scale(0.375, 0.375)
    const grad = c.createLinearGradient(0, 0, 0, 512)
    ;['#779cd3', '#1a2e4a', '#040915', '#587598', '#060b15', '#010410'].forEach((col, i) =>
      grad.addColorStop([0, 0.22, 0.45, 0.51, 0.59, 1][i], col),
    )
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 512)
    for (const [x, y, w, h] of [
      [0, 90, 390, 30],
      [430, 45, 512, 73],
      [8, 162, 41, 110],
      [232, 140, 64, 99],
      [550, 130, 27, 123],
      [741, 163, 240, 9],
      [886, 180, 25, 70],
      [125, 270, 440, 6],
      [300, 302, 200, 38],
      [710, 286, 140, 30],
    ]) {
      c.fillStyle = y > 265 ? '#3972ad' : '#fff'
      c.fillRect(x, y, w, h)
    }
    c.fillStyle = '#ff971f'
    c.fillRect(600, 213, 82, 16)
    c.fillRect(291, 199, 155, 9)
  })
  tex.mapping = T.EquirectangularReflectionMapping
  return tex
}
type Material = T.Material
export class Kit {
  materials = new Map<string, Material>()
  geometries = new Map<string, T.BufferGeometry>()
  mats = {
    steel: this.metal(0x9cabbc, 0.81, 0.27),
    chrome: this.metal(0xe1edff, 0.94, 0.16),
    alu: this.metal(0x5b7089, 0.78, 0.29),
    black: this.metal(0x101826, 0.69, 0.34),
    rubber: this.metal(0x060a11, 0.18, 0.66),
    dark: this.metal(0x263449, 0.74, 0.37),
    amber: this.metal(0xff8206, 0.36, 0.27),
    blue: this.metal(0x0c66ac, 0.54, 0.22),
    glass: new T.MeshStandardMaterial({
      metalness: 0.39,
      roughness: 0.16,
      color: 0x8bd7fc,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    light: this.led(ice),
    hot: this.led(lemon),
    sky: this.led(blue),
    yellow: this.led(gold),
    warn: this.led(red),
  }
  glowTex = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    ;[1, 0.58, 0.21, 0.07, 0].forEach((a, i) =>
      g.addColorStop([0, 0.16, 0.39, 0.64, 1][i], 'rgba(255,255,255,' + a + ')'),
    )
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  metal(color: number, metalness = 0.7, roughness = 0.36) {
    const key = color + 'm' + metalness + ':' + roughness
    if (!this.materials.has(key))
      this.materials.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }))
    return this.materials.get(key)!
  }
  led(color: number) {
    const key = 'l' + color
    if (!this.materials.has(key)) this.materials.set(key, new T.MeshBasicMaterial({ color }))
    return this.materials.get(key)!
  }
  geo(key: string, build: () => T.BufferGeometry) {
    if (!this.geometries.has(key)) this.geometries.set(key, build())
    return this.geometries.get(key)!
  }
  mesh(o: T.Object3D, geo: T.BufferGeometry, mat: Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    o.add(m)
    return m
  }
  group(o: T.Object3D, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    o.add(g)
    g.position.set(x, y, z)
    return g
  }
  box(
    o: T.Object3D,
    m: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    b = 0,
    a = 0,
  ) {
    const geo = b
      ? this.geo([w, h, d, b].join('_'), () => new RoundedBoxGeometry(w, h, d, 1, b))
      : this.geo('box', () => new T.BoxGeometry())
    const item = this.mesh(o, geo, m, x, y, z)
    if (!b) item.scale.set(w, h, d)
    item.rotation.y = -a
    return item
  }
  cyl(o: T.Object3D, m: Material, x: number, y: number, z: number, r: number, h: number, n = 32, r2 = r) {
    const geo = this.geo('c' + n + '/' + r2 / r, () => new T.CylinderGeometry(r2 / r, 1, 1, n))
    const item = this.mesh(o, geo, m, x, y, z)
    item.scale.set(r, h, r)
    return item
  }
  ring(o: T.Object3D, m: Material, x: number, y: number, z: number, r: number, t: number, n = 48) {
    const geo = this.geo('r' + r + '/' + t + '/' + n, () => new T.TorusGeometry(r, t, 6, n))
    const item = this.mesh(o, geo, m, x, y, z)
    item.rotation.x = Math.PI / 2
    return item
  }
  rail(o: T.Object3D, m: Material, ps: XY[], y: number, w: number, h: number, b = 0) {
    for (let i = 1; i < ps.length; i++) {
      const [x, z] = ps[i - 1],
        [u, v] = ps[i]
      this.box(
        o,
        m,
        (x + u) / 2,
        y,
        (z + v) / 2,
        Math.hypot(u - x, v - z) + Math.min(0.044, w * 0.36),
        h,
        w,
        b,
        Math.atan2(v - z, u - x),
      )
    }
  }
  tube(o: T.Object3D, m: Material, p: T.Vector3[], r: number, n = 0) {
    const curve = new T.CatmullRomCurve3(p)
    return this.mesh(o, new T.TubeGeometry(curve, n || p.length * 2, r, 7, false), m, 0, 0, 0)
  }
  prism(o: T.Object3D, m: Material, ps: XY[], y: number, h: number, b = 0.02) {
    const path = new T.Shape(ps.map(([x, z]) => new T.Vector2(x, -z)))
    const g = new T.ExtrudeGeometry(path, { depth: h, bevelThickness: b, bevelSize: b, bevelSegments: 1 })
    const item = this.mesh(o, g, m, 0, y, 0)
    item.rotation.x = -Math.PI / 2
    return item
  }
  plane(o: T.Object3D, m: Material, x: number, y: number, z: number, w: number, h: number, a = 0) {
    const item = this.mesh(
      o,
      this.geo('plane', () => new T.PlaneGeometry()),
      m,
      x,
      y,
      z,
    )
    item.rotation.order = 'YXZ'
    item.rotation.x = -Math.PI / 2
    item.rotation.y = -a
    item.scale.set(w, h, 1)
    return item
  }
  glow(
    o: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    strength = 0.52,
    a = 0,
  ) {
    const key = 'g' + color + '/' + strength
    if (!this.materials.has(key))
      this.materials.set(
        key,
        new T.MeshBasicMaterial({
          color,
          map: this.glowTex,
          transparent: true,
          opacity: strength,
          depthWrite: false,
          blending: color ? T.AdditiveBlending : T.NormalBlending,
        }),
      )
    return this.plane(o, this.materials.get(key)!, x, y, z, w, h, a)
  }
  bolt(o: T.Object3D, x: number, y: number, z: number, r = 0.078) {
    this.cyl(o, this.mats.rubber, x, y, z, r * 1.27, 0.022, 12)
    this.cyl(o, this.mats.chrome, x, y + 0.025, z, r, 0.036, 8, r * 0.87)
    this.cyl(o, this.mats.black, x, y + 0.045, z, r * 0.47, 0.006, 6)
  }
  // Bake fixed subassemblies once. Object lifetimes are independent of their draw calls.
  batch(root: T.Group) {
    const perMat = new Map<Material, T.BufferGeometry[]>()
    root.updateWorldMatrix(true, true)
    const inv = root.matrixWorld.clone().invert()
    root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      const orig = m.geometry as T.BufferGeometry
      const geo = orig.index ? orig.toNonIndexed() : orig.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
      if (!perMat.has(m.material)) perMat.set(m.material, [])
      perMat.get(m.material)!.push(geo)
    })
    root.clear()
    for (const [mat, geos] of perMat) {
      const merged = mergeGeometries(geos)!
      this.mesh(root, merged, mat, 0, 0, 0)
      geos.forEach((g) => g.dispose())
    }
  }
}
