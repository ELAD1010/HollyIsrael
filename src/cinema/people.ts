import * as T from 'three'
import { Vector3 as V, MathUtils as M } from 'three'
import type { CinemaMission } from './mission'
import type { Assets } from '../rendering/assets'
import { Decor } from './decor'
import type { Snack } from './projectiles'
import { entranceWalk, seat } from './seating'
import { save } from '../core/save'
const pi = Math.PI

// One draw per primitive, including people in the lobby. Distant patrons use fewer joints.
export class Extras extends T.Group {
  round = new T.InstancedMesh(new T.SphereGeometry(1, 9, 7), new T.MeshStandardMaterial(), 2200)
  box = new T.InstancedMesh(new T.BoxGeometry(), this.round.material, 900)
  lit = new T.InstancedMesh(this.box.geometry, new T.MeshBasicMaterial(), 150)
  model = new T.Object3D()
  color = new T.Color()
  constructor() {
    super()
    for (const part of [this.round, this.box, this.lit]) {
      part.frustumCulled = false
      this.add(part)
    }
  }
  piece(
    o: T.InstancedMesh,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    const a = this.model
    a.position.set(x, y, z)
    a.rotation.set(angle, 0, 0)
    a.scale.set(w, h, d)
    a.updateMatrix()
    o.setMatrixAt(o.count, a.matrix)
    o.setColorAt(o.count++, this.color.setHex(color))
  }
  update(m: CinemaMission, camera: T.Camera) {
    for (const o of [this.round, this.box, this.lit]) o.count = 0
    const t = m.clock
    const draw = (
      i: number,
      x: number,
      y: number,
      z: number,
      mode: string,
      standing = false,
      uniform = false,
    ) => {
      const far = Math.hypot(x - camera.position.x, z - camera.position.z) > 12
      const skin = [0xce7952, 0xf4ac75, 0xffcca2, 0xaf5c38, 0x8e5137][i % 5],
        hair = [0x2b1520, 0xaf5d22, 0x12111b, 0x3a2727, 0xc3aaa0, 0xffbc51][i % 6]
      const shirt = uniform
        ? 0x155390
        : [0x215192, 0x6f2358, 0xd87525, 0x249b95, 0xeace9e, 0x211952, 0x3c4c68, 0x992031, 0x2566be][i % 9]
      const u = t * 3.5 + i * 2.71,
        sw = Math.sin(u)
      const duck = mode === 'duck',
        turn = mode === 'turn' || mode === 'whisper',
        phone = mode === 'phone',
        eat = mode === 'eat' || mode === 'drink',
        clap = mode === 'clap'
      const lift = standing ? 0.4 : 0
      const h =
        y + lift + 0.91 + (i % 5) * 0.021 - (duck ? 0.32 : 0) + sw * (mode === 'laugh' ? 0.052 : 0.013)
      const xx = x + (mode === 'whisper' ? 0.16 : mode === 'adjust' ? 0.09 * sw : 0),
        zz = z - (duck ? 0.4 : 0)
      this.piece(this.round, shirt, xx, h - 0.09, zz, 0.314, 0.37, 0.2, duck ? 0.75 : 0)
      this.piece(this.round, skin, xx, h + 0.336, zz, 0.205, 0.244, 0.21)
      this.piece(this.round, hair, xx, h + 0.49, zz + 0.012, 0.221, 0.14, 0.22)
      const look = turn || uniform ? 1 : -1
      if (i % 3 === 1) this.piece(this.round, hair, xx, h + 0.3, zz - look * 0.107, 0.236, 0.31, 0.17)
      for (const s of [-1, 1]) {
        if (!far || standing) {
          this.piece(this.round, 0x291420, xx + s * 0.077, h + 0.35, zz + look * 0.196, 0.021, 0.03, 0.014)
          this.piece(
            this.round,
            shirt,
            xx + s * 0.279,
            h - 0.073,
            zz + (uniform ? 0.04 : -0.04),
            0.096,
            0.193,
            0.107,
            0.35,
          )
          this.piece(
            this.round,
            skin,
            xx + s * (clap ? 0.102 + 0.046 * Math.sin(t * 17) : eat || phone ? 0.132 : 0.21),
            h + (clap ? 0.1 : phone ? 0.084 : eat ? 0.16 + 0.085 * sw : mode === 'shush' ? 0.21 : -0.19),
            zz + (uniform ? 0.24 : -0.31),
            0.071,
            0.094,
            0.078,
          )
          if (standing)
            this.piece(
              this.box,
              0x1c2347,
              x + s * 0.132,
              y + 0.42,
              z + s * 0.085 * sw,
              0.175,
              0.83,
              0.19,
              uniform ? 0 : s * 0.33 * sw,
            )
          else this.piece(this.round, 0x172137, x + s * 0.14, y + 0.6, z - 0.26, 0.11, 0.11, 0.27)
        }
      }
      if (standing || turn || !far)
        this.piece(
          this.round,
          0x86293a,
          xx,
          h + 0.234,
          zz + look * 0.178,
          0.05,
          mode === 'laugh' ? 0.05 : 0.014,
          0.025,
        )
      if (phone) this.piece(this.lit, 0xa8ffff, x, h + 0.1, z - 0.34, 0.156, 0.224, 0.032)
      if (eat || (standing && !uniform))
        this.piece(
          this.box,
          eat ? 0xea3431 : 0xffc348,
          x + 0.15,
          h + (standing ? -0.17 : 0.15 + 0.08 * sw),
          zz - 0.36,
          0.134,
          0.21,
          0.144,
        )
      if (uniform) this.piece(this.lit, 0xffb62f, x - 0.11, h + 0.02, z + 0.19, 0.14, 0.062, 0.02)
    }
    if (m.outside) {
      const lobby = m.phase === 'lobby'
      for (let i = 0; i < 18; i++) {
        const x = (i % 2 ? 1 : -1) * (lobby ? 2.15 + i * 0.42 : 2.6 + i * 0.58)
        draw(i, x, 0, lobby ? 1.67 + (i % 4) * 0.81 : 2.4 + (i % 4) * 1.45 - m.time * 0.32, 'walk', true)
      }
      if (lobby) for (let i = 0; i < 4; i++) draw(i + 7, (i - 2) * 1.38, 0, -0.74, 'walk', true, true)
    } else
      m.audience.people.forEach((a, i) => {
        const radius =
          (m.phase === 'settle' && m.time < 2.4) || (m.phase === 'usher' && m.time < 3.6) ? 3.85 : 1.2
        if (!a.left && a.pos.distanceToSquared(camera.position) > radius)
          draw(i, a.pos.x, a.pos.y, a.pos.z, a.mode, !!a.way.length)
      })
    for (const o of [this.round, this.box, this.lit]) {
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
    }
  }
}
type Rig = ReturnType<Assets['fighter']>
export class Cast extends T.Group {
  actors: Rig[] = []
  handProps = new Map<number, Map<Snack, T.Group>>()
  phone = new T.Group()
  led: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>
  cone: T.Mesh
  bucket: T.Group
  receipt: T.Mesh
  badge: T.Mesh
  constructor(
    public decor: Decor,
    assets: Assets,
    m: CinemaMission,
  ) {
    super()
    const d = decor
    for (const [i, look] of [0, ...m.foes.map((f) => f.look), 11].entries()) {
      const v = assets.fighter(look)
      this.actors.push(v)
      this.add(v.rig)
      v.rig.scale.setScalar(i === 8 ? 1.05 : i === 0 ? 0.923 : 0.865 + (i % 4) * 0.034)
      if (i === 8 || i === 4) v.rig.scale.x *= 1.21
      if (i === 1 || i === 6) {
        d.ball(v.bones.head, i === 1 ? 0xce2244 : 0x163bb6, 0, 0.331, 0, 0.284, 0.143, 0.28)
        d.box(v.bones.head, i === 1 ? 0xce2244 : 0x163bb6, 0, 0.314, 0.247, 0.42, 0.04, 0.257)
      }
      if (i === 9) {
        d.box(v.bones.chest, 0x112657, 0, 0.19, 0, 0.52, 0.445, 0.32)
        d.sign(v.bones.chest, 'סדרן', -0.12, 0.245, 0.21, 0.183, 0.075, '#ffc648', '#070b1e')
        d.ball(v.bones.head, 0x122045, 0, 0.33, 0, 0.29, 0.14, 0.26)
        d.box(v.bones.head, 0x112555, 0, 0.29, 0.21, 0.55, 0.06, 0.2)
        d.post(v.bones.handR, 0x292938, 0, -0.053, 0, 0.064, 0.34)
        d.post(v.bones.handR, 0xfff9c8, 0, -0.23, 0, 0.065, 0.019)
      }
    }
    // Wrist anchor at the grip. The rear cameras point out, the display faces the owner.
    this.actors[5].bones.handR.add(this.phone)
    const shell = new T.Group()
    this.phone.add(shell)
    shell.position.set(-0.046, 0.106, 0.079)
    d.mesh(shell, d.rounded, 0xd3d9ec, 0, 0, 0).scale.set(0.208, 0.383, 0.052)
    d.box(shell, 0x20355d, 0, 0, 0.028, 0.195, 0.37, 0.014)
    d.box(shell, 0x0a1424, 0, 0, -0.03, 0.198, 0.368, 0.01)
    d.box(shell, d.mint, 0, 0, -0.038, 0.173, 0.318, 0.006)
    d.box(shell, 0x0d172c, 0.029, 0.104, 0.046, 0.132, 0.139, 0.02)
    for (const [x, y] of [
      [0.057, 0.136],
      [0.057, 0.076],
      [-0.003, 0.136],
    ]) {
      d.ball(shell, 0xb1cde6, x, y, 0.058, 0.028, 0.028, 0.009)
      d.ball(shell, 0x040a23, x, y, 0.065, 0.021, 0.021, 0.008)
      d.ball(shell, d.mint, x + 0.007, y + 0.006, 0.073, 0.004)
    }
    // Wrap the fingertips around the case so the grip stays visible from the audience.
    const skin = 0xe49e64
    d.ball(shell, skin, 0.09, -0.092, -0.009, 0.044, 0.082, 0.05)
    for (let j = 0; j < 3; j++) {
      d.ball(shell, skin, 0.08 + j * 0.006, -0.043 - j * 0.042, 0.04, 0.048 - j * 0.004, 0.022, 0.023)
    }
    d.ball(shell, skin, -0.098, -0.109, -0.008, 0.027, 0.06, 0.035)
    this.led = new T.Mesh(new T.SphereGeometry(0.019, 12, 8), new T.MeshBasicMaterial({ color: 0xffebad }))
    this.led.position.set(-0.004, 0.077, 0.065)
    shell.add(this.led)
    d.box(shell, 0x8fa8c7, 0, -0.133, 0.038, 0.064, 0.009, 0.005)
    this.cone = d.mesh(
      this.actors[9].bones.handR,
      new T.ConeGeometry(0.64, 5, 20, 1, true),
      new T.MeshBasicMaterial({
        color: 0xffe49f,
        transparent: true,
        opacity: 0.108,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      0,
      -2.69,
      0,
    )
    // Keep the home-screen and street rigs untouched. Shape only the hero's
    // brows and grin in bind space for the ticket receipt and the final gag.
    const hero = this.actors[0].rig
    const face = (hero.geometry = hero.geometry.clone())
    const { position, color } = face.attributes
    const target = position.clone()
    const brow = new T.Color(0x98562b),
      c = new T.Color()
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i)),
        y = position.getY(i),
        z = position.getZ(i)
      if (z < 0.12 || y < 1.61 || y > 1.85) continue
      c.fromBufferAttribute(color as T.BufferAttribute, i)
      if (y < 1.662 && x < 0.1 && c.r < 0.4 && c.g < 0.1)
        target.setXYZ(i, position.getX(i), y + 0.017 - x * 0.38, z + 0.006)
      else if (y > 1.74 && Math.abs(c.r - brow.r) < 0.001 && Math.abs(c.g - brow.g) < 0.001)
        target.setY(i, y + 0.065 - 0.49 * x)
    }
    face.morphAttributes.position = [target]
    hero.updateMorphTargets()
    this.receipt = d.sign(this.actors[0].bones.handR, '₪70', 0, 0.11, 0.15, 0.27, 0.35, '#fff7da', '#10112f')
    ;(this.receipt.material as T.Material).side = T.DoubleSide
    this.receipt.rotation.x = 1.13
    this.bucket = d.snack('bucket')
    this.actors[8].bones.head.add(this.bucket)
    this.bucket.position.set(0, 0.48, 0)
    this.bucket.rotation.x = pi
    this.bucket.scale.setScalar(1.45)
    this.badge = d.sign(this.actors[8].bones.chest, 'XL', 0, 0.265, 0.221, 0.24, 0.124, '#17161c', '#ffdf3b')
  }
  prop(index: number, side: number, kind?: Snack, scale = 1) {
    if (!kind) return
    const key = index * 2 + side
    if (!this.handProps.has(key)) this.handProps.set(key, new Map())
    const list = this.handProps.get(key)!
    if (!list.has(kind)) {
      const obj = this.decor.snack(kind)
      list.set(kind, obj)
      this.add(obj)
    }
    const obj = list.get(kind)!
    obj.visible = true
    this.actors[index].bones[side ? 'handL' : 'handR'].getWorldPosition(obj.position)
    obj.scale.setScalar(
      scale * (kind === 'xl' ? 1.52 : kind === 'large' ? 1.24 : kind === 'small' ? 0.78 : 1),
    )
    obj.position.y += 0.076
    if (index === 0 && kind === 'bucket') {
      obj.position.y -= 0.17
      obj.position.x += 0.16
    }
    return obj
  }
  update(m: CinemaMission, dt: number) {
    const t = m.clock,
      p = m.player,
      phase = m.phase,
      bossIntro = phase === 'intro'
    const before = ['outside', 'lobby', 'settle', 'watch', 'noise'].includes(phase)
    const bktime = m.time
    this.phone.visible = ['UsePhone', 'TalkLoudly'].includes(m.foes[4].state)
    this.receipt.visible = phase === 'lobby' && bktime < 4.6
    this.actors[0].rig.morphTargetInfluences![0] =
      phase === 'ending'
        ? M.smoothstep(bktime, 4.7, 5.36)
        : phase === 'lobby'
          ? M.smoothstep(bktime, 1.5, 2.2)
          : 0
    this.bucket.visible = m.bucket
    const land = phase === 'finish' ? M.smoothstep(bktime, 0.06, 0.79) : 1
    this.bucket.position.set(0.12 * (1 - land), 0.53 + 1.27 * (1 - land), 0.01)
    this.bucket.rotation.z = (1 - land) * 1.7 + 0.16
    for (const list of this.handProps.values()) for (const obj of list.values()) obj.visible = false
    for (const [i, { rig, bones: b }] of this.actors.entries()) {
      const hero = i === 0,
        usher = i === 9,
        foe = m.foes[i - 1]
      const lobby = hero && phase === 'lobby'
      const door = hero && phase === 'settle' && bktime < 2.4
      const walking =
        door || usher || (!!foe?.way.length && (phase !== 'exit' || bktime >= 0.28 + foe.id * 0.51))
      const taking = hero && phase === 'settle' ? 1 - M.smoothstep(bktime, 2.6, 4.13) : 0
      const state = foe?.state,
        walkingPos = usher ? m.usher : foe?.pos
      const main = hero ? p.pos : walkingPos
      const newlyVisible = !rig.visible
      rig.visible = hero
        ? phase !== 'outside' && !(p.firstPerson && !m.cinematic)
        : !m.outside && (usher ? ['usher', 'exit'].includes(phase) : true) && main.z < 25.95
      if (!rig.visible) continue
      const sway = Math.sin(t * 4 + i)
      const down = foe && !foe.hp && !walking
      const standing =
        walking || lobby
          ? 1
          : hero
            ? taking
            : foe === m.boss &&
                (bossIntro || (phase === 'argue' && bktime > 10.52) || (m.ai.phase === 3 && phase === 'boss'))
              ? M.smoothstep(bktime, phase === 'argue' ? 10.52 : 0, phase === 'argue' ? 11.68 : 1.1)
              : 0
      const turn =
        hero && !m.outside
          ? phase === 'argue'
            ? M.smoothstep(bktime, 0, 1.35)
            : phase === 'ending'
              ? 1 - M.smoothstep(bktime, 0, 0.84)
              : +p.rear
          : 0
      const walkTarget = walking ? (usher ? m.usherPath : foe?.way)?.[0] : undefined
      let angle = hero ? pi - turn * 1.39 : pi
      if (lobby) angle = 2.74
      if (door) angle = pi - 1.13 * M.smoothstep(bktime, 1.59, 2.39)
      if (walkTarget) angle = Math.atan2(walkTarget.x - main.x, walkTarget.z - main.z)
      else if (!hero && !usher && !before) angle = pi + M.clamp((main.x - p.pos.x) / 9, -0.76, 0.76)
      if (i === 5 && state === 'UsePhone') angle = pi + Math.atan2(main.x - p.pos.x, main.z - p.pos.z)
      if (usher && !walkTarget) angle = 1.86
      const u = newlyVisible || dt === 0 ? 1 : 1 - Math.exp(-dt * 13)
      rig.rotation.y += Math.atan2(Math.sin(angle - rig.rotation.y), Math.cos(angle - rig.rotation.y)) * u
      const duck = hero ? p.duck : down ? (foe === m.boss ? 0.09 : 0.68) : state === 'DuckBehindSeat' ? 1 : 0
      const reach =
        hero && p.action === 'throw'
          ? Math.sin(Math.PI * M.clamp(p.actionTime / 0.49, 0, 1))
          : state?.startsWith('Throw')
            ? Math.sin(pi * M.clamp(foe.timer / 0.35, 0, 1))
            : 0
      const prep = hero ? m.battle && (p.charge >= 0 || p.aiming) : state === 'PrepareProjectile'
      const catchIt = hero && p.action === 'catch'
      const protect = hero && p.protect
      const snack =
        hero &&
        ((['eat', 'drink'].includes(p.action) && (phase !== 'ending' || bktime < 2.4)) ||
          (phase === 'settle' && bktime > 4.1))
      const surprise = hero && phase === 'watch' ? Math.sin(pi * M.clamp((bktime - 0.64) / 2.35, 0, 1)) : 0
      const recoil = hero ? Math.max(0, p.reaction * 1.5) : state === 'ReactToHit' ? 0.36 : 0
      rig.position.copy(main)
      if (door) rig.position.copy(entranceWalk(bktime))
      if (lobby) rig.position.set(0, 0, 1.29)
      rig.position.y +=
        (1 - standing) * (0.565 - 0.91 * rig.scale.y) + (hero ? p.up * 0.25 + (p.switching ? 0.18 : 0) : 0)
      rig.position.z += standing && !lobby && !walking ? -0.26 : 0
      rig.position.x += hero ? p.lean * 0.145 : 0
      const rot = (key: string, x = 0, y = 0, z = 0) => {
        const a = b[key].rotation
        a.x = M.lerp(a.x, x, u)
        a.y = M.lerp(a.y, y, u)
        a.z = M.lerp(a.z, z, u)
      }
      const pace = door
        ? M.smoothstep(bktime, 0.44, 0.77) * (1 - M.smoothstep(bktime, 2.08, 2.4))
        : +!!walkTarget
      const stride = pace * Math.sin(t * 12) * 0.53
      for (const s of [-1, 1]) {
        const k = s === 1 ? 'R' : 'L'
        rot('thigh' + k, (1 - standing) * -1.54 + s * stride, 0, s * 0.055)
        rot('shin' + k, (1 - standing) * 1.53 + Math.max(0, -s * stride * 0.85))
        let arm = standing ? -0.13 - s * stride : -0.38,
          fore = standing ? -0.24 : -1.06
        if (hero && turn > 0.1) {
          arm = -0.52
          fore = -1.21
        }
        if (hero && m.held && s === 1) arm = -0.92
        if (foe?.snack || (foe === m.boss && phase === 'boss')) arm = -0.79
        if (
          lobby ||
          (snack && s === (p.action === 'drink' ? 1 : -1)) ||
          state === 'UsePhone' ||
          state === 'TalkLoudly'
        ) {
          arm = -1.05
          fore = -1.51 + sway * 0.21
        }
        if (i === 5 && this.phone.visible) {
          if (s === 1) {
            arm = state === 'TalkLoudly' ? -0.44 : -1.05
            fore = state === 'TalkLoudly' ? -2.56 : -1.8 + 0.045 * sway
          } else {
            arm = -0.49
            fore = -1.13
          }
        }
        if (door || (hero && phase === 'settle' && bktime < 3.2)) {
          arm = -0.47
          fore = -0.83
        }
        if (lobby && s === 1 && bktime < 4.6) {
          arm = -0.85
          fore = -1.13
        }

        if (usher && s === 1) {
          arm = -1.46
          fore = -0.07
        }
        if (prep && s === 1) {
          arm = -2.3
          fore = -0.68
        }
        if (protect || catchIt) {
          arm = protect ? -1.58 : -1.24
          fore = protect ? -1.21 : -0.54
        }
        if (reach && s === 1) {
          arm -= reach * 1.2
          fore *= 1 - reach
        }
        if (hero && p.action === 'grab') arm = 0.18
        const filming = i === 5 && s === 1 && this.phone.visible
        rot(
          'arm' + k,
          arm,
          filming ? 0 : -s * 0.15,
          filming ? (state === 'TalkLoudly' ? -0.14 : -0.12) : s * (prep ? 0.34 : 0.17),
        )
        rot('fore' + k, fore, filming ? 0 : -s * 0.14)
      }
      rot(
        'chest',
        duck * 1.2 -
          recoil +
          0.23 * surprise +
          (hero && p.action === 'grab' ? 0.52 : 0) +
          reach * 0.31 +
          0.03 * sway,
        hero ? -turn * 1.18 : 0,
        hero ? -p.lean * 0.72 : state === 'Laugh' ? 0.12 * sway : 0,
      )
      rot(
        'head',
        hero && lobby
          ? 0.5
          : hero && phase === 'ending' && bktime > 5
            ? -0.12 + 0.28 * M.smoothstep(bktime, 5.58, 6.7)
            : duck * 0.22 - 0.08 + sway * 0.046,
        hero ? -turn * 0.47 - p.yaw * 0.4 + surprise * 0.37 : state === 'TalkLoudly' ? 0.42 : 0,
      )
      if (i === 5 && this.phone.visible) {
        const rotation = new T.Quaternion().setFromEuler(
          new T.Euler(
            state === 'TalkLoudly' ? 0 : 0.19,
            angle + (state === 'TalkLoudly' ? 1.38 : 0),
            0.04 * sway,
            'YXZ',
          ),
        )
        this.phone.quaternion.copy(b.handR.getWorldQuaternion(new T.Quaternion()).invert()).multiply(rotation)
        this.led.material.color.setHex(m.bulbTime > 0 ? 0xffffff : m.flashTimer > 0 ? 0xff8c31 : 0xffebad)
        this.led.scale.setScalar(m.flashTimer > 0 ? 1.85 : 1)
        this.led.getWorldPosition(m.flashOrigin)
      }
      if (hero) {
        if (lobby || phase === 'settle' || phase === 'watch' || phase === 'noise' || phase === 'ending') {
          this.prop(0, 1, 'bucket', lobby ? 1 : 0.83)
          if ((lobby && bktime >= 4.6) || p.action === 'drink' || (phase === 'settle' && bktime < 4.55)) {
            const cup = this.prop(0, 0, 'large')!
            if (phase === 'settle')
              cup.position.lerp(seat(4, -1).add(new V(-0.52, 0.97, -0.36)), M.smoothstep(bktime, 3.7, 4.55))
            if (lobby) cup.position.lerp(new V(-0.34, 1.36, 0.43), 1 - M.smoothstep(bktime, 4.6, 5.4))
          }
        } else if (m.held) this.prop(0, 0, m.held.kind)
      } else if (!usher) {
        if (foe.snack) this.prop(i, 0, foe.snack, foe === m.boss ? 1.52 : 1)
        if (foe === m.boss && (phase === 'boss' || bossIntro)) {
          this.prop(i, 1, 'xl')
          if (!foe.snack) this.prop(i, 0, 'xl')
        }
      }
    }
  }
}
