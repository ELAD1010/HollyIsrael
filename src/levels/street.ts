import * as T from 'three'
import { streetOccluders } from '../rendering/streetVisibility'
import { Fighter } from '../combat/fighter'
import { Builders, white, blue, steel, red, yellow, navy } from './builders'
import type { LevelDefinition } from './definition'
import { paint, paving } from '../rendering/summer'
import type { Assets } from '../rendering/assets'
import { buildings, parked, sidewalks } from './parking'
import { carAssets, plate } from '../vehicles/view'
const shops = [
  'פלאפל הצומת',
  'פיצה השכונה',
  'המספרה של אבי',
  'מכולת האחים',
  'שווארמה המלך',
  'פיצוציית המרכז',
  'פרחים לדליה',
  'פלאפל גולדה',
]
const brand = [0x087664, 0xe3412d, 0x192e54, 0x2965b5, 0x922338, 0xe05b10, 0xbd346a, 0x224777]
const PI = Math.PI
export class Street {
  root = new T.Group()
  people: ReturnType<Assets['fighter']>[] = []
  traffic: T.Group[] = []
  lights = new T.MeshBasicMaterial({ color: 0xffed9e })
  constructor(
    public level: LevelDefinition,
    assets: Assets,
  ) {
    const b = new Builders(),
      g = new T.Group(),
      box = b.box.bind(b),
      rod = b.rod.bind(b)
    this.root.add(g)
    const sky = new T.Mesh(
      new T.SphereGeometry(163, 40, 28),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v;void main(){vec3 d=normalize(v);float s=dot(d,normalize(vec3(-.34,.25,-1.)));vec3 c=mix(vec3(1.,.44,.13),vec3(.14,.42,.86),smoothstep(.025,.72,d.y));c+=vec3(1.,.58,.12)*pow(max(s,0.),17.)*.67+smoothstep(.998,.9988,s);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
      }),
    )
    this.root.add(sky)
    const tar = paint(512, 512, (c) => {
      c.fillStyle = '#60606a'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 44000; i++) {
        c.fillStyle = i % 2 ? '#00000021' : '#ffead621'
        c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
      }
    })
    tar.repeat.set(24, 24)
    const road = b.mesh(
      g,
      new T.PlaneGeometry(200, 200),
      new T.MeshStandardMaterial({ map: tar }),
      0,
      -0.025,
      0,
    )
    road.rotation.x = -PI / 2
    road.castShadow = false
    for (const [x, z, w, d] of sidewalks) {
      const map = paving()
      map.repeat.set(2, d / 4)
      const sidewalk = b.mesh(g, new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map }), x, 0.044, z)
      sidewalk.rotation.x = -PI / 2
      for (let i = 0; i < d; i++)
        box(
          g,
          i % 2 ? white : !z || (i > 4 && i < d - 4) ? blue : red,
          Math.sign(x) * 9,
          0.044,
          z - d / 2 + i + 0.5,
          0.28,
          0.141,
          0.991,
        )
    }
    for (let i = -18; i <= 18; i++) box(g, white, 0, -0.016, i * 4, 0.12, 0.016, 2.21)
    for (const s of [-1, 1]) {
      for (const z of [-19, -9, 9, 19])
        for (let x = -8; x <= 8; x += 1.44) box(g, white, x, -0.009, z, 0.74, 0.02, 1.83)
      for (let z = -60; z <= 60; z += 7)
        if (Math.abs(z) > 20) {
          box(g, white, s * 5.78, -0.01, z, 0.09, 0.018, 6.95)
          box(g, white, s * 7.2, -0.01, z + 3.47, 2.88, 0.018, 0.106)
        }
      for (const z of [-46, -28, -7, 7, 28, 46]) {
        const x = s * 10
        b.post(g, navy, x, 2.9, z, 0.085, 5.8)
        rod(g, navy, [x, 5.72, z], [x - 1.72 * s, 6.21, z], 0.078)
        box(g, navy, x - 1.75 * s, 6.21, z, 1.22, 0.173, 0.36)
        box(g, this.lights, x - 1.75 * s, 6.1, z, 1.11, 0.1, 0.31)
        const px = s * 14.7
        b.post(g, 0x98603e, px, 3.18, z, 0.19, 6.36)
        box(g, 0xa56b51, px, 0.28, z, 1.4, 0.55, 1.4)
        for (let k = 0; k < 9; k++) {
          const a = k * 2.4
          const leaf = b.ball(
            g,
            k % 2 ? 0x478441 : 0x1c7647,
            px + Math.sin(a) * 1.07,
            6.24 + Math.cos(k * 11) * 0.3,
            z + Math.cos(a) * 1.07,
            0.42,
            0.143,
            1.46,
          )
          leaf.rotation.set(0.26 * Math.sin(a * 8), a, 0.11, 'YXZ')
        }
        if (Math.abs(z) === 7) {
          const sign = b.sign(g, 'P', x, 3.48, z, 1.04, 1.13)
          sign.rotation.y = s > 0 ? 0 : PI
          box(g, navy, x, 2.38, z, 0.44, 1.12, 0.42)
          for (let j = 0; j < 3; j++)
            b.ball(
              g,
              j === 0 ? 0xff4a40 : j === 2 ? 0x43dc7c : yellow,
              x,
              2.71 - j * 0.326,
              z + 0.22 * s,
              0.133,
            )
        }
      }
      for (const z of [-32, 3, 32]) {
        for (let i = 0; i < 4; i++) box(g, 0xaf6036, s * (12.67 + i * 0.2), 0.573, z, 0.16, 0.078, 2.43)
        for (const j of [-1, 1]) box(g, navy, s * 13, 0.29, z + j, 0.52, 0.58, 0.113)
        box(g, 0xb86744, s * 13.34, 0.92, z, 0.1, 0.4, 2.46)
      }
      const stop = s * 32
      box(g, 0x436178, 13 * s, 2.72, stop, 2.1, 0.15, 4.65)
      for (const j of [-1, 1]) b.post(g, steel, 13.71 * s, 1.36, stop + 2 * j, 0.072, 2.7)
      box(g, 0x75adbb, 13.71 * s, 1.52, stop, 0.09, 2, 4)
      b.sign(g, 'חולון   •   89   3', 13 * s, 2.47, stop + 2.04, 2, 0.47)
      for (let k = 0; k < 2; k++) {
        const x = s * (11 + k * 1.51)
        box(g, k ? 0x2471b1 : 0x269254, x, 0.67, 24, 1.31, 1.32, 1.03)
        box(g, navy, x, 1.28, 24, 1.38, 0.16, 1.12)
        b.sign(g, k ? 'נייר' : 'מיחזור', x, 0.88, 24.53, 0.89, 0.36, k ? '#135996' : '#156449')
      }
      for (let i = 0; i < 2; i++) {
        const x = s * (11.3 + i * 0.88)
        for (const k of [-1, 1])
          b.mesh(g, new T.TorusGeometry(0.352, 0.035, 6, 24), 0x222536, x, 0.42, -3 + k * 0.69).rotation.y =
            PI / 2
        for (const k of [-1, 1]) {
          rod(g, red, [x, 0.42, -3 + k * 0.69], [x, 0.51, -3], 0.035)
          rod(g, red, [x, 0.42, -3 + k * 0.69], [x, 1, -3.25], 0.035)
        }
        rod(g, steel, [x, 0.42, -2.31], [x, 1.22, -2.5], 0.04)
        box(g, navy, x, 1, -3.25, 0.18, 0.09, 0.273)
        box(g, navy, x, 1.22, -2.5, 0.62, 0.05, 0.05)
      }
    }
    for (let i = 0; i < 7; i++) box(g, white, -19.5 - i * 3.16, 0, 11, 0.09, 0.022, 5.4)
    const sign = b.sign(g, 'פריקה וטעינה בלבד', 8.87, 2.01, -5.22, 1.93, 0.56, '#d83132')
    sign.rotation.y = -0.61
    b.post(g, steel, 8.86, 1, -5.3, 0.048, 2)
    for (const z of [-5, 5]) box(g, white, 7, 0.004, z, 3.5, 0.024, 0.13)
    box(g, white, 5.3, 0.004, 0, 0.093, 0.024, 10)
    buildings.forEach(([x, z, w, d], i) => {
      const facade = new T.Group()
      g.add(facade)
      facade.position.set(Math.sign(x) * (Math.abs(x) - w / 2), 0, z)
      facade.rotation.y = (-Math.sign(x) * PI) / 2
      const floors = 4 + ((i * 3) % 5),
        top = 4 + floors * 3
      box(facade, [0xe9c89d, 0xffefd4, 0xdcb690, 0xf6dfb4][i % 4], 0, top / 2, -w / 2, d, top, w)
      for (let j = 0; j < 2; j++) {
        const cx = d * (j ? -0.246 : 0.246),
          id = (i * 2 + j + (x > 0 ? 1 : 0)) % shops.length,
          c = brand[id]
        box(facade, 0x17304a, cx, 1.52, 0.02, d * 0.47, 3, 0.21)
        for (let k = -2; k < 3; k++) {
          const xx = cx + k * d * 0.09
          box(facade, k === 0 ? 0x31505d : 0x497d89, xx, 1.44, 0.15, d * 0.082, 2.74, 0.05)
          if (k)
            for (let h = 0; h < 3; h++)
              box(facade, h === 2 ? 0xffd271 : c, xx, 0.42 + h * 0.52, 0.202, d * 0.08, 0.243, 0.05)
        }
        box(facade, c, cx, 2.83, 0.74, d * 0.487, 0.19, 1.43).rotation.x = 0.21
        for (let k = 0; k < 12; k++)
          box(facade, k % 2 ? white : c, cx + (k - 5.5) * d * 0.04, 2.61, 1.4, d * 0.04, 0.32, 0.109)
        b.sign(facade, shops[id], cx, 3.53, 0.23, d * 0.472, 0.975, '#' + c.toString(16).padStart(6, '0'))
      }
      // Apartment entrances and service windows along the two side streets.
      if (!z || Math.abs(z) === 26)
        for (const side of [-1, 1]) {
          if (z && side !== -Math.sign(z * x)) continue
          const end = new T.Group()
          facade.add(end)
          end.position.set((side * d) / 2, 0, -w / 2)
          end.rotation.y = (side * PI) / 2
          box(end, navy, 4, 1.54, 0.05, 3.4, 3.12, 0.16)
          for (const f of [-1, 1]) {
            box(end, 0x487382, 4 + f * 0.78, 1.49, 0.15, 1.41, 2.88, 0.08)
            box(end, white, 4 + f * 0.14, 1.35, 0.235, 0.048, 0.57, 0.075)
          }
          box(end, white, 4, 3.18, 0.69, 4.6, 0.19, 1.55)
          b.sign(end, String(12 + i * 2 + (side === 1 ? 1 : 0)), 6.12, 2.19, 0.1, 0.67, 0.49)
          box(end, steel, -8.6, top / 2, 0.089, 0.125, top, 0.144)
          for (let j = 0; j < floors; j++)
            for (const xx of [-6, -2, 2, 6]) {
              const y = 5.42 + j * 3
              box(end, white, xx, y, 0.05, 2.35, 1.89, 0.15)
              box(end, (j + xx + i) % 5 ? 0x44566c : 0xffbe69, xx, y, 0.13, 2.12, 1.64, 0.08)
              box(end, white, xx, y - 0.88, 0.18, 2.55, 0.085, 0.46)
              if (j % 2 === 0 && xx === 2) box(end, 0xeaddbe, xx + 1.46, y - 0.46, 0.25, 0.84, 0.61, 0.5)
            }
        }
      for (let j = 0; j < floors; j++) {
        const y = 5.5 + j * 3
        for (let k = -1; k <= 1; k++) {
          const xx = k * d * 0.31
          box(facade, white, xx, y, 0.063, 2.65, 2.12, 0.147)
          box(facade, (j + i + k) % 3 ? 0x465d73 : 0xffc679, xx, y, 0.162, 2.39, 1.89, 0.07)
          box(facade, steel, xx, y, 0.218, 0.08, 1.93, 0.06)
          if (k === 0) {
            box(facade, white, 1.28, y - 0.56, 0.474, 0.91, 0.59, 0.49)
            for (let n = 0; n < 4; n++)
              box(facade, steel, 1.28, y - 0.72 + 0.09 * n, 0.726, 0.781, 0.034, 0.036)
          } else {
            box(facade, white, xx, y - 1, 0.824, d * 0.285, 0.174, 1.76)
            box(facade, 0x78a2aa, xx, y - 0.46, 1.63, d * 0.279, 0.865, 0.07)
            box(facade, navy, xx, y, 1.63, d * 0.28, 0.068, 0.09)
            if ((i + j + k) % 2) b.ball(facade, 0x57864a, xx + 0.62, y + 0.13, 1.34, 0.36, 0.39, 0.35)
          }
        }
      }
      box(facade, white, 0, top, -w / 2, d + 0.28, 0.39, w + 0.5)
      for (const k of [-1, 1]) {
        b.post(facade, white, k * 3, top + 1.24, -1.5, 0.54, 1.98)
        box(facade, 0x193655, k * 3 + 1.34, top + 0.86, -1.46, 1.43, 2.21, 0.095).rotation.x = -0.78
        b.post(facade, navy, k * 2.6, top + 0.77, -6, 0.74, 1.5)
      }
    })
    for (const side of [-1, 1])
      for (let i = -6; i <= 6; i++) {
        const h = 8 + Math.abs(Math.sin(i * 10)) * 25
        for (const [x, z] of [
          [i * 12, side * 78],
          [side * 52, i * 12],
        ]) {
          box(g, i % 2 ? 0xe6b68b : 0xffedc9, x, h / 2, z, 11.8, h, 11)
          for (let j = 4; j < h; j += 3) box(g, 0x7a848d, x, j, z, 11.95, 1.35, 11.13)
        }
      }
    b.batch(g)
    // Share parked body and wheel geometry across the street.
    const instances = new Map<T.BufferGeometry, T.Mesh[]>()
    parked.forEach(([model, x, z, yaw], i) => {
      const obj = carAssets.get(model)!.clone()
      obj.position.set(x, 0, z)
      obj.rotation.y = yaw
      obj.updateMatrixWorld()
      obj.traverse((m) => {
        if (m instanceof T.Mesh) {
          if (!instances.has(m.geometry)) instances.set(m.geometry, [])
          instances.get(m.geometry)!.push(m)
        }
      })
      const tag = new T.Group()
      tag.position.copy(obj.position)
      tag.rotation.y = yaw
      plate(tag, model, i + 3)
      this.root.add(tag)
    })
    for (const list of instances.values()) {
      const m = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
      list.forEach((v, i) => m.setMatrixAt(i, v.matrixWorld))
      m.castShadow = m.receiveShadow = true
      this.root.add(m)
    }
    for (let i = 0; i < 4; i++) {
      const car = carAssets.get(i % 2 ? 'van' : 'hatch')!.clone()
      this.root.add(car)
      this.traffic.push(car)
    }
    streetOccluders(this.root)
    for (let i = 0; i < 10; i++) {
      const v = assets.fighter(1 + (i % 5))
      this.people.push(v)
      this.root.add(v.rig)
      v.rig.scale.setScalar(0.81 + (i % 3) * 0.045)
    }
  }
  walker = new Fighter(-1, 'brawler', new T.Vector3(), 1)
  lastTime = 0
  update(t: number, panic: number) {
    const dt = Math.max(0, Math.min(0.08, t - this.lastTime))
    this.lastTime = t
    this.lights.color.setScalar(1.4 + 0.64 * Math.sin(t * 0.45))
    this.traffic.forEach((c, i) => {
      const k = i % 2 ? 1 : -1
      c.rotation.y = (k * PI) / 2
      c.position.set(k * (((t * 8 + i * 29) % 108) - 54), 0, i < 2 ? -62 : 62)
    })
    this.people.forEach(({ rig, anim }, i) => {
      const s = i % 2 ? 1 : -1,
        sign = i % 4 < 2 ? 1 : -1
      rig.visible = panic < 5
      if (!rig.visible) return
      rig.position.set(
        s * (11.5 + (i % 2) * 0.37),
        0.05,
        (i - 4) * 6 + sign * (Math.sin(t * 0.24 + i) * 4 + panic * 6),
      )
      rig.rotation.y = (panic ? sign : sign * Math.cos(t * 0.24 + i)) > 0 ? 0 : PI
      this.walker.gait = panic ? 'run' : 'walk'
      this.walker.stepPhase = (t * (panic ? 2 : 0.63) + i * 0.28) % 1
      anim.play(this.walker, dt)
    })
  }
  dispose() {
    this.people.forEach((v) => v.anim.dispose())
  }
}
