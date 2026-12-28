import * as T from 'three'
import { canvasMap } from './graphics'

// On CPU-based WebGL or economy mode, render the cabinet once per viewport.
// The playfield still uses its perspective camera, live 3D actors and the same Rapier world.
export class StaticPass {
  private cache: T.WebGLRenderTarget
  private layer = new T.Scene()
  private screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private plane: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private dirty = true
  private tint = new T.Color()
  private caps = new Map<number, T.Texture>()
  private originals = new Map<T.Mesh, T.Material>()
  constructor(
    private renderer: T.WebGLRenderer,
    private fixed: T.Group,
  ) {
    this.cache = new T.WebGLRenderTarget(1, 1, { samples: 4 })
    this.cache.texture.colorSpace = T.SRGBColorSpace
    this.plane = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        map: this.cache.texture,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    )
    this.layer.add(this.plane)
  }
  static software(r: T.WebGLRenderer) {
    const gl = r.getContext(),
      debug = gl.getExtension('WEBGL_debug_renderer_info')
    return (
      debug &&
      /swiftshader|llvmpipe|software rasterizer/i.test(String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
    )
  }
  simplify(scene: T.Scene) {
    const converted = new Map<T.Material, T.Material>()
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return
      const m = obj.material
      if (!(m instanceof T.MeshStandardMaterial)) return
      this.originals.set(obj, m)
      if (!converted.has(m)) {
        const type = m.metalness > 0.9 ? 2 : m.metalness > 0.53 ? 1 : 0
        if (!this.caps.has(type)) this.caps.set(type, this.studio(type))
        const material = new T.MeshMatcapMaterial({
          color: m.color,
          matcap: this.caps.get(type),
          transparent: m.transparent,
          opacity: m.opacity,
          depthWrite: m.depthWrite,
          side: m.side,
        })
        material.color.multiplyScalar(type === 2 ? 1.6 : type === 1 ? 1.44 : 1.21)
        converted.set(m, material)
      }
      obj.material = converted.get(m)!
    })
  }
  private studio(type: number) {
    return canvasMap(192, 192, (c) => {
      const img = c.createImageData(192, 192)
      for (let j = 0; j < 192; j++)
        for (let i = 0; i < 192; i++) {
          const x = (i - 95.5) / 96,
            y = (95.5 - j) / 96,
            z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
          const u = 2 * z * x,
            v = 2 * z * y,
            f = 2 * z * z - 1
          const top = Math.max(0, 0.67 * z + 0.61 * y - 0.28 * x)
          const soft = 0.14 + 0.76 * top + 0.22 * Math.max(0, 0.47 * x - 0.53 * y + 0.3 * z)
          const strip = Math.max(0, 1 - Math.abs(v - 0.57) * 5) + Math.max(0, 1 - Math.abs(v + 0.48) * 13)
          const rim = Math.pow(1 - z, 3)
          const lightbox =
            (v > 0.31 && v < 0.74 && f > -0.34) || (Math.abs(u) > 0.74 && f > 0) || (v > -0.57 && v < -0.49)
              ? 1
              : 0
          const env = 0.11 + 0.13 * z + 0.32 * Math.max(0, v) + 0.54 * strip + 0.8 * lightbox + 0.69 * rim
          const q =
            255 * (type === 2 ? env : type === 1 ? 0.53 * soft + 0.47 * env : soft + strip * 0.2 + rim * 0.27)
          const a = (j * 192 + i) * 4
          img.data[a] = q * 0.94
          img.data[a + 1] = q
          img.data[a + 2] = q * 1.1
          img.data[a + 3] = 255
        }
      c.putImageData(img, 0, 0)
    })
  }
  invalidate() {
    this.dirty = true
  }
  draw(scene: T.Scene, camera: T.PerspectiveCamera, boost: boolean) {
    const r = this.renderer
    const zoom = camera.zoom,
      dx = camera.position.x,
      dy = camera.position.y - 37
    camera.zoom = 1
    camera.position.x = 0
    camera.position.y = 37
    camera.updateProjectionMatrix()
    r.domElement.style.transform = 'translate(' + -dx * 1.8 + '%,' + dy * 1.4 + '%) scale(' + zoom + ')'
    if (this.dirty) {
      const size = r.getDrawingBufferSize(new T.Vector2())
      this.cache.setSize(size.x, size.y)
      const visible = scene.children.filter((c) => c.visible && c !== this.fixed && !(c instanceof T.Light))
      for (const o of visible) o.visible = false
      this.fixed.visible = true
      r.setRenderTarget(this.cache)
      r.render(scene, camera)
      r.setRenderTarget(null)
      for (const o of visible) o.visible = true
      this.fixed.visible = false
      this.dirty = false
    }
    this.plane.material.color.copy(this.tint.setHex(boost ? 0xffd8b3 : 0xffffff))
    r.autoClear = false
    r.clear()
    r.render(this.layer, this.screen)
    r.render(scene, camera)
    r.autoClear = true
  }
  release() {
    this.fixed.visible = true
    this.renderer.domElement.style.transform = ''
    this.dirty = true
  }
  dispose() {
    const converted = new Set<T.Material>()
    for (const [mesh, m] of this.originals) {
      converted.add(mesh.material as T.Material)
      mesh.material = m
    }
    converted.forEach((m) => m.dispose())
    this.caps.forEach((t) => t.dispose())
    this.cache.dispose()
    this.plane.material.dispose()
    this.plane.geometry.dispose()
  }
}
