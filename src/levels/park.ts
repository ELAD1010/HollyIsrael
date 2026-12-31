import * as T from 'three'
import { Builders, blue, navy, red, steel, teal, white, yellow } from './builders'
import { buildRide } from './rides'
import type { LevelDefinition } from './definition'
import type { Assets } from '../rendering/assets'
import { paint, paving, pool, sky } from '../rendering/summer'
const PI = Math.PI
export class Park {
  // Keep the four arena umbrellas separately cullable, including their ribs.
  canopies: { group: T.Group; x: number; z: number; r: number }[] = []
  root = new T.Group()
  clock = { value: 0 }
  moving: ((t: number) => void)[] = []
  visitors: { obj: T.Group; x: number; z: number }[] = []
  constructor(
    public level: LevelDefinition,
    public assets: Assets,
  ) {
    const b = new Builders(),
      g = new T.Group(),
      water = pool(this.clock)
    this.root.add(g, sky())
    const deck = paving(),
      grass = paint(256, 256, (c) => {
        c.fillStyle = '#71ba48'
        c.fillRect(0, 0, 256, 256)
        for (let j = 0; j < 12000; j++) {
          c.fillStyle = j % 2 ? '#086c2d55' : '#bef89466'
          c.fillRect(Math.random() * 256, Math.random() * 256, 2, 3)
        }
      })
    deck.repeat.set(32, 30)
    grass.repeat.set(40, 40)
    b.box(g, new T.MeshStandardMaterial({ map: grass }), 0, -0.27, -8, 155, 0.22, 163)
    const floor = b.mesh(
      g,
      new T.PlaneGeometry(154, 144),
      new T.MeshStandardMaterial({ map: deck, roughness: 0.46 }),
      0,
      -0.05,
      -12,
    )
    floor.rotation.x = -PI / 2
    floor.castShadow = false
    for (const [x, z, w, d] of [
      [-20, 3, 8, 18],
      [20, 1, 7, 19],
      [0, 14, 44, 4],
      [25, -29, 10, 37],
      [-7, -45, 20, 9],
      [-33, 17, 14, 19],
    ])
      b.box(g, 0x77bf3c, x, -0.043, z, w, 0.06, d)
    for (let j = 0; j < level.pools.length; j++) {
      const [x, z, w, d] = level.pools[j]
      const m = b.mesh(
        this.root,
        new T.PlaneGeometry(w, d, Math.round(w * 2), Math.round(d * 2)),
        water,
        x,
        0.012,
        z,
      )
      m.rotation.x = -PI / 2
      m.castShadow = false
      for (const s of [-1, 1]) {
        b.box(g, blue, x, 0.01, z + (s * d) / 2, w, 0.11, 0.21)
        b.box(g, white, x, 0.014, z + s * (d / 2 + 0.32), w + 0.95, 0.115, 0.46)
        b.box(g, blue, x + (s * w) / 2, 0.01, z, 0.21, 0.11, d)
        b.box(g, white, x + s * (w / 2 + 0.32), 0.015, z, 0.46, 0.114, d + 0.68)
        for (let i = 0; i < 3; i++)
          b.box(g, steel, x, 0.072, z + s * (d / 2 + 0.27 + 0.06 * i), w, 0.013, 0.023)
      }
      if (j === 0) {
        for (let i = -34; i <= 34; i++)
          b.ball(g, i % 2 ? red : white, i * 0.51, 0.09, z - 0.36, 0.235, 0.1, 0.106)
        for (const xx of [-12, -5, 5, 12]) {
          for (const t of [-0.4, 0.4])
            b.tube(
              g,
              steel,
              [
                [xx + t, 0, -9],
                [xx + t, 0.86, -9.1],
                [xx + t, 0.87, -9.76],
                [xx + t, 0, -9.97],
              ],
              0.047,
              14,
            )
          b.box(g, steel, xx, 0.14, -9.92, 0.8, 0.035, 0.16)
        }
        for (let i = 0; i < 6; i++)
          b.box(g, 0x9ee1e7, 15, 0.048 - i * 0.006, -9.74 - i * 0.32, 3.2, 0.048, 0.32)
      }
      for (let i = -1; i <= 1; i++) {
        const obj = assets.prop(i ? 'ring' : 'ball')
        this.root.add(obj)
        obj.position.set(x + i * w * 0.29, 0, z + (i % 2) * 2)
        this.moving.push((t) => {
          obj.position.y = 0.14 + Math.sin(t * 2 + x + i) * 0.061
          obj.rotation.set(0.085 * Math.cos(t * 2 + x), t * 0.18 + i, Math.sin(t * 1.7 + i) * 0.074)
        })
      }
    }
    for (const site of level.landmarks) {
      const local = new T.Group()
      local.position.set(...site.at)
      local.rotation.y = site.yaw
      local.scale.setScalar(site.scale)
      g.add(local)
      buildRide(b, local, site.kind)
    }
    const umbrella = (x: number, z: number, c = blue, r = 2.27) => {
      b.post(g, white, x, 1.5, z, 0.058, 3)
      const shade = new T.Group()
      const local = Math.abs(x) < 15 && Math.abs(z) <= 9
      const parent = local ? shade : g
      if (local) {
        this.root.add(shade)
        this.canopies.push({ group: shade, x, z, r })
      }
      const cap = b.mesh(parent, new T.ConeGeometry(r, 0.82, 10), c, x, 3.12, z)
      cap.material.side = T.DoubleSide
      b.post(parent, navy, x, 2.69, z, r, 0.115)
      b.ball(parent, white, x, 3.55, z, 0.109)
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5
        b.rod(parent, white, [x, 3.52, z], [x + r * Math.cos(a), 2.7, z + r * Math.sin(a)], 0.019)
      }
      if (local) b.batch(shade)
    }
    for (const [x, z, w] of level.solids) if (w < 0.5) umbrella(x, z)
    for (let i = -4; i <= 4; i++)
      for (let j = 0; j < 3; j++) umbrella(i * 4.6, 15 + j * 9, j === 1 ? teal : blue, 2.12)
    for (const s of [-1, 1])
      for (let j = 0; j < 9; j++)
        umbrella(s * (21 + (j % 2) * 3), -30 + j * 4.65, j % 3 ? blue : 0x00aeeb, 2.06)
    for (let i = -5; i < 5; i++)
      for (let j = 0; j < 3; j++) umbrella(-23 + i * 4.37, -42 - j * 5, i % 2 ? blue : 0xddd2bb, 2.1)
    // Graded palm leaf ribs, staggered fronds and a segmented trunk.

    const palm = (x: number, z: number, h: number) => {
      const w = h * 0.037
      for (let i = 0; i < 13; i++)
        b.post(
          g,
          i % 2 ? 0xa76439 : 0xbd8053,
          x,
          (h * (i + 0.5)) / 13,
          z,
          w * (1.28 - i * 0.017),
          h / 13 + 0.04,
        )
      const leaves = new T.Group()
      leaves.position.set(x, h, z)
      g.add(leaves)
      for (let i = 0; i < 13; i++) {
        let a = i * 2.4,
          points: number[] = [],
          indices: number[] = []
        for (let j = 0; j <= 12; j++) {
          const u = j / 12,
            len = h * (0.42 + 0.062 * Math.sin(i * 8)),
            r = u * len,
            y = len * (u * ((i % 3) * 0.45 + 0.48) - 1.08 * u * u)
          for (const s of [-1, 0, 1]) {
            const width = (1 - (j % 2) * 0.18) * s * Math.sin(PI * u) * len * 0.164
            points.push(
              Math.cos(a) * r - Math.sin(a) * width,
              y - Math.abs(width) * 0.5,
              Math.sin(a) * r + Math.cos(a) * width,
            )
          }
          if (j > 0) for (let k = j * 3; k < j * 3 + 2; k++) indices.push(k - 3, k, k - 2, k, k + 1, k - 2)
        }
        const geometry = new T.BufferGeometry()
        geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
        geometry.setIndex(indices)
        geometry.computeVertexNormals()
        const leaf = b.mesh(leaves, geometry, [0x18854c, 0x50ad2a, 0x92c92c, 0x279542][i % 4], 0, 0, 0)
        leaf.material.side = T.DoubleSide
      }
      for (let i = 0; i < 4; i++)
        b.ball(
          g,
          0x945733,
          x + 0.28 * Math.cos(i * 2),
          h - 0.38,
          z + 0.28 * Math.sin(i * 2),
          0.24,
          0.33,
          0.24,
        )
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++)
        palm(s * (19 + (i % 2) * 4), -34 + i * 7.9, 6.2 + Math.cos(i * 32 + s) * 1.3)
      for (let i = 0; i < 6; i++) palm(s * (6 + i * 5), 11 + (i % 2) * 2, 5.2 + (i % 3))
      b.post(g, 0xf08c4e, s * 10, 0.27, 3.5, 0.89, 0.62)
      b.post(g, white, s * 10, 0.6, 3.5, 0.96, 0.12)
      palm(s * 10, 3.5, 5.1)
      for (let i = 0; i < 9; i++)
        b.ball(g, 0x65b52f, s * 10 + Math.cos(i) * 0.53, 0.73, 3.5 + Math.sin(i) * 0.53, 0.43, 0.46, 0.43)
      for (let k = 0; k < 6; k++) {
        const x = s * (22 + k * 3.2),
          z = -14 - k * 6
        for (let j = 0; j < 9; j++)
          b.ball(g, j % 2 ? 0x479c41 : 0x83bc27, x + Math.cos(j) * 1.52, 0.4, z + j * 0.44, 0.97, 0.87, 0.95)
      }
      for (const z of [-28, -10, 8]) {
        const x = s * 18.44
        b.post(g, steel, x, 5.3, z, 0.115, 10.6)
        b.box(g, steel, x, 10.7, z, 2.25, 0.68, 0.34)
        for (let j = -1; j <= 1; j++) b.ball(g, white, x + j * 0.75, 10.64, z + 0.24, 0.3, 0.24, 0.11)
      }
    }
    // Wind sway stays on the GPU after batching foliage.
    for (const color of [0x18854c, 0x50ad2a, 0x92c92c, 0x279542]) {
      b.mat(color).onBeforeCompile = (shader) => {
        shader.uniforms.wind = this.clock
        shader.vertexShader =
          'uniform float wind;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\ntransformed.x += .085*sin(position.x+wind*1.8+position.z);',
          )
      }
    }
    const shop = (x: number, z: number, yaw: number, title: string, c: number) => {
      const kiosk = new T.Group()
      kiosk.position.set(x, 0, z)
      kiosk.rotation.y = yaw
      g.add(kiosk)
      b.box(kiosk, white, 0, 1.55, 0, 10, 3.1, 3)
      b.box(kiosk, navy, 0, 1.59, 1.55, 8, 1.65, 0.1)
      b.box(kiosk, c, 0, 0.47, 1.6, 9.2, 0.93, 0.33)
      b.box(kiosk, white, 0, 1, 1.76, 9.64, 0.15, 0.72)
      for (let j = -9; j <= 9; j++) {
        b.box(kiosk, j % 2 ? c : white, j * 0.54, 2.59, 1.98, 0.55, 0.14, 1.17).rotation.x = 0.38
        b.box(kiosk, j % 2 ? c : white, j * 0.54, 2.28, 2.5, 0.55, 0.28, 0.1)
        if (j % 3) b.post(kiosk, j % 2 ? teal : yellow, j * 0.4, 1.27, 1.73, 0.084, 0.41)
      }
      b.sign(kiosk, title, 0, 3.37, 1.67, 5.35, 1.19, '#073267')
    }
    shop(-17.42, 0, PI / 2, 'גלידה על המים', 0xff4360)
    shop(17.42, 0, -PI / 2, 'פלאפל בפיתה', 0xff9d00)
    shop(0, 12.74, PI, 'מלתחות', blue)
    for (let s of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const x = s * (0.54 + i * 1.06)
        b.post(g, steel, x, 0.46, 9.46, 0.034, 0.92)
        b.post(g, steel, s * 15.34, 0.46, i - 7, 0.034, 0.92)
        if (i === 5 || i === 6) continue
        b.rod(g, white, [x, 0.93, 9.46], [x + s * 1.06, 0.93, 9.46], 0.048)
        if (i % 4 === 0) b.box(g, i % 3 ? red : teal, x, 0.65, 9.47, 0.75, 0.71, 0.07)
      }
      b.box(g, steel, 15.34 * s, 0.92, 0, 0.07, 0.07, 17)
      for (const z of [-8.2, 7.85]) {
        const x = 14 * s
        b.post(g, white, x, 2.2, z, 0.046, 4.4)
        const flag = b.sign(this.root, 'ימית 2000', x, 3.73, z, 2.2, 0.83)
        flag.material.side = T.DoubleSide
        this.moving.push((t) => {
          flag.rotation.y = 0.5 * Math.sin(t * 2 + z)
          flag.position.x = x + s * 1.1 * Math.cos(flag.rotation.y)
          flag.position.z = z - s * 1.1 * Math.sin(flag.rotation.y)
        })
      }
    }
    for (let j = 0; j < 32; j++) {
      const x = 31 + (j % 3) * 2.5,
        z = -58 + j * 3.7,
        h = 7 + Math.sin(j * 1.5) * 3
      b.ball(g, 0x73aa4b, x, 0.8, z, 4.1, h * 0.47, 3.46)
      b.ball(g, 0x478447, x + 1.1, 2, z + 1.5, 4.25, h * 0.6, 3.7)
      b.ball(g, 0x92b968, -46 + j * 3.6, 1, -57, 5, h * 0.64, 4.6)
      if (j % 3 === 0) {
        b.box(g, 0xffe5b5, x + 14, h / 2, z, 8, h * 1.7, 7.8)
        for (let k = 1; k < h * 1.4; k += 2) b.box(g, 0x6291b5, x + 9.9, k, z, 0.3, 0.87, 6.5)
      }
    }
    for (let i = 0; i < 22; i++) {
      const x = -61 + i * 6,
        z = 41 + (i % 2) * 6,
        h = 5 + ((i * 7) % 11)
      b.box(g, i % 2 ? 0xebd7bc : 0xffe8c6, x, h / 2, z, 5, h, 5)
      for (let j = 1; j < h; j += 2) b.box(g, 0x67a4ba, x, j, z - 2.6, 3.8, 0.76, 0.24)
      b.ball(g, 0xb6b863, x, -1, -75, 13, 4 + (i % 5), 8)
      for (let j = 0; j < 3; j++)
        b.box(g, [red, white, steel][j], -64 + (i % 2) * 4, 0.61, 6 + i * 1.5 + j * 13, 2, 1.44, 1.34)
    }
    // Nested chairs and non-combat visitors beyond the fence.
    for (let i = 0; i < 26; i++) {
      const obj = assets.prop('chair'),
        s = i % 2 ? 1 : -1
      obj.position.set(s * (19 + (i % 4)), 0.49 + Math.max(0, i - 19) * 0.13, i >= 19 ? 7.5 : -28 + i * 2)
      obj.rotation.y = -s * 1.51
      g.add(obj)
    }
    for (let i = 0; i < 24; i++) {
      const obj = new T.Group(),
        x = (i % 2 ? 1 : -1) * (18.7 + (i % 3)),
        z = -27 + i * 1.5
      this.visitors.push({ obj, x, z })
      this.root.add(obj)
      const skin = i % 2 ? 0xedab77 : 0xd48a5c
      b.ball(obj, skin, 0, 1.58, 0, 0.18, 0.22, 0.18)
      b.ball(obj, navy, 0, 1.72, 0, 0.19, 0.106, 0.18)
      b.ball(obj, [red, yellow, teal, blue][i % 4], 0, 1.1, 0, 0.25, 0.38, 0.19)
      for (const s of [-1, 1]) {
        b.post(obj, skin, 0.115 * s, 0.41, 0, 0.092, 0.82)
        b.post(obj, skin, s * 0.26, 1.02, 0, 0.067, 0.54)
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = -10 + i * 2.79,
        z = -26.8
      b.tube(
        g,
        0xa6efff,
        [
          [x, 0, z],
          [x, 1.09, z + 0.27],
          [x, 1.57, z + 1],
          [x, 0.88, z + 1.64],
          [x, 0, z + 2],
        ],
        0.034,
        16,
      )
      const drop = b.ball(this.root, white, x, 0, z, 0.057)
      this.moving.push((t) => {
        const u = (t * 1.32 + i * 0.13) % 1
        drop.position.set(x, 6.3 * u * (1 - u), z + u * 2)
      })
    }
    b.batch(g)
  }
  update(t: number, panic: number, camera: T.Vector3, hero: T.Vector3) {
    const dx = camera.x - hero.x,
      dz = camera.z - hero.z
    for (const { group, x, z, r } of this.canopies) {
      const u = T.MathUtils.clamp(
        ((x - hero.x) * dx + (z - hero.z) * dz) / (dx * dx + dz * dz + 0.00001),
        0,
        1,
      )
      const near = Math.hypot(x - hero.x - dx * u, z - hero.z - dz * u) < r + 0.65
      group.visible = !(near && camera.y > 2.18 && Math.abs(1.25 + (camera.y - 1.25) * u - 3.04) < 1.98)
    }
    this.clock.value = t
    for (const f of this.moving) f(t)
    this.visitors.forEach(({ obj, x, z }, i) => {
      obj.position.set(
        x + Math.sign(x) * Math.min(12, panic * 2.2),
        Math.abs(Math.sin(t * (panic ? 10 : 3) + i)) * 0.078,
        z + Math.sin(t * 0.62 + i) * 1.7,
      )
      obj.rotation.z = 0.08 * Math.cos(t * 4 + i)
      obj.visible = panic < 5.4
      // Switch distant silhouettes to just their head and torso.
      if (obj.visible) {
        const detailed = camera.distanceToSquared(obj.position) < 39 ** 2
        for (let part = 3; part < obj.children.length; part++) obj.children[part].visible = detailed
      }
    })
  }
}
