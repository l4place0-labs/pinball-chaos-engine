// Coordinates are in table units. X is across, Z downhill, Y normal to the inclined deck.
export const DT = 1 / 180,
  R = 0.285,
  PIVOT = 2.58,
  FL = 2.13,
  FZ = 6.75,
  REST = 0.428,
  UP = -0.58
export const sides = [-1, 1] as const
export type XY = [number, number]
export type Kind =
  | 'wall'
  | 'sling'
  | 'flip'
  | 'bumper'
  | 'spinner'
  | 'gate'
  | 'moving'
  | 'spring'
  | 'ramp'
  | 'energy'
  | 'glass'
  | 'wood'
  | 'metal'
  | 'cell'
  | 'motor'
  | 'secret'
  | 'pin'
export interface Target {
  id: string
  kind: Kind
  x: number
  z: number
  w?: number
  d?: number
  r?: number
  a?: number
  hp?: number
}
export const bumpers: Target[] = [
  { id: 'blueL', kind: 'bumper', x: -2.04, z: -4.42, r: 0.82 },
  { id: 'blueR', kind: 'bumper', x: 2.04, z: -4.42, r: 0.82 },
  { id: 'gold', kind: 'bumper', x: 0, z: -2.12, r: 0.91 },
]
export const shields: Target[] = [
  { id: 'glass', kind: 'glass', x: 0, z: -5.28, w: 1.82, d: 0.22, hp: 2 },
  { id: 'wood', kind: 'wood', x: -3.94, z: -2.32, w: 1.14, d: 0.49, a: 0.41, hp: 1 },
  { id: 'metal', kind: 'metal', x: 3.94, z: -2.32, w: 1.14, d: 0.48, a: -0.41, hp: 2 },
  { id: 'cell', kind: 'cell', x: -4.04, z: 0.64, r: 0.49, hp: 2 },
  { id: 'motor', kind: 'motor', x: 4.04, z: 0.64, r: 0.5, hp: 2 },
]
export const lanes: Target[] = [-1, 0, 1].map((v, i) => ({
  id: 'lane' + i,
  kind: 'energy',
  x: v * 1.65,
  z: -7.01,
  w: 1.28,
  d: 0.22,
}))
export const movers: Target[] = [
  { id: 'spinner', kind: 'spinner', x: -2.1, z: -0.35, w: 1.72, d: 0.24 },
  { id: 'gate', kind: 'gate', x: 2.1, z: -0.35, w: 1.72, d: 0.24 },
  { id: 'moving', kind: 'moving', x: 0, z: 1.21, w: 1.45, d: 0.39 },
]
export const secret: Target = { id: 'secret', kind: 'secret', x: 0, z: -5.28, r: 0.49 }
export const pins: Target[] = [-2.48, -0.83, 0.83, 2.48].map((x, i) => ({
  id: 'pin' + i,
  kind: 'pin',
  x,
  z: -7.03,
  r: 0.134,
}))
export const rails: XY[] = [
  [5.81, 9.65],
  [5.81, -6.04],
]
for (let i = 1; i <= 16; i++) {
  const a = (i * Math.PI) / 32
  rails.push([2.38 + 3.43 * Math.cos(a), -6.04 - 3.43 * Math.sin(a)])
}
rails.push(
  ...rails
    .slice()
    .reverse()
    .map(([x, z]): XY => [-x, z]),
)
export const guide = (s: number): XY[] =>
  s === 1
    ? [
        [4.68, 5.23],
        [3.64, 5.86],
        [2.58, FZ - 0.265],
      ]
    : [
        [s * 5.81, 4.12],
        [s * 5.32, 4.8],
        [s * 2.58, FZ - 0.265],
      ]
export const sling = (s: number): XY[] => [
  [s * 3.73, 2.53],
  [s * 3.83, 4.37],
  [s * 2.18, 5.39],
]
export const ramp: XY[] = [
  [-6.15, 0],
  [-3.35, 0.68],
  [0.3, 0.68],
  [3.18, 0],
]
export const maxScoreTime = 2.05
export const price: Record<Kind, number> = {
  wall: 0,
  sling: 70,
  flip: 0,
  bumper: 250,
  spinner: 160,
  gate: 160,
  moving: 225,
  spring: 0,
  ramp: 600,
  energy: 400,
  glass: 180,
  wood: 225,
  metal: 250,
  cell: 375,
  motor: 325,
  secret: 1500,
  pin: 60,
}
