import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Builders } from '../levels/builders'
import { paint } from '../rendering/summer'
import { slots, seat, rows, step, rise, entrance } from './seating'
import { MovieScreenSystem, projection } from './timeline'
import { carAssets } from '../vehicles/view'
import type { Snack } from './projectiles'
import type { CinemaMission } from './mission'
import { isCup } from './projectiles'

const gold = 0xffbf46,
  black = 0x161625,
  red = 0xbd1237
export function light(color: number) {
  return new T.MeshBasicMaterial({ color })
}
export class Decor extends Builders {
  exterior = new T.Group()
  lobby = new T.Group()
  hall = new T.Group()
  doors = [new T.Group(), new T.Group()]
  cars: T.Group[] = []
  screen = new MovieScreenSystem()
  map = new T.CanvasTexture(this.screen.surface)
  warm = light(0xffbc54)
  mint = light(0x77fff2)
  bulb = light(0xfff0da)
  rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.17)
  pads = new T.InstancedMesh(this.rounded, this.mat(red), slots.length)
  foldAngles = new Float32Array(slots.length)
  fold(m: CinemaMission, dt: number) {
    const seatIndex = (v: T.Vector3) => Math.round(v.z / step) * 24 + Math.round(v.x / 1.18)
    const used = new Set<number>()
    for (const a of m.audience.people) if (!a.left && !a.way.length) used.add(seatIndex(a.pos))
    for (const a of m.foes) if (!a.way.length && m.phase !== 'exit') used.add(seatIndex(a.pos))
    if (m.phase !== 'settle' || m.time > 2.7) used.add(seatIndex(m.player.pos))
    const temp = new T.Object3D()
    slots.forEach(({ row, col }, i) => {
      const p = seat(row, col),
        old = this.foldAngles[i],
        angle = used.has(seatIndex(p)) ? 0 : 0.82
      const a = (this.foldAngles[i] =
        this.pads.instanceMatrix.version === 0 ? angle : T.MathUtils.damp(old, angle, 10, dt))
      temp.position.set(p.x, p.y + 0.435 + 0.32 * Math.sin(a), p.z + 0.22 - 0.295 * Math.cos(a))
      temp.rotation.x = a
      temp.scale.set(0.94, 0.17, 0.75)
      temp.updateMatrix()
      this.pads.setMatrixAt(i, temp.matrix)
    })
    this.pads.instanceMatrix.needsUpdate = true
  }
  beam = new T.MeshBasicMaterial({
    color: 0xade3ff,
    opacity: 0.048,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  dust = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ color: 0xe6f5ff, size: 0.017, transparent: true, opacity: 0.55 }),
  )
  snackCache = new Map<Snack, T.Group>()
  texture(file: string) {
    const t = new T.TextureLoader().load('./assets/cinema/' + file)
    t.colorSpace = T.SRGBColorSpace
    return new T.MeshBasicMaterial({ map: t })
  }
  constructor() {
    super()
    this.map.colorSpace = T.SRGBColorSpace
    this.map.generateMipmaps = false
    this.map.minFilter = T.LinearFilter
    this.front()
    this.inside()
  }
  front() {
    const a = this.exterior,
      b = this.lobby
    this.box(a, 0x18192b, 0, -0.17, 5, 100, 0.32, 70)
    this.box(a, 0x283754, 0, 5, -5, 49, 12, 7)
    this.box(a, 0x0a1a34, 0, 3.6, 0, 36, 0.55, 5)
    const sign = this.texture('sign.png')
    this.mesh(a, new T.PlaneGeometry(9, 4.65), sign, 0, 6.91, -1.39)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const x = side * (5.55 + i * 1.94)
        this.box(a, i % 2 ? 0x0a3154 : 0x352465, x, 7, -1.4, 1.82, 7.95, 0.4)
        this.box(a, i % 2 ? this.mint : this.warm, x - 0.8, 7, -1.11, 0.066, 7.8, 0.1)
        this.box(a, 0x24608b, x, 1.67, -1.17, 1.82, 3.25, 0.2)
      }
      for (let i = 0; i < 15; i++) {
        const x = (0.5 + i) * 1.15 * side
        this.box(a, this.warm, x, 3.55, 2.51, 0.98, 0.21, 0.04)
        this.ball(a, this.bulb, x, 3.3, 1.84, 0.095)
        if (i < 4) {
          this.box(a, 0x296f95, x, 1.65, -1.2, 1.11, 3.29, 0.1)
          this.box(a, 0x9baab4, x + 0.42, 1.22, -1.1, 0.055, 0.77, 0.06)
        }
      }
      for (let i = 0; i < 5; i++) {
        const car = carAssets.get(i % 2 ? 'cross' : 'family')!.clone()
        car.position.set(side * (7 + i * 3), 0, 7)
        car.rotation.y = Math.PI
        a.add(car)
      }
    }
    for (let i = -5; i <= 5; i++) this.box(a, 0xe0dddb, i * 0.8, 0.016, 14, 0.46, 0.03, 5.8)
    this.sign(a, 'כניסה   •   כרטיסים', 0, 2.94, -0.93, 7, 0.6, '#041c3a')
    const drive = carAssets.get('hatch')!.clone()
    drive.rotation.y = Math.PI / 2
    a.add(drive)
    this.cars.push(drive)
    const poster = [this.texture('chairs.jpg'), this.texture('cars.jpg')]
    for (const g of [a, b])
      for (let i = 0; i < 4; i++) {
        const x = (i < 2 ? -1 : 1) * (6 + (i % 2) * 3.2)
        const y = g === a ? 6.7 : 2.6,
          z = g === a ? -0.8 : -1.95
        this.box(g, this.warm, x, y, z, 2.64, 3.64, 0.1)
        this.mesh(g, new T.PlaneGeometry(2.52, 3.5), poster[i % 2], x, y, z + 0.08)
        this.sign(g, i % 2 ? 'דקה לשבת' : 'בלי כיסא', x, y - 1.38, z + 0.1, 2.54, 0.65, '#140f27', '#ffe135')
      }
    this.box(b, 0x5d133c, 0, -0.08, 2, 34, 0.14, 24)
    this.box(b, 0x0e2442, 0, 3, -2.26, 32, 7, 0.22)
    this.box(b, 0x201934, 0, 5.54, 1, 36, 0.3, 17)
    for (let i = -6; i <= 6; i++) {
      this.box(b, this.warm, i * 2, 5.37, 2, 0.068, 0.04, 13)
      this.box(b, 0xc76e61, i * 2, 0.006, 4, 0.042, 0.01, 13)
      if (Math.abs(i) < 4) continue
      this.box(b, 0x111727, i * 1.77, 1.24, 0.75, 1, 2.48, 0.54)
      this.sign(b, 'כרטיסים', i * 1.77, 2.09, 1.04, 0.98, 0.36)
      this.box(b, this.mint, i * 1.77, 1.49, 1.04, 0.76, 0.62, 0.06)
    }
    this.box(b, 0xa31232, 0, 0.53, 0.2, 10, 1.08, 1)
    this.box(b, 0xffe1ad, 0, 1.07, 0.2, 10.2, 0.11, 1.1)
    for (let i = -4; i <= 4; i++) {
      this.box(b, this.warm, i, 0.55, 0.73, 0.052, 0.93, 0.035)
      this.sign(
        b,
        ['פופקורן • 42', 'קולה • 28', 'קומבו • 70'][Math.abs(i) % 3],
        i * 1.2,
        3.24,
        -1.8,
        1.14,
        0.76,
        '#df1831',
        '#ffeb7c',
      )
    }
    this.sign(b, 'מזנון   •   עוד רגע מתחילים', 0, 4.45, -2.04, 10, 1, '#16264d', '#ffc747')
    for (const x of [-3.6, 3.6]) {
      this.box(b, 0xb31e31, x, 2.35, 0, 1.57, 0.36, 1.04)
      for (let i = 0; i < 68; i++)
        this.ball(
          b,
          i % 3 ? 0xffd44b : 0xfff4b4,
          x + Math.sin(i * 34) * 0.62,
          1.25 + Math.sin(i * 55) * 0.21,
          0.25 * Math.cos(i),
          0.126,
        )
      for (const k of [-1, 1]) this.box(b, gold, x + k * 0.72, 1.71, 0.41, 0.08, 1.1, 0.06)
      this.sign(b, 'פופקורן', x, 2.37, 0.54, 1.39, 0.34, '#ba1121')
      this.box(b, 0x23304b, x * 0.77, 1.25, -1.69, 1.84, 2.49, 0.85)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 4; j++) {
          this.post(b, j % 2 ? red : 0x0097bf, x * 0.77 + i * 0.305, 0.48 + j * 0.51, -1.17, 0.121, 0.38)
          this.box(b, this.mint, x * 0.77, 0.24 + j * 0.51, -1.07, 1.7, 0.035, 0.03)
        }
    }
    for (const x of [-2, 2]) {
      this.box(b, 0x151220, x, 1.65, -0.27, 0.81, 0.92, 0.49)
      this.box(b, red, x, 1.94, 0.01, 0.8, 0.26, 0.12)
      this.sign(b, 'קולה', x, 1.94, 0.084, 0.59, 0.16, '#ca1631')
      for (const side of [-1, 1]) this.post(b, 0x272634, x + side * 0.17, 1.64, 0.05, 0.052, 0.22)
    }
    for (const x of [-9, 9]) {
      this.box(b, 0x150923, x, 2.1, 4.55, 6, 4.4, 0.25)
      this.sign(b, 'לאולמות   1–7', x, 3.28, 4.74, 4, 0.53, '#151525', '#fdbf41')
      for (const s of [-1, 1]) this.box(b, this.warm, x + s * 1.71, 1.55, 4.79, 0.053, 3.1, 0.07)
    }
    this.batch(b)
  }
  inside() {
    const g = this.hall
    const cube = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const o = this.mesh(g, this.rounded, color, x, y, z)
      o.scale.set(w, h, d)
      return o
    }
    this.box(g, 0x171225, 0, -0.21, 9, 24, 0.4, 40)
    this.box(g, 0x151327, 0, 11.6, 9, 24, 0.3, 39)
    this.box(g, 0x160f21, 0, 5.6, -8.55, 24, 12, 0.35)
    const { x: doorX, y: floor, z: doorZ, half } = entrance
    // Model the opening in the rear wall, including a lit corridor beyond.
    for (const [start, end] of [
      [-12, doorX - half],
      [doorX + half, 12],
    ]) {
      this.box(g, black, (start + end) / 2, 5.9, 24, end - start, 12, 0.35)
    }
    this.box(g, black, doorX, floor / 2, 24, 2 * half, floor, 0.35)
    this.box(g, black, doorX, floor + 4.47, 24, 2 * half, 3.96, 0.35)
    this.box(g, 0x5e2039, doorX, floor - 0.1, 26.6, 4.4, 0.2, 6)
    this.box(g, 0xb58562, doorX, floor + 1.4, 29.4, 4.6, 2.9, 0.2)
    this.box(g, 0x423043, doorX, floor + 2.75, 26.6, 4.6, 0.15, 6)
    for (let n = 0; n < 3; n++) this.box(g, this.bulb, doorX, floor + 2.64, 24.65 + n * 1.9, 3.7, 0.06, 0.15)
    this.sign(
      g,
      'מזנון   •   יציאה',
      doorX,
      floor + 1.72,
      29.26,
      2.84,
      0.49,
      '#311738',
      '#ffc865',
    ).rotation.y = Math.PI
    this.box(g, 0xbd894a, doorX, floor + 0.018, doorZ, half * 2, 0.032, 0.2)
    this.doors.forEach((hinge, i) => {
      const side = i * 2 - 1
      const mid = -side * half * 0.5
      this.box(g, 0x915838, doorX + side * 2.13, floor + 1.35, 26.6, 0.16, 2.8, 5.65)
      this.box(g, this.warm, doorX + side * 2.04, floor + 0.34, 26.6, 0.04, 0.045, 5.65)
      this.box(g, 0x382b3c, doorX + side * (half + 0.06), floor + 1.27, doorZ - 0.1, 0.14, 2.54, 0.19)
      this.box(g, this.warm, doorX + side * (half + 0.06), floor + 1.27, doorZ - 0.21, 0.03, 2.45, 0.025)
      hinge.position.set(doorX + side * half, floor, doorZ)
      this.box(hinge, 0x761832, mid, 1.25, 0, half - 0.016, 2.48, 0.106)
      this.box(hinge, 0x9e233d, mid, 1.62, -0.062, 0.93, 1.44, 0.018)
      this.box(hinge, 0x21192a, mid, 0.19, -0.06, 1.08, 0.28, 0.03)
      this.box(hinge, 0x231726, mid, 1.08, -0.105, 0.88, 0.16, 0.11)
      this.box(hinge, 0xe7b065, mid, 1.1, -0.164, 0.82, 0.068, 0.03)
      this.box(hinge, 0xffc879, mid, 1.62, -0.08, 0.39, 0.025, 0.02)
    })
    this.box(g, 0x050715, 0, 5.9, -8, 19.72, 9.89, 0.33)
    for (const s of [-1, 1]) {
      this.box(g, black, s * 11.94, 5.8, 8, 0.4, 12, 34)
      for (let i = 0; i < 19; i++) {
        const z = i * 1.68 - 6.8
        this.box(g, i % 2 ? 0x5a1339 : 0x8e1736, s * 11.65, 7.55, z, 0.3, 3.6, 1.61)
        this.box(g, i % 2 ? 0x333146 : 0x212137, s * 11.65, 2.77, z, 0.33, 5.8, 1.61)
        this.box(g, this.warm, s * 11.45, 5.72, z, 0.038, 0.044, 1.68)
        if (i % 3 === 1) {
          this.box(g, 0x060913, s * 11.27, 7.28, z, 0.56, 0.95, 0.64)
          this.box(g, black, s * 6.5, 11.18, z, 1, 0.42, 0.76)
          this.ball(g, this.bulb, s * 8.3, 11.38, z, 0.13, 0.055, 0.13)
        }
      }
      this.sign(g, 'יציאת חירום', s * 10.55, 3.13, -6.77, 1.82, 0.52, '#00804b')
      this.box(g, 0x621733, s * 10.52, 1.35, -6.94, 1.94, 2.68, 0.35)
      this.box(g, this.mint, s * 10.52, 1.16, -6.74, 1.5, 0.055, 0.05)
      this.box(g, 0x85203e, s * 10.51, 6, -7.27, 1.8, 11.6, 0.71)
    }
    this.box(g, 0x392237, 0, 5.1, 23.1, 23, 0.33, 3.4)
    this.box(g, 0x251f32, 0, 8.58, 21, 23, 0.64, 5.5)
    this.box(g, this.warm, 0, 8.27, 18.3, 22, 0.035, 0.12)
    for (let i = -8; i <= 8; i++) {
      cube(0x981435, 1.25 * i, 9.38, 21, 0.97, 1.07, 0.42)
      this.box(g, 0x262334, 1.25 * i, 9.2, 19, 0.99, 0.53, 0.08)
    }
    this.box(g, 0x070710, 0, 9.9, 23.6, 4.8, 1.44, 0.25)
    this.ball(g, this.bulb, 0, 9.83, 23.1, 0.2)
    for (const s of [-1, 1]) {
      this.sign(g, s === 1 ? 'יציאה' : 'אולם 7', s * 7.9, 8.01, 23.54, 2.12, 0.43, '#006242').rotation.y =
        Math.PI
      if (s === 1) this.box(g, 0x721935, 7.9, 6.54, 23.68, 2.23, 2.52, 0.12)
      this.sign(
        g,
        s === 1 ? 'נא לכבות טלפונים ניידים' : 'נא לשמור על השקט',
        s * 4.35,
        7.45,
        23.25,
        4.29,
        0.64,
        '#251d45',
      ).rotation.y = Math.PI
    }
    const nums = paint(512, 512, (c) => {
      c.fillStyle = '#14101b'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#ffd390'
      c.font = 'bold 77px Arial'
      c.textAlign = 'center'
      for (let i = 0; i < 16; i++) c.fillText(String(i + 1), (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 91)
    })
    const numMat = new T.MeshBasicMaterial({ map: nums })
    const plaque = (n: number, x: number, y: number, z: number, scale = 1) => {
      const geo = new T.PlaneGeometry(0.16 * scale, 0.13 * scale),
        a = geo.attributes.uv
      for (let j = 0; j < a.count; j++)
        a.setXY(j, (a.getX(j) + (n % 4)) / 4, (a.getY(j) + 3 - Math.floor(n / 4)) / 4)
      this.mesh(g, geo, numMat, x, y, z).rotation.y = Math.PI
    }
    for (let r = 0; r < rows; r++) {
      const y = r * rise,
        z = r * step
      this.box(g, 0x451632, 0, y - 0.18, z, 23, 0.35, step)
      for (const x of [-10.77, 0, 10.77]) {
        for (const part of [0, 1]) {
          this.box(
            g,
            0x271a32,
            x,
            y + (part * rise) / 2 - 0.11,
            z + (part * step) / 2,
            1.44,
            0.22,
            step * 0.5,
          )
          this.box(
            g,
            this.warm,
            x,
            y + (part * rise) / 2 + 0.012,
            z + (part * step) / 2 - 0.395,
            1.39,
            0.025,
            0.05,
          )
        }
      }
      for (const s of [-1, 1]) plaque(r, s * 0.755, y + 0.61, z + 0.15, 1.42)
    }
    for (const { row: r, col } of slots) {
      const { x, y, z } = seat(r, col)
      this.box(g, black, x, y + 0.25, z, 0.66, 0.48, 0.52)
      cube(r % 2 ? 0x97132c : 0xa41835, x, y + 0.76, z + 0.365, 1.062, 1.04, 0.26).rotation.x = 0.104
      cube(0xcc2241, x, y + 0.95, z + 0.232, 0.89, 0.55, 0.22).rotation.x = 0.095

      plaque(col < 0 ? col + 8 : col + 7, x, y + 1.08, z + 0.55)
      for (const d of [-0.52, 0.52]) {
        this.box(g, black, x + d, y + 0.51, z, 0.114, 0.49, 0.55)
        this.box(g, 0x272533, x + d, y + 0.72, z - 0.12, 0.146, 0.11, 0.76)
        this.post(g, 0x080917, x + d, y + 0.773, z - 0.36, 0.084, 0.04)
      }
      if ((r * 35 + col) % 9 === 0 && r !== 4) {
        this.post(g, red, x + 0.51, y + 0.865, z - 0.36, 0.072, 0.21)
        this.post(g, 0xffffff, x + 0.51, y + 0.98, z - 0.36, 0.081, 0.025)
        this.post(g, 0xffdfb2, x + 0.51, y + 1.05, z - 0.36, 0.009, 0.17)
      }
      if ((r * 27 + col) % 13 === 0)
        this.box(g, 0xf89821, x + 0.23, y + 0.08, z - 0.61, 0.22, 0.09, 0.27).rotation.y = r
    }
    for (let i = 0; i < 140; i++) {
      const r = i % 13
      this.ball(
        g,
        0xffcf79,
        Math.sin(i * 77) * 9,
        r * rise + 0.04,
        r * step - 0.57 + Math.sin(i * 28) * 0.19,
        0.03,
      )
    }
    this.batch(g, [this.rounded])
    this.pads.receiveShadow = true
    g.add(this.pads)
    const surface = new T.PlaneGeometry(projection.width, projection.height, 48, 1)
    const a = surface.attributes.position
    for (let i = 0; i < a.count; i++) a.setZ(i, projection.curve * a.getX(i) ** 2)
    this.mesh(g, surface, new T.MeshBasicMaterial({ map: this.map }), 0, projection.y, projection.z)
    const beam = new T.ConeGeometry(1, 30, 32, 1, true)
    const lightCone = this.mesh(g, beam, this.beam, 0, 7.85, 7.62)
    lightCone.scale.set(8.75, 1, 3.9)
    lightCone.rotation.x = 1.44
    const points = []
    for (let i = 0; i < 770; i++) {
      const u = (i % 100) / 100
      points.push(Math.sin(i * 162) * u * 6, 9.82 - u * 4 + Math.sin(i * 35) * u * 3, 23 - u * 29)
    }
    this.dust.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.add(this.dust, ...this.doors)
  }
  snack(kind: Snack) {
    let obj = this.snackCache.get(kind)
    if (obj) return obj.clone()
    obj = new T.Group()
    const cup = isCup(kind),
      bucket = kind === 'bucket'
    if (bucket || cup) {
      const h = bucket ? 0.42 : 0.297,
        r = bucket ? 0.225 : 0.112
      const map = paint(512, 256, (c) => {
        c.fillStyle = '#c41930'
        c.fillRect(0, 0, 512, 256)
        if (bucket) {
          c.fillStyle = '#ffe5b2'
          for (let i = 0; i < 13; i++) c.fillRect(i * 42, 0, 17, 256)
        }
        c.textAlign = 'center'
        c.fillStyle = '#fff'
        c.strokeStyle = '#821622'
        c.lineWidth = 9
        c.font = 'italic 900 58px Arial'
        for (const x of [128, 384]) {
          const s = bucket ? 'POP!' : 'COLA'
          c.strokeText(s, x, 149)
          c.fillText(s, x, 149)
        }
      })
      this.mesh(obj, new T.CylinderGeometry(r, r * 0.7, h, 18), new T.MeshStandardMaterial({ map }), 0, 0, 0)
      this.post(obj, 0xfffcdf, 0, h / 2, 0, r * 1.07, 0.024)
      if (cup) {
        this.post(obj, 0x492015, 0, h / 2 + 0.012, 0, r * 0.9, 0.012)
        this.post(obj, 0xdcefff, 0, h / 2 + 0.02, 0, r * 0.96, 0.013)
        this.rod(obj, 0xff304a, [0, h * 0.5, 0], [0.035, h * 0.5 + 0.2, 0], 0.013)
      } else
        for (let i = 0; i < 36; i++)
          this.ball(
            obj,
            i % 2 ? 0xffffbc : gold,
            Math.sin(i * 52) * 0.16,
            0.243 + 0.04 * Math.sin(i * 11),
            Math.cos(i * 94) * 0.135,
            0.046,
          )
    } else if (kind === 'bag') {
      this.box(obj, gold, 0, 0, 0, 0.24, 0.32, 0.051)
      this.sign(obj, 'ביס', 0, 0, 0.031, 0.21, 0.14, '#e03618')
    } else
      for (let i = 0; i < (kind === 'handful' ? 14 : 8); i++)
        this.ball(
          obj,
          i % 2 ? 0xffffaf : 0xffc342,
          Math.sin(i * 32) * 0.11,
          0.08 * Math.cos(i * 9),
          0.09 * Math.cos(i * 16),
          0.055,
        )
    this.batch(obj)
    this.snackCache.set(kind, obj)
    return obj.clone()
  }
}
