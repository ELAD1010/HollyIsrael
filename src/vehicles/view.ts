import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { models, type Model, type Vehicle } from './vehicle'
import { Builders } from '../levels/builders'
import { paint } from '../rendering/summer'
const colors = { family: 0xfffdfa, sport: 0x202334, cross: 0x8e9aa6, hatch: 0xe63032, van: 0xfff7e9 }
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.27,
  metalness: 0.13,
  side: T.DoubleSide,
})
const dark = new T.MeshStandardMaterial({ color: 0x162333, roughness: 0.16 })
export const carAssets = new Map<Model, T.Group>()
export async function loadCars() {
  const loader = new GLTFLoader()
  await Promise.all(
    (Object.keys(models) as Model[]).map(async (model) => {
      const { scene } = await loader.loadAsync('./assets/models/' + model + '.glb')
      const root = new T.Group(),
        glass = new T.MeshStandardMaterial({
          color: 0x74b5d3,
          transparent: true,
          opacity: model === 'sport' ? 0.53 : 0.23,
          roughness: 0.14,
          depthWrite: false,
          side: T.DoubleSide,
        })
      scene.updateMatrixWorld()
      for (const part of scene.children) {
        const panels: T.BufferGeometry[] = [],
          windows: T.BufferGeometry[] = []
        part.traverse((o) => {
          if (!(o instanceof T.Mesh)) return
          const geom = o.geometry.clone().applyMatrix4(o.matrixWorld)
          geom.deleteAttribute('uv')
          const name = o.material.name
          const color = name === 'paint' ? new T.Color(colors[model]) : o.material.color
          const arr = new Float32Array(geom.attributes.position.count * 3)
          for (let i = 0; i < arr.length; i += 3) color.toArray(arr, i)
          geom.setAttribute('color', new T.BufferAttribute(arr, 3))
          ;(name === 'glass' ? windows : panels).push(geom.index ? geom.toNonIndexed() : geom)
        })
        const pivot = new T.Group()
        pivot.name = part.name
        root.add(pivot)
        const i = Number(part.name.slice(-1)),
          side = i % 2 ? -1 : 1
        if (part.name.startsWith('door'))
          pivot.position.set(
            (side * models[model][0]) / 2,
            0,
            i < 2 ? (model === 'van' ? 1.46 : 1.01) : -0.18,
          )
        if (part.name.startsWith('wheel'))
          pivot.position.set(
            side * (models[model][0] / 2 - 0.04),
            0.356,
            (i < 2 ? 1 : -1) * models[model][1] * 0.3125,
          )
        for (const list of [panels, windows])
          if (list.length) {
            const g = mergeGeometries(list)!
            g.translate(-pivot.position.x, -pivot.position.y, -pivot.position.z)
            const m = new T.Mesh(g, list === panels ? metal : glass)
            m.castShadow = list === panels
            m.receiveShadow = true
            pivot.add(m)
          }
      }
      carAssets.set(model, root)
    }),
  )
}
const b = new Builders()
export function plate(root: T.Group, model: Model, n: number) {
  const map = paint(256, 64, (c) => {
    c.fillStyle = '#ffc52c'
    c.fillRect(0, 0, 256, 64)
    c.fillStyle = '#1262b3'
    c.fillRect(0, 0, 20, 64)
    c.fillStyle = '#161623'
    c.font = 'bold 44px Arial'
    c.fillText(14 + (n % 80) + '-' + (472 + (n % 479)) + '-' + (18 + (n % 70)), 23, 49)
  })
  const mat = new T.MeshBasicMaterial({ map })
  for (const s of [-1, 1]) {
    const o = b.mesh(root, new T.PlaneGeometry(0.575, 0.15), mat, 0, 0.56, s * (models[model][1] / 2 + 0.076))
    if (s < 0) o.rotation.y = Math.PI
  }
}
export class CarView {
  root = new T.Group()
  body: T.Group
  wheel: T.Mesh
  lamps: T.Mesh[] = []
  damage: T.Group[] = []
  wheels: T.Group[] = []
  doors: T.Group[] = []
  smoke: T.Mesh[] = []
  trim: T.Mesh
  detachedAt = -1
  damageStage = 0
  constructor(
    public car: Vehicle,
    n: number,
  ) {
    const {
      model,
      size: [w, l],
    } = car
    const rig = carAssets.get(model)!.clone()
    this.body = rig
    this.root.add(rig)
    this.trim = b.box(rig, 0xbfc9cc, -0.52, 0.46, l / 2 + 0.07, 0.83, 0.065, 0.052)
    plate(rig, model, n)
    for (let i = 0; i < 4; i++) {
      const tire = rig.getObjectByName('wheel' + i) as T.Group
      this.root.add(tire)
      this.wheels.push(tire)
      this.doors.push(rig.getObjectByName('door' + i) as T.Group)
    }
    this.wheel = b.mesh(rig, new T.TorusGeometry(0.16, 0.022, 7, 24), dark, 0.44, 0.94, 0.658)
    this.wheel.rotation.x = -0.5
    b.box(this.wheel, dark, 0, 0, 0, 0.303, 0.045, 0.035)
    for (let i = 0; i < 8; i++) {
      const lamp = b.box(
        rig,
        new T.MeshBasicMaterial({ color: i < 2 ? 0xfff9ce : i < 4 ? 0xff1232 : i < 6 ? 0xfaffff : 0xff9c00 }),
        (i % 2 ? 1 : -1) * w * (i >= 6 ? 0.416 : 0.307),
        i === 4 || i === 5 ? 0.37 : 0.73,
        (i < 2 ? 1 : -1) * (l / 2 + 0.059),
        i >= 4 ? 0.14 : 0.412,
        0.09,
        0.021,
      )
      this.lamps.push(lamp)
    }
    for (let i = 0; i < 3; i++) {
      const g = new T.Group()
      this.damage.push(g)
      rig.add(g)
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        b.box(
          this.damage[0],
          0x54545a,
          s * (w / 2 + 0.012),
          0.51 + i * 0.038,
          0.35 - i * 0.087,
          0.016,
          0.012,
          0.61 - i * 0.06,
        ).rotation.x = 0.19
      for (let i = 0; i < 6; i++)
        b.rod(
          this.damage[1],
          0xdedddd,
          [0.28, 1.24, 0.83],
          [0.28 + 0.29 * Math.cos(i), 1.24 + 0.21 * Math.sin(i), 0.83 - 0.19 * Math.sin(i)],
          0.006,
        )
      b.box(this.damage[2], 0x403c40, s * 0.62, 0.62, l / 2 + 0.03, 0.63, 0.38, 0.119).rotation.z = 0.32 * s
    }
    for (let i = 0; i < 7; i++)
      this.smoke.push(
        b.ball(
          rig,
          new T.MeshBasicMaterial({ color: 0x544f58, transparent: true, opacity: 0.48, depthWrite: false }),
          0,
          0,
          0,
          0.2,
        ),
      )
  }
  deform(stage: number) {
    // Clone from the pristine shared GLB every time a threshold is crossed.
    const part = this.body.getObjectByName('body')!.children[0] as T.Mesh
    const original = carAssets.get(this.car.model)!.getObjectByName('body')!.children[0] as T.Mesh
    if (part.geometry !== original.geometry) part.geometry.dispose()
    this.damageStage = stage
    if (!stage) {
      part.geometry = original.geometry
      return
    }
    const geometry = (part.geometry = original.geometry.clone())
    const points = geometry.getAttribute('position')
    const front = this.car.size[1] * 0.5
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i)
      const hood = T.MathUtils.smoothstep(z, front - 1.07, front)
      const dent = hood * (0.6 + 0.4 * Math.cos(6 * x)) * stage
      points.setXYZ(i, x * 0.999, y - dent * 0.051, z - dent * 0.106)
    }
    geometry.computeVertexNormals()
  }
  update(t: number) {
    const c = this.car
    this.root.visible = !c.hidden
    this.root.position.copy(c.pos)
    this.root.rotation.y = c.yaw
    this.body.rotation.set(c.pitch, 0, c.roll)
    this.body.position.y = c.bounce
    this.wheel.rotation.z = c.steer * 1.29
    this.wheels.forEach((v, i) => v.rotation.set(c.spin, i < 2 ? c.steer * 0.51 : 0, 0, 'YXZ'))
    this.doors.forEach((v, i) => (v.rotation.y = (i % 2 ? 1 : -1) * c.passengers[i].door * 1.15))
    this.lamps.forEach(
      (v, i) =>
        (v.visible =
          c.hp > 0 &&
          (c.hp > 100 || i % 2 === 0) &&
          (i < 2
            ? c.engine && (!c.flash || Math.sin(t * 28) > 0)
            : i < 4
              ? c.braking
              : i < 6
                ? c.reverse
                : Math.sin(t * 10) > 0 && c.indicator === (i === 6 ? -1 : 1))),
    )
    const stage = c.hp <= 50 ? 3 : c.hp <= 100 ? 2 : c.hp <= 150 ? 1 : 0
    if (this.damageStage !== stage) this.deform(stage)
    this.damage.forEach((g, i) => (g.visible = i < stage))
    if (stage >= 2) {
      if (this.detachedAt === -1) {
        this.detachedAt = t
        this.root.parent!.attach(this.trim)
      }
      const elapsed = Math.min(0.76, t - this.detachedAt)
      this.trim.position.y = 0.052 + (0.41 + elapsed * 3.7) * (1 - elapsed / 0.76)
      this.trim.rotation.z = (elapsed * Math.PI * 4) / 0.76
      if (elapsed < 0.76) this.trim.rotation.y = c.yaw + elapsed * 3
    }
    this.smoke.forEach((v, i) => {
      v.visible = stage >= 2 && (stage === 3 || i < 3)
      const u = (t * 0.73 + i * 0.281) % 1
      v.position.set(0.4 + Math.sin(i * 8 + t) * u * 0.37, 1 + u * 1.87, 1.52 - u * 0.45)
      v.scale.setScalar((0.07 + 0.34 * u) * (c.hp < 50 ? 1 : 0.55))
      ;(v.material as T.MeshBasicMaterial).opacity = 0.57 * (1 - u)
    })
  }
}
