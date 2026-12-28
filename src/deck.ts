import { canvasMap } from './graphics'
import { sides, bumpers, shields, lanes, XY } from './layout'

// Silk-screened playfield. All markings are in the same coordinates as the colliders.
export function deckPrint() {
  return canvasMap(1536, 2560, (c) => {
    const b = '#42cfff',
      a = '#ffac1e',
      w = '#e4f5ff'
    const g = c.createLinearGradient(0, 0, 0, 2560)
    ;['#142e4a', '#142941', '#11253b', '#182c40', '#0c1b2a'].forEach((v, i) => g.addColorStop(i / 4, v))
    c.fillStyle = g
    c.fillRect(0, 0, 1536, 2560)
    let seed = 343
    function rand() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const data = c.getImageData(0, 0, 1536, 2560)
    for (let i = 0; i < data.data.length; i += 4) {
      const v = rand() * 13 - 6
      for (let j = 0; j < 3; j++) data.data[i + j] += v
    }
    c.putImageData(data, 0, 0)
    c.translate(768, 1280)
    c.scale(128, 128)
    const line = (p: XY[], color: string, thick = 0.018, fill = false) => {
      c.beginPath()
      p.forEach(([x, z]) => c.lineTo(x, z))
      c.lineWidth = thick
      c.strokeStyle = c.fillStyle = color
      fill ? c.fill() : c.stroke()
    }
    const ring = (x: number, z: number, r: number, col: string, d = 0.024, start = 0, end = 2 * Math.PI) => {
      c.beginPath()
      c.arc(x, z, r, start, end)
      c.strokeStyle = col
      c.lineWidth = d
      c.stroke()
    }
    const halo = (x: number, z: number, r: number, col: string) => {
      const gr = c.createRadialGradient(x, z, 0, x, z, r)
      gr.addColorStop(0, col)
      gr.addColorStop(1, col.slice(0, 7) + '00')
      c.fillStyle = gr
      c.fillRect(x - r, z - r, r * 2, r * 2)
    }
    const label = (t: string, x: number, z: number, size: number, color: string, weight = 900) => {
      c.save()
      c.scale(1 / 128, 1 / 128)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = weight + ' ' + size * 128 + 'px Orbitron, sans-serif'
      c.fillStyle = color
      c.fillText(t, x * 128, z * 128)
      c.restore()
    }
    const arrow = (x: number, z: number, size: number, col: string, angle = 0) => {
      c.save()
      c.translate(x, z)
      c.rotate(angle)
      c.scale(size, size)
      line(
        [
          [-0.5, 0.23],
          [0, -0.22],
          [0.5, 0.23],
          [0.5, 0],
          [0, -0.45],
          [-0.5, 0],
        ],
        col,
        0,
        true,
      )
      c.restore()
    }
    for (let i = -20; i <= 20; i++)
      for (let j = -25; j <= 25; j++) {
        c.fillStyle = '#a1deff21'
        c.fillRect(i * 0.34, j * 0.36, 0.024, 0.024)
      }
    for (const s of sides) {
      c.save()
      c.scale(s, 1)
      for (let k = 0; k < 8; k++) {
        line(
          [
            [0.88, 3.85 + k * 0.09],
            [2.69 + k * 0.16, 1.02],
            [2.69 + k * 0.16, -1.88],
            [1 + k * 0.16, -5.25],
            [1 + k * 0.16, -6.57],
          ],
          k % 3 ? '#396686' : '#264362',
          0.018,
        )
      }
      for (let k = 0; k < 3; k++) {
        line(
          [
            [0.4, 6.66 + k * 0.1],
            [2.5 + k * 0.18, 3.77],
            [2.98 + k * 0.23, 1.91],
            [4.22 + k * 0.1, 1.08],
          ],
          ['#bc7532', '#405472', '#317199'][k],
          0.045,
        )
        line(
          [
            [4.6, -1.6 + k * 0.11],
            [3.35, -3.15 + k * 0.11],
            [3.35, -5.11],
            [2, -6.21 + k * 0.11],
            [0.61, -6.21 + k * 0.11],
          ],
          '#4585a8',
          0.02,
        )
      }
      line(
        [
          [0.7, 6.67],
          [3.7, 2.25],
          [4.65, 1.29],
          [4.65, 4.8],
          [2.2, 6.95],
        ],
        '#09121f',
        0.05,
        true,
      )
      line(
        [
          [4.76, -7.3],
          [4.76, 4.5],
          [2.21, 6.37],
        ],
        '#447292',
        0.04,
      )
      line(
        [
          [5.17, -7.25],
          [5.17, 4.58],
        ],
        '#0a1526',
        0.73,
      )
      for (let i = 0; i < 28; i++)
        line(
          [
            [4.91, -6.14 + i * 0.37],
            [5.04, -6.26 + i * 0.37],
          ],
          '#4088af',
          0.035,
        )
      for (let i = 0; i < 3; i++) {
        arrow(1.66 + i * 0.08, 2.78 - i * 0.33, 0.53, i === 1 ? w : b, 0.26)
        arrow(2.66 + i * 0.14, -1.1 - i * 0.31, 0.4, i === 1 ? a : '#cd7925', 0.37)
        arrow(4.77 - i * 0.34, 4.62 + i * 0.25, 0.42, i === 1 ? w : b, -2.16)
      }
      for (let i = 0; i < 17; i++) {
        line(
          [
            [0.93 + i * 0.22, 8.97],
            [1.21 + i * 0.22, 8.58],
          ],
          i % 5 ? '#cf8523' : '#e48411',
          0.108,
        )
      }
      for (let i = 0; i < 8; i++) {
        const rad = Math.PI * 0.18 + i * 0.083
        line(
          [
            [2.54 * Math.cos(rad), 2.82 + 2.54 * Math.sin(rad)],
            [2.42 * Math.cos(rad), 2.82 + 2.42 * Math.sin(rad)],
          ],
          '#7290a2',
          0.036,
        )
      }
      c.restore()
    }
    for (const s of sides) {
      c.save()
      c.scale(s, 1)
      for (let i = 0; i < 4; i++) {
        const d = i * 0.104
        line(
          [
            [0.91, -8.59 + d],
            [2.55, -8.59 + d],
            [3.77 - d, -7.58 + d],
            [4.26 - d, -6.1 + d],
          ],
          i === 0 ? '#468fbc' : '#2e4a67',
          0.024,
        )
      }
      for (let i = 0; i < 6; i++) {
        const x = 3.39 + i * 0.144,
          z = -6.34 + i * 0.197
        line(
          [
            [x, z],
            [x + 0.28, z - 0.166],
          ],
          i < 3 ? '#5588a1' : '#d89235',
          0.114,
        )
      }
      line(
        [
          [5.6, -6.03],
          [5.13, -7.42],
          [4.14, -8.47],
          [2.29, -9.27],
          [0.5, -9.27],
        ],
        '#1a4765',
        0.072,
      )
      for (let i = 0; i < 3; i++) arrow(2.7 + i * 0.37, -6.32 + i * 0.19, 0.42, i === 0 ? w : b, 2.38)
      for (let i = 0; i < 3; i++) arrow(1.12 + i * 0.47, -8.79, 0.34, i === 0 ? a : '#835929', -1.57)
      for (const z of [-6, -4, -2, 0, 2, 4]) halo(5.02, z, 1.57, '#0070b152')
      halo(2.6, 6.79, 1.89, '#000000')
      c.restore()
    }
    for (const { x, z } of bumpers) {
      halo(x, z, 2.38, x ? '#008bffa6' : '#ff830064')
      for (let i = 0; i < 28; i++)
        ring(x, z, 1.21, i % 7 === 0 ? a : '#5388a8', 0.092, i * 0.224, i * 0.224 + 0.126)
      ring(x, z, 1.09, x ? b : a, 0.025)
      ring(x, z, 1.37, '#487394', 0.018)
      halo(x, z, 1.28, '#000000')
    }
    for (const { x, z } of lanes) {
      halo(x, z, 0.93, '#006dbb')
      label('✦', x, z, 0.69, w)
    }
    for (const { x, z } of shields) {
      ring(x, z, 0.72, '#456784')
      halo(x, z, 0.84, '#070912')
    }
    for (let i = 0; i < 7; i++) arrow(5.26, 5.68 - i * 0.44, 0.53, i > 4 ? b : a)
    for (let i = 0; i < 3; i++) arrow(0, -3.43 - i * 0.3, 0.45, i === 1 ? w : a)
    for (let i = 0; i < 2; i++) arrow(0, 5.94 - i * 0.37, 0.6, i ? a : '#ee7c22')
    // Winged lightning crest in the lower shooting area
    c.save()
    c.translate(0, 3.52)
    halo(0, 0, 2.18, '#18568a')
    ring(0, 0, 1.48, '#386084', 0.024)
    ring(0, 0, 1.26, '#98ccdd', 0.036)
    ring(0, 0, 1.12, '#081726', 0.21)
    for (let i = 0; i < 60; i++)
      ring(
        0,
        0,
        1.37,
        i % 5 ? '#5c879f' : a,
        i % 5 ? 0.05 : 0.115,
        (i * Math.PI) / 30,
        (i * Math.PI) / 30 + 0.047,
      )
    for (const s of sides) {
      c.save()
      c.scale(s, 1)
      for (let k = 0; k < 3; k++) {
        const x = 2.58 - k * 0.27,
          z = -0.48 + k * 0.36
        line(
          [
            [0.84, z + 0.15],
            [x, z - 0.12],
            [x - 0.24, z + 0.13],
            [0.76, z + 0.38],
          ],
          k === 0 ? '#9cc8d6' : '#5586a2',
          0,
          true,
        )
      }
      c.restore()
    }
    const hex: XY[] = Array.from({ length: 7 }, (_, i) => [
      Math.sin((i * Math.PI) / 3) * 1.04,
      Math.cos((i * Math.PI) / 3) * 1.04,
    ])
    line(hex, '#081929', 0, true)
    line(hex, a, 0.051)
    const bolt: XY[] = [
      [0.43, -0.83],
      [-0.62, 0.16],
      [-0.1, 0.16],
      [-0.39, 0.86],
      [0.65, -0.18],
      [0.12, -0.18],
    ]
    line(bolt, a, 0, true)
    line(bolt, '#ffdb81', 0.032)
    c.restore()
    for (const s of sides) {
      line(
        [
          [s * 0.76, 8.56],
          [s * 0.94, 8.23],
          [s * 1.94, 6.82],
        ],
        '#040b12',
        0.2,
      )
    }
    label('D R A I N', 0, 8.18, 0.19, '#ed6637')
    for (const s of sides) {
      halo(s * 5.86, 0, 2, '#000000')
      line(
        [
          [s * 0.39, 7.94],
          [s * 0.22, 8.04],
        ],
        '#fe613a',
        0.04,
      )
    }
    halo(0, -9.8, 2.36, '#070c15')
  })
}
