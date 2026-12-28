import track from '../assets/drive.mp3'
import type { Hit } from './ScoreManager'
import type { Cue } from './GameManager'

export interface Settings {
  music: number
  fx: number
  muted: boolean
  low: boolean
  shake: boolean
}
export class AudioManager {
  ctx?: AudioContext
  private sfx!: GainNode
  private music!: GainNode
  private lift!: GainNode
  private filter!: BiquadFilterNode
  private noise!: AudioBuffer
  private running = false
  private intense = false
  private playing?: AudioBufferSourceNode
  private lastWall = -5
  constructor(public prefs: Settings) {}
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
    const master = c.createDynamicsCompressor()
    master.threshold.value = -13
    master.ratio.value = 5
    master.attack.value = 0.002
    master.connect(c.destination)
    this.sfx = c.createGain()
    this.sfx.connect(master)
    this.music = c.createGain()
    this.music.connect(master)
    this.filter = c.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 6200
    this.filter.connect(this.music)
    this.lift = c.createGain()
    this.lift.gain.value = 0
    this.lift.connect(this.music)
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    this.sync()
    void fetch(track)
      .then((r) => r.arrayBuffer())
      .then((buf) => c.decodeAudioData(buf))
      .then((decoded) => {
        if (c.state === 'closed') return
        const src = c.createBufferSource()
        src.loop = true
        src.buffer = decoded
        src.connect(this.filter)
        // A parallel, delayed high band enters when the machine overdrives.
        const hi = c.createBiquadFilter(),
          delay = c.createDelay()
        hi.type = 'highpass'
        hi.frequency.value = 1250
        delay.delayTime.value = 0.125
        src.connect(hi).connect(delay).connect(this.lift)
        src.start()
        this.playing = src
      })
      .catch((err) => console.warn('Music decode', err))
  }
  sync() {
    if (!this.ctx) return
    const p = this.prefs,
      now = this.ctx.currentTime
    this.sfx.gain.setTargetAtTime(p.muted ? 0 : p.fx, now, 0.017)
    this.music.gain.setTargetAtTime(
      p.muted || !this.running ? 0 : p.music * (this.intense ? 0.99 : 0.72),
      now,
      0.067,
    )
    this.lift.gain.setTargetAtTime(this.intense ? 0.49 : 0, now, 0.119)
    this.filter.frequency.setTargetAtTime(this.intense ? 17200 : 5700, now, 0.12)
  }
  drive(enabled: boolean) {
    if (this.intense !== enabled) {
      this.intense = enabled
      this.sync()
    }
  }
  private tone(
    from: number,
    to: number,
    sec: number,
    gain: number,
    type: OscillatorType = 'sine',
    offset = 0,
  ) {
    const c = this.ctx
    if (!c || this.prefs.muted || !this.prefs.fx) return
    const osc = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + offset
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + sec)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec)
    osc.connect(g).connect(this.sfx)
    osc.start(t)
    osc.stop(t + sec + 0.015)
  }
  private burst(f: number, d: number, gain: number, q = 0.94, at = 0) {
    const c = this.ctx
    if (!c || this.prefs.muted || !this.prefs.fx) return
    const src = c.createBufferSource(),
      g = c.createGain(),
      bp = c.createBiquadFilter(),
      t = c.currentTime + at
    src.buffer = this.noise
    bp.type = 'bandpass'
    bp.frequency.value = f
    bp.Q.value = q
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    src.connect(bp).connect(g).connect(this.sfx)
    src.start(t, Math.random() * 0.15)
    src.stop(t + d)
  }
  cue(cue: Cue) {
    if (['pause', 'menu', 'end'].includes(cue)) {
      this.running = false
      this.sync()
    }
    if (['resume', 'launch', 'serve'].includes(cue)) {
      this.running = true
      this.sync()
    }
    const r = 0.92 + Math.random() * 0.16
    if (cue === 'left' || cue === 'right') {
      this.tone(227 * r, 63, 0.102, 0.32, 'triangle')
      this.burst(1450 * r, 0.068, 0.35)
      this.burst(3460, 0.03, 0.16, 1.1, 0.029)
    } else if (cue === 'launch') {
      this.tone(113, 692, 0.37, 0.26, 'triangle')
      this.burst(1200, 0.21, 0.4)
    } else if (cue === 'lost' || cue === 'end') {
      this.tone(430, 72, 0.71, 0.28, 'triangle')
      this.burst(380, 0.34, 0.38)
      if (cue === 'end') this.tone(136, 37, 1.31, 0.38, 'sine', 0.202)
    } else if (cue === 'nudge') this.tone(58, 163, 0.23, 0.28)
    else this.tone(cue === 'pause' ? 600 : 372, cue === 'pause' ? 280 : 886, 0.182, 0.156)
  }
  hit(e: Hit) {
    const c = this.ctx
    if (!c || this.prefs.muted) return
    const k = e.target.kind,
      r = 0.9 + Math.random() * 0.22,
      s = Math.min(1, 0.22 + e.speed / 24)
    if (k === 'wall') {
      if (c.currentTime - this.lastWall < 0.05) return
      this.lastWall = c.currentTime
      this.tone(670 * r, 210 * r, 0.091, 0.13 * s, 'triangle')
      this.burst(3540 * r, 0.067, 0.18 * s)
      return
    }
    if (k === 'glass') {
      this.burst(7000 * r, e.broken ? 0.52 : 0.12, 0.39)
      for (let i = 0; i < (e.broken ? 9 : 2); i++) {
        const f = Math.random() * 4073 + 2077
        this.tone(f, f * 0.91, 0.13 + Math.random() * 0.19, 0.093, 'sine', i * 0.013)
      }
    } else if (k === 'wood') {
      this.burst(720, 0.238, 0.59)
      this.tone(308 * r, 87, 0.224, 0.38, 'triangle')
    } else if (k === 'metal' || k === 'motor' || k === 'spinner') {
      this.burst(2800, 0.12, 0.41)
      for (const f of [583, 1261, 2708]) this.tone(f * r, f * r * 0.93, 0.32, 0.13)
    } else if (k === 'bumper' || k === 'sling') {
      this.tone(413 * r, 74, 0.19, 0.41)
      this.tone(791 * r, 1321 * r, 0.146, 0.17, 'triangle')
      this.burst(1447, 0.112, 0.28)
    } else if (k === 'flip') {
      this.burst(1690, 0.096, 0.42)
      this.tone(291, 81, 0.159, 0.29)
    } else {
      this.tone(370 * r, 1294, 0.21, 0.217, 'triangle')
      this.burst(2294, 0.095, 0.168)
    }
    if (e.broken || e.level > 3) {
      this.burst(310, e.level > 3 ? 0.7 : 0.43, 0.99, 0.54)
      this.tone(146, 36, 0.45, 0.53)
    }
    if (e.combo >= 2 && e.level > 0) {
      const f = 411 * 2 ** (Math.min(e.combo, 16) / 12)
      this.tone(f, f * 1.017, 0.22, 0.12 + Math.min(0.097, e.combo * 0.008))
    }
    if (e.level === 5) {
      for (let i = 0; i < 8; i++) this.tone(390 + i * 132, 994 + i * 167, 0.54, 0.237, 'triangle', i * 0.067)
      this.burst(5100, 0.68, 0.28, 0.81, 0.23)
    } else if (e.level === 4) this.tone(86, 871, 0.75, 0.129, 'sawtooth')
  }
  dispose() {
    this.playing?.stop()
    void this.ctx?.close()
  }
}
