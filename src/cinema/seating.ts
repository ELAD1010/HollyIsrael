import { MathUtils as M, Vector3 as V } from 'three'
import type { Input } from '../core/input'

export const rows = 14,
  step = 1.68,
  rise = 0.405,
  row = 4
// The door opens out into the corridor. Keep a seat-free landing and a
// clear route behind the last row for people entering and leaving.
export const entrance = { x: -7.9, y: (rows - 1) * rise, z: 23.83, lane: 23.06, half: 1.18 }
export function entranceWalk(t: number) {
  const walk = M.smoothstep(t, 0.48, 2.38)
  return new V(entrance.x + 0.43 * M.smoothstep(t, 1.56, 2.4), entrance.y, 25.98 - 3.22 * walk)
}
export function seat(r: number, col: number) {
  return new V(Math.sign(col) * (1.25 + (Math.abs(col) - 1) * 1.18), r * rise, r * step)
}
export const slots = Array.from({ length: rows * 16 }, (_, i) => ({
  row: i >> 4,
  col: (i % 16) - 8 + (i % 16 >= 8 ? 1 : 0),
})).filter(
  ({ row, col }) =>
    (row !== 0 || Math.abs(col) > 2) &&
    (row !== rows - 1 || Math.abs(seat(row, col).x - entrance.x) > entrance.half + 0.54),
)
export function approach(pos: V, to: V, dist: number) {
  const d = pos.distanceTo(to)
  if (d <= dist) {
    pos.copy(to)
    return true
  }
  pos.lerp(to, dist / d)
  return false
}
// Each path leaves the row between seat backs, follows the central steps, then crosses the landing.
export function walkOut(pos: V) {
  const z = pos.z - 0.69
  return [
    new V(pos.x, pos.y, z),
    new V(-0.28, pos.y, z),
    new V(-0.28, entrance.y, entrance.lane),
    new V(entrance.x, entrance.y, entrance.lane),
    new V(entrance.x, entrance.y, 26),
  ]
}
export function movePath(pos: V, way: V[], distance: number) {
  if (way.length && approach(pos, way[0], distance)) way.shift()
}
export const cast = [
  ['הצלף', 40, 2, 7, -3],
  ['המרסס', 55, 10, 9, 3],
  ['מלך הקולה', 60, 5, 8, -1],
  ['איש הדלי', 70, 6, 10, -4],
  ['הצלם', 45, 11, 7, 2],
  ['הקופץ', 50, 4, 9, -3],
  ['הספק', 65, 9, 10, 4],
  ['ליאור קומבו XL', 220, 8, 11, 1],
] as const

export class SeatedPlayerController {
  col = -1
  pos = seat(row, this.col)
  lean = 0
  duck = 0
  up = 0
  protect = false
  swipe = 0
  direction = 1
  immunity = 0
  reaction = 0
  actionTime = 0
  action = ''
  lastDodge = 99
  sticky = 0
  wetCol = 0
  yaw = 0
  pitch = 0
  rear = false
  aiming = false
  firstPerson = false
  charge = -1
  zoom = 0
  get switching() {
    return this.pos.distanceToSquared(seat(row, this.col)) > 0.00001
  }
  get center() {
    return this.pos.clone().add(new V(this.lean * 0.68, 1.26 - this.duck * 0.58 + this.up * 0.34, 0))
  }
  act(name: string, time: number) {
    this.action = name
    this.actionTime = time
  }
  // Cinematics stop polling movement. Finish a seat change and release held poses
  // before handing the actor to the shot director.
  settle() {
    this.pos.copy(seat(row, this.col))
    this.lean = this.duck = this.up = this.swipe = this.reaction = 0
    this.aiming = this.protect = false
    this.charge = -1
    this.lastDodge = 99
    this.act('', 0)
  }
  face(rear: boolean) {
    this.rear = rear
    this.yaw = this.pitch = 0
    this.firstPerson = false
  }
  update(dt: number, k: Input, combat: boolean, occupied: (col: number) => boolean) {
    this.lastDodge += dt
    this.sticky -= dt
    this.immunity -= dt
    this.reaction -= dt
    this.actionTime -= dt
    this.swipe -= dt
    if (this.actionTime <= 0) this.action = ''
    if (k.pressed('camera')) this.face(!this.rear)
    if (k.pressed('lock')) this.firstPerson = !this.firstPerson
    this.aiming = combat && k.held('heavy')
    const scale = this.aiming ? 0.00155 : 0.00255
    this.yaw = M.clamp(this.yaw + k.dx * scale, -1.28, 1.28)
    this.pitch = M.clamp(this.pitch - k.dy * scale, -0.65, 0.6)
    this.zoom = M.clamp(this.zoom + k.zoom * 6, -10, 12)
    const right = this.rear ? -1 : 1
    // A quick direction + Shift chord may be released between fixed ticks.
    const side = (+(k.held('right') || k.pressed('right')) - +(k.held('left') || k.pressed('left'))) * right
    if (k.pressed('sprint') && !this.switching) {
      const col = this.col + (side || (this.col === -1 ? -1 : 1))
      if (col >= -4 && col <= -1 && !occupied(col) && !(col === this.wetCol && this.sticky > 0)) {
        this.col = col
        this.lastDodge = 0
        this.act('shift', 0.45)
      }
    }
    if (k.pressed('jump') && this.swipe <= 0) {
      this.direction = side || -this.direction
      this.swipe = 0.42
    }
    if (k.pressed('jump') || k.pressed('left') || k.pressed('right') || k.pressed('back')) this.lastDodge = 0
    approach(this.pos, seat(row, this.col), dt * 3.45)
    this.protect = k.held('dodge')
    this.lean = M.damp(this.lean, this.swipe > 0 ? this.direction : side, 21, dt)
    this.duck = M.damp(this.duck, +k.held('back'), 22, dt)
    this.up = M.damp(this.up, +k.held('forward'), 16, dt)
  }
}

export class AudienceManager {
  irritation = 0
  shush = 0
  alert = false
  count = 0
  people: {
    pos: V
    row: number
    col: number
    seed: number
    mode: string
    time: number
    way: V[]
    left: boolean
  }[] = []
  constructor(n: number) {
    const seats = slots
      .filter((s) => s.row !== 4 || s.col < -4 || s.col > 0)
      .filter((s) => s.row < 3 || Math.abs(s.col) >= (s.row >= 7 ? 5 : 4) || (s.col >= 2 && s.row === 4))
      .sort((a, b) => Math.sin(a.row * 51 + a.col * 2) - Math.sin(b.row * 51 + b.col * 2))
    this.people = seats.slice(0, n).map(({ row: r, col }, i) => ({
      pos: seat(r, col),
      row: r,
      col,
      seed: i * 12.5944,
      mode: 'watch',
      time: 0,
      way: [],
      left: false,
    }))
  }
  annoy(n: number) {
    const old = this.irritation
    this.irritation = Math.min(100, old + n)
    if (old < 25 && this.irritation >= 25) this.shush++
    if (old < 75 && this.irritation >= 75) {
      const person = this.people.find((p) => p.row >= 8 && !p.way.length)
      if (person) {
        person.mode = 'usher'
        person.way = walkOut(person.pos)
      }
    }
    if (this.irritation >= 100) this.alert = true
  }
  update(dt: number, t: number, comedy: boolean, applause: boolean) {
    for (const p of this.people) {
      if (p.left) continue
      if (p.way.length) {
        movePath(p.pos, p.way, dt * 2.28)
        if (!p.way.length && p.mode === 'usher') p.left = true
        continue
      }
      if ((p.time -= dt) > 0 && !applause) continue
      const cycle = Math.floor(t / 3.5 + p.seed)
      p.mode = applause
        ? 'clap'
        : comedy && cycle % 2
          ? 'laugh'
          : this.irritation >= 50 && cycle % 5 === 1
            ? 'turn'
            : this.irritation >= 25 && cycle % 6 === 2
              ? 'shush'
              : ['watch', 'drink', 'watch', 'whisper', 'eat', 'phone', 'watch', 'adjust'][cycle % 8]
      p.time = applause ? 0.2 : 1.35
    }
    if (!this.count && t > 13) {
      this.count++
      const p = this.people.find(
        (p) =>
          Math.abs(p.col) >= 6 &&
          p.row < 4 &&
          Math.abs(p.col) < 8 &&
          !this.people.some((q) => q.row === p.row && q.col === p.col + Math.sign(p.col)),
      )
      if (p) {
        p.col += Math.sign(p.col)
        const to = seat(p.row, p.col)
        p.way = [p.pos.clone().add(new V(0, 0, -0.55)), to.clone().add(new V(0, 0, -0.55)), to]
      }
    }
  }
}
