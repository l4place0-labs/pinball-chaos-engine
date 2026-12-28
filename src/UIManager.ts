import { AudioManager, Settings } from './AudioManager'
import { Cue, GameManager } from './GameManager'
import { Scene } from './Scene'
import { Hit, levels } from './ScoreManager'
import { maxScoreTime } from './layout'

const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
function setText(id: string, value: string) {
  const el = find(id)
  if (el.textContent !== value) el.textContent = value
}
function setIcon(id: string, icon: string, label: string) {
  const el = find(id)
  el.querySelector('use')!.setAttribute('href', '#' + icon)
  el.title = label
  el.setAttribute('aria-label', label)
}
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('chaos.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function write(k: string, value: unknown) {
  try {
    localStorage.setItem('chaos.' + k, JSON.stringify(value))
  } catch {}
}
const format = (n: number) => String(n).padStart(7, '0')
const modalNames = { help: '操作说明', prefs: '游戏设置', pause: '游戏暂停', end: '本局结算' }
type View = keyof typeof modalNames
export class UIManager {
  prefs: Settings = read('prefs', {
    fx: 0.7,
    music: 0.43,
    muted: false,
    low: false,
    shake: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  })
  audio = new AudioManager(this.prefs)
  best = read('record', 0)
  modal = find<HTMLDialogElement>('dialog')
  private screen?: View
  private previous?: View
  private popup = 0
  private popups = Array.from({ length: 16 }, () => {
    const el = document.createElement('span')
    el.className = 'float'
    find('popups').append(el)
    return el
  })
  private meter = Array.from({ length: 16 }, () => find('meter').appendChild(document.createElement('i')))
  private holdSets = [new Set<string>(), new Set<string>()]
  private abort = new AbortController()
  private lastHUD = ''
  private lastTime = -1
  constructor(
    public game: GameManager,
    public scene: Scene,
  ) {
    game.onCue = this.cue
    game.onHit = this.hit
    this.controls()
    this.settings()
    this.scene.quality(this.prefs.low)
    this.refreshSettings()
    this.hud()
    const embers = document.querySelector('.embers')!
    for (let i = 0; i < 53; i++) {
      const e = document.createElement('i')
      e.style.cssText =
        'left:' +
        Math.random() * 100 +
        '%;bottom:' +
        Math.random() ** 2 * 41 +
        '%;animation-duration:' +
        (4 + Math.random() * 6) +
        's;animation-delay:-' +
        Math.random() * 10 +
        's;'
      embers.append(e)
    }
    find('loading').remove()
    find<HTMLButtonElement>('start').disabled = false
  }
  private listen(node: EventTarget, type: string, fn: (e: any) => void) {
    node.addEventListener(type, fn, { signal: this.abort.signal })
  }
  private clearHeld() {
    this.holdSets.forEach((s, i) => {
      s.clear()
      this.game.hold(i, false)
    })
    document.querySelectorAll('.down').forEach((b) => b.classList.remove('down'))
  }
  private hold(index: number, id: string, down: boolean) {
    const set = this.holdSets[index]
    if (down) set.add(id)
    else set.delete(id)
    this.game.hold(index, set.size > 0)
    document.querySelector('[data-side="' + index + '"]')!.classList.toggle('down', set.size > 0)
    document.querySelectorAll('.keys kbd')[index].classList.toggle('down', set.size > 0)
  }
  private launch() {
    this.audio.unlock()
    if (this.game.phase === 'playing') this.pause()
    else this.game.launch()
  }
  private pause() {
    if (!this.modal.open && ['ready', 'playing', 'lost'].includes(this.game.phase)) {
      this.clearHeld()
      this.game.pause()
      this.open('pause')
    }
  }
  private controls() {
    const g = this.game
    const side = (k: string) =>
      ['KeyA', 'ArrowLeft'].includes(k) ? 0 : ['KeyD', 'ArrowRight'].includes(k) ? 1 : -1
    this.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
      const key = e.code,
        index = side(key)
      if (key === 'Escape') {
        e.preventDefault()
        if (e.repeat) return
        if (this.modal.open) {
          if (this.screen !== 'end') this.close()
        } else this.pause()
        return
      }
      if (key === 'KeyR' && !e.repeat) {
        if (this.screen === 'prefs' || this.screen === 'help') return
        this.act('restart')
        return
      }
      if (this.modal.open) return
      if (key === 'Space' || index >= 0) {
        e.preventDefault()
        if (e.repeat) return
        this.audio.unlock()
        if (index >= 0) this.hold(index, key, true)
        else g.launch()
      }
    })
    this.listen(window, 'keyup', (e: KeyboardEvent) => {
      const i = side(e.code)
      if (i >= 0) this.hold(i, e.code, false)
    })
    const lose = () => {
      this.clearHeld()
      if (!this.modal.open) this.pause()
      else if (this.screen !== 'end' && !this.previous && this.game.phase === 'paused')
        this.previous = 'pause'
    }
    this.listen(window, 'blur', lose)
    this.listen(window, 'pagehide', () => write('record', this.best))
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) lose()
    })
    this.listen(window, 'pointerdown', () => this.audio.unlock())
    this.listen(find('start'), 'click', () => this.launch())
    this.listen(find('compactPause'), 'click', () => this.pause())
    this.listen(find('help'), 'click', () => this.open('help'))
    this.listen(find('settings'), 'click', () => this.open('prefs'))
    this.listen(find('closeModal'), 'click', () => this.close())
    this.listen(find('shoot'), 'click', () => g.launch())
    this.listen(this.modal, 'cancel', (e) => e.preventDefault())
    this.listen(this.modal, 'click', (e) => {
      const action = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do
      if (action) this.act(action)
    })
    const fullButton = find('fullScreen')
    if (!document.fullscreenEnabled) fullButton.hidden = true
    this.listen(fullButton, 'click', async () => {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
        else await document.exitFullscreen()
      } catch {
        this.notice('当前浏览器不支持全屏')
      }
    })
    this.listen(document, 'fullscreenchange', () => {
      const active = !!document.fullscreenElement
      setIcon('fullScreen', active ? 'shrink' : 'full', active ? '退出全屏' : '全屏')
    })
    for (const node of [find('stage'), ...document.querySelectorAll<HTMLElement>('[data-side]')]) {
      this.listen(node, 'pointerdown', (e: PointerEvent) => {
        if (e.button !== 0 || !['playing', 'ready'].includes(g.phase)) return
        e.preventDefault()
        const index = node.dataset.side ? Number(node.dataset.side) : Number(e.clientX > innerWidth / 2)
        node.setPointerCapture(e.pointerId)
        this.hold(index, 'p' + e.pointerId, true)
      })
      const release = (e: PointerEvent) => {
        const id = 'p' + e.pointerId
        for (const i of [0, 1]) if (this.holdSets[i].has(id)) this.hold(i, id, false)
      }
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
        this.listen(node, name, release)
      this.listen(node, 'contextmenu', (e) => e.preventDefault())
    }
  }
  private act(action: string) {
    if (action === 'close') this.close()
    if (action === 'restart' || action === 'menu') {
      this.audio.unlock()
      write('record', this.best)
      this.previous = this.screen = undefined
      this.modal.close()
      this.clearHeld()
      if (action === 'menu') this.game.menu()
      else {
        this.game.start()
        this.game.launch()
      }
    }
    if (action === 'prefs') this.open('prefs')
  }
  private open(view: View) {
    if (this.screen === 'pause' && view === 'prefs') this.previous = 'pause'
    if (view !== 'end' && ['playing', 'ready', 'lost'].includes(this.game.phase)) {
      this.clearHeld()
      this.game.pause()
    }
    this.screen = view
    setText('modalTitle', modalNames[view])
    for (const n of Object.keys(modalNames)) find(n + 'Content').style.display = n === view ? 'block' : 'none'
    find('closeModal').style.display = view === 'end' ? 'none' : 'inline-flex'
    if (!this.modal.open) this.modal.showModal()
    this.modal.scrollTop = 0
    if (view === 'end' || view === 'pause')
      this.modal.querySelector<HTMLButtonElement>('#' + view + 'Content .primary')?.focus()
  }
  private close() {
    if (this.previous) {
      const p = this.previous
      this.previous = undefined
      this.open(p)
      return
    }
    if (this.screen === 'end') return
    this.modal.close()
    this.screen = undefined
    if (this.game.phase === 'paused') this.game.pause()
  }
  private settings() {
    for (const name of ['music', 'fx'] as const) {
      const slider = find<HTMLInputElement>(name)
      this.listen(slider, 'input', () => {
        this.prefs[name] = slider.valueAsNumber / 100
        this.prefs.muted = false
        this.audio.unlock()
        this.refreshSettings()
      })
      if (name === 'fx') this.listen(slider, 'change', () => this.audio.cue('left'))
    }
    for (const n of ['high', 'low'])
      this.listen(find(n), 'click', () => {
        this.prefs.low = n === 'low'
        this.scene.quality(this.prefs.low)
        this.refreshSettings()
      })
    this.listen(find('audio'), 'click', () => {
      this.prefs.muted = !this.prefs.muted
      this.refreshSettings()
      if (!this.prefs.muted) this.audio.cue('left')
    })
    this.listen(find('shake'), 'click', () => {
      this.prefs.shake = !this.prefs.shake
      this.refreshSettings()
    })
  }
  private refreshSettings() {
    const p = this.prefs
    setIcon('audio', p.muted ? 'mute' : 'speaker', p.muted ? '取消静音' : '静音')
    for (const k of ['music', 'fx'] as const) {
      const n = Math.round(p[k] * 100)
      find<HTMLInputElement>(k).value = String(n)
      setText(k + 'Val', n + '%')
    }
    find('shake').setAttribute('aria-checked', String(p.shake))
    for (const n of ['high', 'low']) {
      const on = (n === 'low') === p.low
      find(n).classList.toggle('on', on)
      find(n).setAttribute('aria-pressed', String(on))
    }
    this.scene.view.shake = p.shake
    this.audio.sync()
    write('prefs', p)
  }
  private clearFX() {
    this.scene.fx.reset()
    for (const el of [...this.popups, find('notice'), find('jackpot')]) {
      for (const a of el.getAnimations()) a.cancel()
      if (el.classList.contains('float')) el.style.opacity = '0'
      else el.style.display = 'none'
    }
  }
  private cue = (cue: Cue) => {
    const g = this.game,
      s = g.score
    this.audio.cue(cue)
    if (cue === 'serve' || cue === 'menu') {
      this.clearFX()
      this.clearHeld()
    }
    if (cue === 'launch') this.scene.fx.burst(5.27, 0.5, 7.28, 0xffbb22, 13)
    if (cue === 'lost' || cue === 'end') {
      this.clearHeld()
      this.best = Math.max(s.total, this.best)
      write('record', this.best)
      if (cue === 'lost') this.notice('弹珠掉落　剩余 ' + g.balls + ' 颗', 960)
      else {
        setText('finalScore', s.total.toLocaleString('en-US'))
        setText('finalCombo', String(s.combo.best))
        setText('finalBroken', String(s.destroyed))
        setText('finalSpecial', String(s.rewards.specials))
        this.open('end')
      }
    }
    if (cue === 'nudge') this.notice('自动解围', 670)
    if (cue === 'pause' || cue === 'resume') {
      for (const e of [...this.popups, find('notice'), find('jackpot')])
        for (const a of e.getAnimations()) {
          if (cue === 'pause') a.pause()
          else a.play()
        }
    }
    this.hud()
  }
  private notice(message: string, duration = 1150) {
    const el = find('notice')
    el.getAnimations().forEach((a) => a.cancel())
    el.textContent = message
    el.style.display = 'block'
    el.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.13 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }],
      duration,
    ).onfinish = () => (el.style.display = 'none')
  }
  private hit = (h: Hit) => {
    this.audio.hit(h)
    this.scene.fx.hit(h)
    if (!h.points) return
    const p = this.scene.project(h.x, h.y + 0.7, h.z)
    const el = this.popups[this.popup++ % this.popups.length]
    el.getAnimations().forEach((a) => a.cancel())
    el.textContent = '+' + h.points
    el.classList.toggle('hot', h.level >= 4 || h.broken)
    el.style.left = Math.min(this.scene.w - 39, Math.max(38, p.x)) + 'px'
    el.style.top = Math.max(p.y, 67) + 'px'
    el.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' },
        { opacity: 1, offset: 0.16, transform: 'translate(-50%,-100%) scale(1.17)' },
        { opacity: 0.96, offset: 0.58 },
        { opacity: 0, transform: 'translate(-50%,-205%) scale(.9)' },
      ],
      690,
    )
    if (h.level === 5) {
      const el = find('jackpot')
      el.getAnimations().forEach((a) => a.cancel())
      el.style.display = 'grid'
      el.animate(
        [
          { opacity: 0, transform: 'scale(.57)' },
          { opacity: 1, transform: 'scale(1.05)', offset: 0.18 },
          { opacity: 1, transform: 'scale(.97)', offset: 0.65 },
          { opacity: 0, transform: 'scale(1.18)' },
        ],
        1210,
      ).onfinish = () => (el.style.display = 'none')
    } else if (h.bonus) this.notice(h.bonus + '  +' + (h.level === 4 ? '3500' : '2400'))
    else if (h.broken && h.target.kind === 'glass') this.notice('隐藏目标已开启')
  }
  hud() {
    const g = this.game,
      s = g.score,
      r = s.rewards,
      phase = g.phase
    const tick = Math.ceil(s.combo.timer * 30)
    if (this.lastTime !== tick) {
      this.lastTime = tick
      find('decay').style.transform = 'scaleX(' + Math.max(0, s.combo.timer / maxScoreTime) + ')'
    }
    const current = [
      phase,
      g.balls,
      s.total,
      s.combo.count,
      s.multiplier,
      r.level,
      r.charge,
      Math.ceil(g.damage.secretTime),
      Math.ceil(r.drive),
      this.best,
    ].join('-')
    if (current === this.lastHUD) return
    this.lastHUD = current
    document.body.dataset.phase = phase
    document.body.classList.toggle('drive', !!r.drive)
    this.audio.drive(!!r.drive)
    const label = phase === 'menu' ? '开始游戏' : phase === 'ready' ? '发射弹珠' : '暂停游戏'
    setIcon('start', phase === 'menu' ? 'play' : phase === 'ready' ? 'bolt' : 'pause', label)
    find('start').querySelector('strong')!.textContent = label
    const shoot = find<HTMLButtonElement>('shoot')
    shoot.disabled = phase !== 'ready'
    shoot.querySelector('b')!.textContent = phase === 'ready' ? '发射' : '×' + s.multiplier
    const score = find('score')
    setText('score', format(s.total))
    score.style.fontSize = s.total > 9999999 ? '1.8em' : ''
    if (s.total > this.best) {
      this.best = s.total
    }
    setText('record', format(this.best))
    setText('multi', '×' + s.multiplier)
    setText('chain', s.combo.count ? String(s.combo.count) + ' HIT' : '')
    setText('percentage', r.charge + '%')
    this.meter.forEach((n, i) => n.classList.toggle('filled', i < Math.round(r.charge * 0.16)))
    const balls = find('balls')
    balls.setAttribute('aria-label', '剩余弹珠 ' + g.balls)
    Array.from(balls.children).forEach((b, i) => b.classList.toggle('spent', i >= g.balls))
    const status = phase === 'ready' ? 'READY' : phase === 'lost' ? 'DRAIN' : levels[r.level - 1] || 'IN PLAY'
    setText('level', status)
    setText(
      'condition',
      phase === 'ready'
        ? '等待发射'
        : g.damage.secretTime > 0
          ? '隐藏目标 · ' + Math.ceil(g.damage.secretTime) + 's'
          : r.charge === 100
            ? '击破障碍赢得大奖'
            : r.drive
              ? '双倍得分 · ' + Math.ceil(r.drive) + 's'
              : s.combo.count
                ? '连续命中 ' + s.combo.count + ' 次'
                : '',
    )
  }
  dispose() {
    this.abort.abort()
    this.audio.dispose()
  }
}
