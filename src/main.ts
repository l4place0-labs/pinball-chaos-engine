import RAPIER from '@dimforge/rapier3d-compat'
import { Scene } from './Scene'
import { GameManager } from './GameManager'
import { UIManager } from './UIManager'

async function boot() {
  await Promise.all([RAPIER.init(), document.fonts.load('900 18px Orbitron'), document.fonts.ready])
  const host = document.getElementById('stage')!
  const game = new GameManager()
  const scene = new Scene(host)
  const ui = new UIManager(game, scene)
  const resize = new ResizeObserver(() => {
    scene.resize()
  })
  let raf = 0,
    last = performance.now(),
    lastDraw = -100
  resize.observe(host)
  host.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    if (game.phase === 'playing') window.dispatchEvent(new Event('blur'))
  })
  host.addEventListener('webglcontextrestored', () => scene.resize(true))
  function frame(now: number) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.08334))
    last = now
    const frozen = ['paused', 'gameover'].includes(game.phase)
    const idle = game.phase === 'menu' || game.phase === 'ready'
    if (!document.hidden && (!frozen || scene.dirty)) {
      game.update(dt)
      ui.hud()
      if (scene.dirty || !idle || now - lastDraw >= (scene.low ? 65 : 31)) {
        scene.draw(game, frozen ? 0 : dt)
        lastDraw = now
      }
    }
    raf = requestAnimationFrame(frame)
  }
  frame(last)
  function dispose() {
    cancelAnimationFrame(raf)
    resize.disconnect()
    ui.dispose()
    scene.dispose()
    game.pm.dispose()
  }
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) dispose()
    },
    { once: true },
  )
  if (import.meta.hot) import.meta.hot.dispose(dispose)
}
boot().catch((err) => {
  console.error(err)
  const el = document.getElementById('loading')
  if (el) el.innerText = '启动失败，请使用支持 WebGL 2 的浏览器并开启硬件加速。'
})
