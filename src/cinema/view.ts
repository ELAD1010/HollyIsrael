import * as T from 'three'
import { Vector3 as V, MathUtils as M } from 'three'
import { save } from '../core/save'
import type { Assets } from '../rendering/assets'
import { carAssets } from '../vehicles/view'
import { Decor } from './decor'
import { Cast, Extras } from './people'
import type { CinemaMission } from './mission'
import type { Snack } from './projectiles'
import { isCup } from './projectiles'
import { seat, entrance, entranceWalk } from './seating'
import { projection } from './timeline'

class CinemaCombatCamera {
  rear = 0
  phase = ''
  update(c: T.PerspectiveCamera, m: CinemaMission, dt: number) {
    const p = m.player,
      t = m.time,
      phase = m.phase
    const shot = (eye: V, aim: V, fov = 48) => {
      c.position.copy(eye)
      c.lookAt(aim)
      c.fov = fov
    }
    const close = (at: V, x: number, y: number, z: number, fov = 40) =>
      shot(at.clone().add(new V(x, y, z)), at, fov)
    this.rear = M.damp(this.rear, +p.rear, phase === 'argue' ? 3 : 7, dt)
    const rear = this.rear * Math.PI
    if (phase === 'outside') {
      if (t < 3.25) shot(new V(13 - t * 2.9, 7.6 - t * 0.82, 24 - t * 2.58), new V(0, 3.9, 0), 48)
      else shot(new V(1.5, 2.38, 14 - (t - 3.25) * 4), new V(0, 5.7 - (t - 3.25) * 1.65, -1), 59)
    } else if (phase === 'lobby') {
      if (t < 1.75) shot(new V(4 - t * 2, 2.28, 8.6 - t * 2), new V(0, 1.94, 0), 52)
      else shot(new V(1.67 - t * 0.18, 1.51, -1.6 + t * 0.102), new V(0, 1.32, 1.23), 40)
    } else if (phase === 'settle' && t < 2.4)
      shot(
        new V(-7.42 - t * 0.27, 6.97, 19.74 + t * 0.19),
        new V(entrance.x, 6.81, entrance.z).lerp(
          entranceWalk(t).add(new V(0, 1.1, 0)),
          M.smoothstep(t, 0.92, 2.18),
        ),
        47,
      )
    else if (phase === 'settle' && t < 6.9)
      close(p.pos.clone().add(new V(0, 1.21, 0)), 2.14 - t * 0.19, 0.82, -2.55, 42)
    else if ((phase === 'argue' && t > 1.52) || phase === 'intro') {
      const hero = phase === 'argue' && (t < 2.98 || (t > 7.3 && t < 10.55))
      const f = t < 7.3 && phase === 'argue' ? m.foes[2] : m.boss
      if (phase === 'argue' && t > 6.44 && t < 7.32)
        close(m.foes[4].center.add(new V(0, 0.08, 0)), -1.31, 0.43, -2.15, 38)
      else if (hero) close(p.center.add(new V(0, 0.03, 0)), 0.67, 0.72, 1.54, 42)
      else
        close(
          f.center.add(new V(0, f === m.boss ? 0.15 : 0)),
          0.96,
          0.39,
          -3.64 + (phase === 'intro' ? t * 0.3 : 0),
          44,
        )
    } else if (phase === 'finish')
      close(m.boss.center.add(new V(0, 0.14, 0)), 0.78, 0.2, -3.95 + Math.min(1, t) * 0.49, 42)
    else if (phase === 'usher') {
      if (t < 3.6)
        shot(
          new V(-7.24, 7.33, 19.9),
          new V(-7.9, 6.24, 23.65).lerp(m.usher.clone().add(new V(0, 1.1, 0)), M.smoothstep(t, 1, 3.4)),
          57,
        )
      else if (t > 6.7 && t < 9.86) close(m.boss.center, 1.26, 0.25, -2.8)
      else close(m.usher.clone().add(new V(0, 1.28, 0)), 2.5, 0.52, -1.94)
    } else if (phase === 'exit') {
      shot(new V(6.25 - t * 0.26, 9.15, 9.65 + t * 0.55), new V(-2, 5.56, 19.75), 59)
    } else if (phase === 'ending' && (t < 2.39 || t > 5.16)) {
      close(p.center, 1.06 - t * 0.12, 0.36, -2.45 + t * 0.07, 41)
    } else {
      const isScreen = phase === 'ending'
      const theta = rear + p.yaw
      const aim = new V(Math.sin(theta), 0, -Math.cos(theta))
      const lens = p.pos
        .clone()
        .add(new V(p.rear ? 0.58 : 1.07, p.rear ? 1.84 : 2.1, 0))
        .addScaledVector(aim, -(p.aiming ? 1.77 : 2.72))
      if (p.firstPerson) {
        lens.copy(p.center).addScaledVector(aim, p.rear ? 0.61 : 0.25)
        // Keep the sight line above the chair behind the player's head.
        lens.y = Math.max(lens.y + 0.15, p.pos.y + (p.rear ? 1.37 : 0.94))
      }
      const at = p.pos
        .clone()
        .add(new V(0, 1.25, 0))
        .addScaledVector(aim, 8)
      at.y += 8 * Math.tan(p.pitch + 0.242)
      // Center the entire curved screen even from the aisle seats. Fade the
      // adjustment out with mouse movement instead of jumping at a threshold.
      const watching = !p.rear && !m.battle && !isScreen
      let screenFov = p.firstPerson ? 56 : 51
      if (watching) {
        const weight =
          (1 - M.smoothstep(Math.abs(p.yaw), 0, 0.85)) * (1 - M.smoothstep(Math.abs(p.pitch), 0, 0.48))
        // From the end seats, the angular midpoint is not the center of the mesh.
        const depth = lens.z - projection.edgeZ
        const left = Math.atan2(-projection.width / 2 - lens.x, depth)
        const right = Math.atan2(projection.width / 2 - lens.x, depth)
        const focusDistance = lens.z - at.z
        const x = lens.x + Math.tan((left + right) / 2) * focusDistance
        const y = lens.y + ((projection.y - 0.46 - lens.y) * focusDistance) / (lens.z - projection.z)
        at.x += weight * (x - p.pos.x)
        at.y += weight * (y - (p.pos.y + 1.25 + 8 * Math.tan(0.242)))
        const fit = 2 * Math.atan((1.17 * c.zoom * Math.tan((right - left) / 2)) / c.aspect)
        screenFov = Math.max(screenFov, M.radToDeg(fit))
      }
      if (isScreen) {
        lens.set(-0.6, 4.75, 10.95)
        at.set(0, 5.74, -7.5)
      }
      lens.y += Math.max(0, m.shake) * Math.sin(m.clock * 96) * 0.48
      const fov = isScreen ? 39 : (p.aiming ? 39 : p.rear ? 61 : screenFov) + p.zoom
      const snap =
        !this.phase ||
        (this.phase !== phase && phase !== 'argue' && !(this.phase === 'settle' && phase === 'watch'))
      const ease = snap ? 1 : 1 - Math.exp(-dt * 19)
      c.position.lerp(lens, ease)
      c.fov = M.lerp(c.fov, fov, ease)
      c.lookAt(at)
    }
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.phase = phase
  }
}
export class TheaterView {
  scene = new T.Scene()
  decor = new Decor()
  cast: Cast
  extras = new Extras()
  eye = new CinemaCombatCamera()
  sky = new T.HemisphereLight(0xffe1ce, 0xad719e, 1.05)
  screenLight = new T.DirectionalLight(0xa3deff, 1.93)
  rim = new T.DirectionalLight(0xff9872, 1.46)
  glare = new T.PointLight(0xeaffff, 0, 9)
  entry = new T.PointLight(0xffcd93, 0, 12)
  snacks = new Map<object, T.Group>()
  spare = new Map<Snack, T.Group[]>()
  dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial(), 320)
  trail = new T.InstancedMesh(new T.SphereGeometry(0.044, 6, 5), new T.MeshBasicMaterial(), 28)
  mark = new T.Mesh(
    new T.TorusGeometry(0.235, 0.02, 7, 22),
    new T.MeshBasicMaterial({ color: 0x5affac, depthTest: false, transparent: true }),
  )
  constructor(
    public assets: Assets,
    m: CinemaMission,
  ) {
    this.cast = new Cast(this.decor, assets, m)
    const d = this.decor
    this.scene.add(
      this.sky,
      this.rim,
      this.screenLight,
      this.glare,
      this.entry,
      d.exterior,
      d.lobby,
      d.hall,
      this.cast,
      this.extras,
      this.trail,
      this.dust,
      this.mark,
    )
    this.dust.frustumCulled = this.trail.frustumCulled = false
    this.scene.background = new T.Color(0x080d24)
    this.screenLight.position.set(2, 6, -11)
    this.rim.position.set(2, 5, 7)
    this.entry.position.set(entrance.x, 7.67, 24.68)
    const light = this.screenLight
    Object.assign(light.shadow.camera, { left: -14, right: 14, top: 15, bottom: -14, far: 55 })
    light.shadow.mapSize.set(1024, 1024)
    light.shadow.normalBias = 0.029
    this.mark.renderOrder = 9
  }
  update(m: CinemaMission, c: T.PerspectiveCamera, dt: number) {
    const d = this.decor,
      t = m.clock,
      q = save.settings,
      phase = m.phase
    d.exterior.visible = phase === 'outside'
    d.lobby.visible = phase === 'lobby'
    d.hall.visible = !m.outside
    if (!m.outside) d.fold(m, dt)
    d.cars[0].position.set(t * 4 - 11, 0, 12.8)
    const leaving = m.audience.people.find((a) => a.mode === 'usher' && !a.left)
    const audienceDoor = leaving
      ? 1 - M.smoothstep(Math.hypot(leaving.pos.x - entrance.x, leaving.pos.z - entrance.z), 1.25, 2.13)
      : 0
    const opening =
      phase === 'settle'
        ? M.smoothstep(m.time, 0.06, 0.94) * (1 - M.smoothstep(m.time, 2.18, 3.35))
        : phase === 'usher'
          ? M.smoothstep(m.time, 0, 0.44)
          : phase === 'exit'
            ? 1
            : audienceDoor
    d.doors.forEach((hinge, i) => (hinge.rotation.y = (i ? 1 : -1) * opening * 1.51))
    this.entry.intensity = opening * 11 + (m.alertTime > 0 ? 2 : 0)
    const movie = m.movie,
      bright = movie.beat === 'flash' && !q.reducedFlash
    if (
      !m.outside &&
      d.screen.paint(movie, dt > 0 && phase !== 'settle', q.filmQuality, !!q.reducedFlash, phase === 'settle')
    )
      d.map.needsUpdate = true
    const strength = m.outside ? 2.45 : !q.light ? 1.9 : movie.beat === 'dark' ? 1.03 : bright ? 4 : 2.26
    this.screenLight.intensity = M.damp(this.screenLight.intensity, strength, 9, dt)
    this.screenLight.color.lerp(
      new T.Color(m.outside || !q.light ? 0xffedca : movie.color),
      1 - Math.exp(-dt * 5),
    )
    this.screenLight.castShadow = q.quality > 1
    this.sky.intensity = m.outside ? 1.75 : 1.14
    d.beam.color.copy(this.screenLight.color)
    d.beam.opacity = q.post ? (bright ? 0.09 : 0.046) : 0
    d.dust.position.y = Math.sin(t * 0.58) * 0.14
    d.dust.visible = !!q.post
    this.eye.update(c, m, dt)
    this.cast.update(m, dt)
    this.extras.update(m, c)
    this.glare.position.copy(m.flashOrigin)
    this.glare.intensity = this.cast.phone.visible
      ? 0.32 + (m.flashTimer > 0 ? 0.25 : 0) + (q.reducedFlash ? 0 : 32 * (m.bulbTime / 0.27) ** 2)
      : 0
    const active = new Set<object>()
    const show = (k: object, kind: Snack, pos: V, spin = 0) => {
      active.add(k)
      let obj = this.snacks.get(k)
      if (!obj) {
        obj = this.spare.get(kind)?.pop() || d.snack(kind)
        this.scene.add(obj)
        obj.name = kind
        this.snacks.set(k, obj)
      }
      obj.position.copy(pos)
      obj.rotation.set(spin, spin * 0.2, spin * 0.58)
      obj.scale.setScalar(kind === 'xl' ? 1.61 : kind === 'large' ? 1.25 : kind === 'small' ? 0.78 : 1)
    }
    for (const f of m.shots.flights) show(f, f.kind, f.pos, f.age * (isCup(f.kind) ? 5 : 8))
    for (const a of m.drops) show(a, a.kind, a.pos, a.holder ? 0 : 1.18)
    if (
      ['watch', 'noise', 'argue', 'settle'].includes(phase) &&
      m.player.action !== 'drink' &&
      (phase !== 'settle' || m.time >= 4.55)
    )
      show(m.player, 'large', seat(4, -1).add(new V(-0.52, 0.97, -0.36)))
    for (const [k, o] of this.snacks)
      if (!active.has(k)) {
        o.removeFromParent()
        this.snacks.delete(k)
        const a = o.name as Snack
        if (!this.spare.has(a)) this.spare.set(a, [])
        this.spare.get(a)!.push(o)
      }
    if (phase === 'lobby' && m.time < 4.6) show(this.cast.receipt, 'large', new V(-0.34, 1.36, 0.43))
    const gold = m.held?.perfect && !m.player.firstPerson
    this.mark.visible = (!!gold || (!!m.nearby && !m.held)) && m.battle
    if (this.mark.visible) {
      this.mark.material.color.setHex(gold ? 0xffcf43 : 0x5affac)
      this.mark.scale.setScalar(gold ? 1 + 0.08 * Math.cos(t * 7) : 1)
      if (gold) this.cast.actors[0].bones.handR.getWorldPosition(this.mark.position).y += 0.08
      else this.mark.position.copy(m.nearby!.pos)
      this.mark.quaternion.copy(c.quaternion)
    }
    const matrix = new T.Matrix4(),
      color = new T.Color()
    this.trail.visible = m.battle && m.player.aiming && !!m.held
    if (this.trail.visible) {
      const a = m.aim
      this.trail.material.color.set(a.color)
      a.points.forEach((v, i) => this.trail.setMatrixAt(i, matrix.makeTranslation(v)))
      this.trail.instanceMatrix.needsUpdate = true
    }
    this.dust.count = 0
    for (const b of m.debris.parts)
      if (b.t > 0) {
        const i = this.dust.count++,
          r = b.size
        this.dust.setMatrixAt(
          i,
          matrix
            .makeScale(
              b.style === 4 ? 0.18 : b.style === 3 ? 0.12 : r,
              b.style >= 3 ? 0.012 : r,
              b.style === 4 ? 0.145 : b.style === 3 ? 0.12 : r,
            )
            .setPosition(b.p),
        )
        this.dust.setColorAt(i, color.setHex([0xffe18c, 0x9c4724, 0xceebff, 0xffefcb, 0x491f18][b.style]))
      }
    this.dust.instanceMatrix.needsUpdate = true
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true
  }
  dispose() {
    this.decor.screen.dispose()
    const shared = new Set<T.BufferGeometry>(this.assets.models.values())
    const mats = new Set<T.Material>()
    carAssets.forEach((g) =>
      g.traverse((o) => {
        if (o instanceof T.Mesh) {
          shared.add(o.geometry)
          mats.add(o.material)
        }
      }),
    )
    for (const v of this.cast.actors) {
      v.anim.dispose()
      v.rig.skeleton.dispose()
      mats.add(v.rig.material as T.Material)
    }
    for (const list of this.spare.values()) if (list.length) this.scene.add(...list)
    this.screenLight.shadow.dispose()
    const seen = new Set<T.BufferGeometry>()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        if (!shared.has(o.geometry) && !seen.has(o.geometry)) {
          o.geometry.dispose()
          seen.add(o.geometry)
        }
        if (o instanceof T.InstancedMesh) o.dispose()
        if (!mats.has(o.material)) {
          o.material.map?.dispose()
          o.material.dispose()
          mats.add(o.material)
        }
      }
    })
  }
}
