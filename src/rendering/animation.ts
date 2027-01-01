import * as T from 'three'
import { jumpSpeed, pickupContact, strides, type Fighter } from '../combat/fighter'
// Bind pose joint locations in model space
export const joints: Record<string, [string, number, number, number]> = {
  hips: ['', 0, 0.91, 0],
  chest: ['hips', 0, 1, 0],
  head: ['chest', 0, 1.56, 0],
}
for (const s of [-1, 1]) {
  const k = s < 0 ? 'L' : 'R'
  for (const [n, parent, x, y] of [
    ['arm', 'chest', 0.322, 1.42],
    ['fore', 'arm' + k, 0.322, 1.096],
    ['hand', 'fore' + k, 0.322, 0.77],
    ['thigh', 'hips', 0.136, 0.88],
    ['shin', 'thigh' + k, 0.136, 0.464],
    ['foot', 'shin' + k, 0.136, 0.119],
  ] as const)
    joints[n + k] = [parent, x * s, y, 0]
}
export const names = Object.keys(joints)
type Pose = Record<string, number[]>
const guard: Pose = {
  chest: [0.11, 0.22],
  armL: [-0.55, 0, -0.2],
  armR: [-0.28, 0, 0.28],
  foreL: [-1.74, 0.3],
  foreR: [-1.97, -0.3],
  thighR: [-0.36],
  shinR: [0.37],
  thighL: [-0.11],
  shinL: [0.38],
  head: [-0.09, -0.17],
}
function pose(id: string, u: number) {
  const a = Math.sin(u * Math.PI * 2),
    b = Math.cos(u * Math.PI * 2),
    pop = Math.sin(u * Math.PI)
  const p: Pose = { ...guard },
    s = id === 'left' ? 'L' : 'R',
    dir = s === 'L' ? -1 : 1
  let dy = -0.045 + 0.015 * a
  const set = (v: Pose) => Object.assign(p, v)
  // Gameplay maps the first active hit frame to 45% of the clip.
  const power = T.MathUtils.smoothstep(u, 0.22, 0.45) * (1 - T.MathUtils.smoothstep(u, 0.52, 0.93)),
    wind = Math.sin(Math.min(1, u / 0.42) * Math.PI)
  switch (id) {
    case 'knife':
    case 'slash':
    case 'lunge': {
      const heavy = id === 'lunge',
        rest = id === 'knife'
      const reach = rest ? 0 : power,
        load = rest ? 0 : wind
      dy = -0.105 - 0.118 * load
      set({
        chest: [0.18 + reach * (heavy ? 0.43 : 0.21), 0.24 + load * 0.53 - reach * 0.94],
        head: [-0.19, -0.23 + reach * 0.58],
        armR: [-0.56 + load * 0.52 - reach * 1.54, 0.33 * reach, 0.43 + load * 0.85 - reach * 0.57],
        foreR: [-1.09 + 0.89 * reach],
        handR: [-0.19 - reach * 0.17],
        armL: [-0.7 + 0.65 * reach, 0, -0.21],
        foreL: [-1.38],
      })
      break
    }
    case 'disarm':
    case 'miss':
    case 'parry':
      set({
        chest: [id === 'miss' ? 0.71 * pop : -0.32 * pop, 0.36 * pop],
        armR: [-1, 0, 1.34 * pop],
        armL: [-1.36, 0, -0.56 * pop],
        foreR: [-0.67],
      })
      break
    case 'phone':
      set({
        chest: [0.055, -0.09],
        head: [-0.04 + 0.09 * a, -0.18, -0.16],
        armL: [-0.56, 0, -0.28],
        foreL: [-2.61, 0.2, 0.23],
        armR: [-0.17 + 0.11 * b, 0, 0.42],
        foreR: [-0.6],
      })
      break
    case 'taunt':
    case 'ticket':
    case 'glasses':
      set({
        chest: [0.034, 0.13 * a],
        head: [id === 'ticket' ? 0.36 : -0.16, 0.12 * a],
        armR: [id === 'ticket' ? -0.96 : -0.63, 0, 0.19],
        foreR: [id === 'ticket' ? -1.33 : -2.25, 0.12, -0.24],
        armL: [-0.69 + 0.59 * b, 0, -0.75],
        foreL: [-0.83],
      })
      break
    case 'drive':
    case 'enter': {
      const sit = id === 'enter' ? u : 1
      dy = -0.02
      set({
        chest: [0.09 + 0.32 * (1 - sit)],
        head: [-0.08],
        thighL: [-1.55 * sit],
        thighR: [-1.55 * sit],
        shinL: [1.19 * sit],
        shinR: [1.19 * sit],
        armL: [-1.14 * sit, 0, 0.18],
        armR: [-1.14 * sit, 0, -0.18],
        foreL: [-0.88 * sit],
        foreR: [-0.88 * sit],
      })
      break
    }
    case 'idle':
    case 'hold':
      set({
        chest: [0.07 + a * 0.018],
        head: [-0.04],
        armL: [0.13, 0, -0.16],
        armR: [0.13, 0, 0.16],
        foreL: [-0.32],
        foreR: [-0.33],
      })
      if (id === 'hold')
        set({ armL: [-2.25, 0, -0.32], armR: [-2.25, 0, 0.32], foreL: [-0.85, 0.31], foreR: [-0.85, -0.31] })
      break
    case 'guard':
      dy = -0.085 + 0.018 * a
      p.chest = [0.16 + 0.03 * b, 0.28 + 0.05 * a, 0.032 * b]
      p.armL = [-0.62 + 0.08 * a, 0, -0.29]
      p.armR = [-0.41 - 0.08 * a, 0, 0.32]
      p.foreR = [-1.94 + 0.14 * b, -0.31]
      break
    case 'jump':
      set({
        thighL: [-0.42 - 0.96 * pop],
        thighR: [0.23 - 0.59 * u],
        shinL: [0.32 + 0.73 * pop],
        shinR: [1.23 - 0.91 * u],
        footL: [0.27 * pop],
        footR: [-0.63 * (1 - u)],
        chest: [0.25 * pop],
        armL: [-1.87 + 1.5 * u, 0, -0.64 * pop],
        armR: [0.69 - u, 0, 0.68 * pop],
        foreL: [-0.77],
        foreR: [-0.63],
      })
      break
    case 'land':
      dy -= 0.19 * pop
      set({ chest: [0.18 + 0.43 * pop], head: [-0.21 * pop], armL: [0.21, 0, -0.54], armR: [0.28, 0, 0.54] })
      break
    case 'pickupKnife':
    case 'pickup': {
      const lift = T.MathUtils.smoothstep(u, pickupContact, 1)
      const bend = T.MathUtils.smoothstep(u, 0, pickupContact) - lift
      dy -= bend * 0.37
      const arm = -0.44 - 1.14 * bend - 1.81 * lift
      const elbow = -1.72 + 1.4 * bend + 0.87 * lift
      set({
        chest: [0.16 + 0.96 * bend - 0.09 * lift],
        head: [-0.12 - 0.32 * bend],
        armL: [arm, 0, -0.32 * lift],
        armR: [arm, 0, 0.32 * lift],
        foreL: [elbow, 0.31 * lift],
        foreR: [elbow, -0.31 * lift],
      })
      if (id === 'pickupKnife') {
        // Rise into the one-handed stance instead of hoisting the knife overhead.
        dy -= 0.06 * lift
        set({
          chest: [0.16 + 0.96 * bend + 0.02 * lift, 0.24 * lift],
          armL: [-0.55 - 0.24 * bend - 0.15 * lift, 0, -0.21],
          foreL: [-1.38],
          armR: [-0.44 - 1.31 * bend - 0.12 * lift, 0, 0.43 * lift],
          foreR: [-1.72 + 1.4 * bend + 0.63 * lift],
          handR: [-0.19 * lift],
        })
      }
      break
    }
    case 'block':
    case 'blind':
    case 'crack': {
      const blind = id === 'blind',
        v = id === 'crack' ? 0.86 : 1
      set({
        chest: [blind ? 0.36 + 0.09 * a : 0.17, blind ? 0.15 * a : 0],
        head: [blind ? 0.2 : -0.05],
        armL: [-0.72, 0, 0.12],
        armR: [-0.72, 0, -0.12],
        foreL: [-2.02 * v, 0.19, 0.68],
        foreR: [-2.02 * v, -0.19, -0.68],
      })
      if (id === 'crack')
        set({
          armL: [-0.82, 0, 0.31],
          armR: [-0.82, 0, -0.31],
          foreL: [-1.4, 0.59, 0.19],
          foreR: [-1.4, -0.59, -0.19],
        })
      break
    }
    case 'left':
    case 'right':
    case 'heavy':
    case 'upper':
    case 'melee': {
      const strong = id === 'heavy' || id === 'melee',
        upper = id === 'upper'
      p.chest = [
        0.14 + power * (upper ? -0.21 : 0.21),
        dir * (wind * 0.59 - power * (strong ? 0.93 : 0.64)),
        dir * wind * 0.17,
      ]
      p.head = [-p.chest[0] * 0.72, -p.chest[1] * 0.78]
      // Counter the shoulder turn so a straight punch reaches along the aim line.
      p['arm' + s] = [
        -0.32 + wind * 0.54 - power * (upper ? 1.21 : 1.59),
        -p.chest[1] * power - dir * 0.23,
        dir * (0.18 + 0.64 * wind - 0.18 * power),
      ]
      p['fore' + s] = [-1.7 + power * (upper ? 0.54 : 1.61), -dir * 0.18]
      dy = -0.08 - (strong || upper ? 0.15 : 0.06) * wind + (upper ? 0.05 : 0) * power
      if (id === 'melee') {
        const angle = -2.47 + power * 1.34 - 0.44 * wind
        set({ armL: [angle, 0, -0.06], armR: [angle, 0, 0.06], foreL: [-0.39, 0.12], foreR: [-0.39, -0.12] })
      }
      break
    }
    case 'kick':
      set({
        chest: [-0.42 * power, -0.31],
        head: [0.35 * power, 0.27],
        thighR: [-1.95 * (power + wind * 0.64)],
        shinR: [1.6 * wind + 0.14],
        armR: [0.7 * power, 0, 0.57],
        foreR: [-0.7],
      })
      break
    case 'spray':
    case 'equip':
      set({
        armR: [-1.3, -0.15, 0.07],
        foreR: [id === 'equip' ? -1.34 * pop : -0.37],
        handR: [1.49],
        chest: [0.13, -0.35],
      })
      break
    case 'wind':
    case 'throw': {
      const f = id === 'wind' ? -0.42 * u : 1.8 * Math.min(1, u * 1.65) - 0.42
      set({
        chest: [f * 0.45, 0],
        armL: [-2.65 + f],
        armR: [-2.65 + f],
        foreL: [-0.77, 0.3],
        foreR: [-0.77, -0.3],
      })
      break
    }
    case 'hit':
    case 'stagger':
      set({
        chest: [-(id === 'hit' ? 0.34 : 0.74) * pop, -0.5 * pop],
        head: [-0.51 * pop],
        armL: [0.15, 0, -pop],
        armR: [0.18, 0, pop],
      })
      break
    case 'bossKO':
    case 'fall':
    case 'ko':
    case 'rise': {
      const t = id === 'rise' ? 1 - u : id === 'ko' ? 1 : u
      const lift = id === 'bossKO' ? Math.sin(t * Math.PI) : 0
      dy = -0.72 * t + 0.82 * lift
      set({
        hips: [-1.53 * t - 0.56 * lift, 0.59 * lift, -0.37 * lift],
        chest: [0.06],
        head: [0.19],
        armL: [-1.07 * lift, 0, -1.08 * t - 1.34 * lift],
        armR: [-1.26 * lift, 0, 0.9 * t + 1.27 * lift],
        foreL: [-0.23],
        foreR: [-0.41],
        thighL: [0.08],
        shinL: [0.13],
        thighR: [-0.18],
        shinR: [0.28],
      })
      break
    }
    case 'victory':
      dy += Math.abs(a) * 0.1
      set({
        armL: [-2.71 + a * 0.3, 0, -0.31],
        armR: [-2.71 - a * 0.3, 0, 0.31],
        foreL: [-0.51],
        foreR: [-0.56],
        chest: [-0.14, 0.3 * a],
        head: [-0.22],
      })
  }
  if (
    [
      'knife',
      'slash',
      'lunge',
      'guard',
      'block',
      'spray',
      'idle',
      'hold',
      'land',
      'pickup',
      'pickupKnife',
      'left',
      'right',
      'heavy',
      'upper',
      'melee',
      'kick',
    ].includes(id)
  ) {
    const spread = id === 'idle' ? 0.035 : 0.105
    const stagger = id === 'idle' ? 0.04 : 0.17
    for (const side of [-1, 1]) {
      if (id === 'kick' && side === 1) continue
      plantLeg(p, side, side * spread, -side * stagger, dy)
    }
  }
  return { p, dy }
}

// Solve a two-link leg from a desired ankle position relative to the hip.
// Counter-rotate the foot so its sole stays flat throughout ground contact.
function plantLeg(p: Pose, side: number, x: number, z: number, dy: number, lift = 0, toe = 0) {
  const key = side < 0 ? 'L' : 'R'
  const thigh = joints.thighL[2] - joints.shinL[2]
  const shin = joints.shinL[2] - joints.footL[2]
  const drop = thigh + shin + dy - lift
  const knee = Math.acos(
    T.MathUtils.clamp(
      (x * x + drop * drop + z * z - thigh * thigh - shin * shin) / (2 * thigh * shin),
      -1,
      1,
    ),
  )
  const length = thigh + shin * Math.cos(knee)
  const roll = Math.asin(T.MathUtils.clamp(x / length, -1, 1))
  const pitch = -Math.atan2(z, drop) - Math.atan2(shin * Math.sin(knee), length * Math.cos(roll))
  p['thigh' + key] = [pitch, 0, roll]
  p['shin' + key] = [knee]
  const ankle = new T.Quaternion()
    .setFromEuler(new T.Euler(pitch, 0, roll, 'YXZ'))
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(knee, 0, 0)))
    .invert()
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(toe, side * 0.14, 0)))
  const foot = new T.Euler().setFromQuaternion(ankle, 'YXZ')
  p['foot' + key] = [foot.x, foot.y, foot.z]
}

type LinearGait = Exclude<Fighter['gait'], '' | 'strafe'>
function step(u: number, gait: LinearGait, upper: string) {
  const sprint = gait === 'sprint',
    walk = gait === 'walk',
    back = gait === 'back'
  const contact = walk ? 0.43 : back ? 0.29 : sprint ? 0.205 : 0.25
  const reach = (strides[gait] * contact) / 2
  const cycle = Math.PI * 2 * (u - contact / 2)
  const dy = (walk ? -0.123 : -0.09) - (walk ? 0.024 : 0.054) * Math.cos(cycle * 2)
  const dx = Math.cos(cycle) * (walk ? 0.027 : 0.016)
  const { p } = pose(upper, u)
  const drive = Math.sin(cycle) * (back ? -1 : 1)
  for (const side of [-1, 1]) {
    const phase = (u + (side < 0 ? 0.5 : 0)) % 1
    const swing = Math.max(0, (phase - contact) / (1 - contact))
    const height = Math.sin(Math.PI * swing)
    const z = phase < contact ? reach - phase * strides[gait] : -reach * Math.cos(Math.PI * swing)
    const lift = height * (walk ? 0.115 : back ? 0.18 : sprint ? 0.39 : 0.31)
    plantLeg(p, side, side * 0.026 - dx, back ? -z : z, dy, lift, height * (1 - swing) * (walk ? 0.4 : 1.35))
    if (upper === 'guard') {
      const key = side < 0 ? 'L' : 'R'
      const arm = side * drive
      p['arm' + key] = [
        (back ? -0.48 : 0.11) - arm * (walk ? 0.46 : back ? 0.32 : sprint ? 1.09 : 0.88),
        0,
        side * 0.26,
      ]
      p['fore' + key] = [walk ? -0.57 : back ? -1.42 : -1.23 - arm * 0.23]
    }
  }
  if (upper === 'guard') {
    const lean = walk ? 0.12 : back ? -0.045 : sprint ? 0.43 : 0.27
    p.chest = [lean, drive * (walk ? 0.14 : 0.29), -0.075 * Math.cos(cycle)]
    p.head = [-lean * 0.82, -p.chest[1] * 0.79, -p.chest[2]]
  }
  return { p, dy, dx }
}

function evade(u: number, lateral: number, forward: number) {
  const p = { ...guard }
  const push = Math.sin(u * Math.PI),
    reach = Math.sin(u * 2 * Math.PI)
  const dy = -0.09 - 0.22 * push,
    dx = -lateral * 0.115 * reach
  p.chest = [0.16 + (0.4 + 0.33 * forward) * push, -0.25 * lateral * push, 0.57 * lateral * push]
  p.head = [-0.24 * push, 0, -0.29 * lateral * push]
  for (const side of [-1, 1]) {
    const lead = side === (-lateral || forward)
    const stride = (lead ? 1 : -1) * push * 0.23
    const key = side < 0 ? 'L' : 'R'
    plantLeg(
      p,
      side,
      side * (0.1 + 0.17 * push * Math.abs(lateral)) - dx,
      -side * 0.1 + stride * forward,
      dy,
      push * (lead ? 0.11 : 0.05),
    )
    p['arm' + key] = [-0.46 + (lead ? -0.45 : 1.52) * push, 0, side * (0.29 + push * 0.51)]
    p['fore' + key] = [-1.56 + (lead ? 0 : 0.89 * push)]
  }
  return { p, dy, dx }
}

function sideStep(u: number, lateral: number, forward: number, upper: string) {
  const direction = -lateral // the rig faces +Z, so local +X is the player's left
  const { p } = pose(upper, u)
  const cycle = u * Math.PI * 2
  const dy = -0.145 - 0.038 * Math.sin(2 * cycle)
  const dx = direction * 0.042 * Math.sin(cycle)
  const diagonal = forward ? Math.SQRT1_2 : 1
  for (const side of [-1, 1]) {
    const lead = side === direction
    const phase = (u + (lead ? 0 : 0.5)) % 1
    const swing = Math.max(0, (phase - 0.25) / 0.75)
    const lift = Math.sin(Math.PI * swing)
    const stride = phase < 0.25 ? 0.21 - strides.strafe * phase : -0.21 * Math.cos(Math.PI * swing)
    const x = side * 0.155 + direction * stride * diagonal - dx
    const z = (lead ? 0.105 : -0.105) + forward * diagonal * stride
    plantLeg(p, side, x, z, dy, lift * (lead ? 0.17 : 0.21), 0.26 * lift)
  }
  const sway = Math.sin(cycle)
  if (upper === 'guard') {
    p.chest = [0.16, direction * (0.21 + 0.12 * sway), -direction * (0.18 + 0.06 * sway)]
    p.head = [-0.13, -p.chest[1], -p.chest[2] * 0.8]
    p.armL = [-0.48 + direction * 0.26 * sway, 0, -0.36]
    p.armR = [-0.48 - direction * 0.26 * sway, 0, 0.36]
    p.foreL = [-1.37, 0.32]
    p.foreR = [-1.37, -0.32]
  }
  return { p, dy, dx }
}
const clips = new Map<string, T.AnimationClip>()
export function clip(id: string, lateral = 0, forward = 0, gait: Fighter['gait'] = '') {
  const upper = id === 'carry' ? 'hold' : id === 'knife' || id === 'block' || id === 'spray' ? id : 'guard'
  const linear = gait && gait !== 'strafe' ? gait : id === 'walk' ? 'walk' : ''
  const name =
    id === 'dodge'
      ? `dodge:${lateral}:${forward}`
      : lateral
        ? `strafe${lateral < 0 ? 'Left' : 'Right'}:${forward}:${upper}`
        : linear
          ? `${linear}:${upper}`
          : id
  if (!clips.has(name)) {
    const frames = lateral || linear ? 40 : 20
    const times = Array.from({ length: frames + 1 }, (_, i) => i / frames),
      poses = times.map((t) => {
        if (id === 'dodge') return evade(t, lateral, forward)
        if (lateral) return sideStep(t, lateral, forward, upper)
        if (linear) return step(t, linear, upper)
        return { ...pose(id, t), dx: 0 }
      }),
      tracks: T.KeyframeTrack[] = []
    for (const name of names)
      tracks.push(
        new T.QuaternionKeyframeTrack(
          name + '.quaternion',
          times,
          poses.flatMap(({ p }) => {
            const [x = 0, y = 0, z = 0] = p[name] ?? []
            return new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')).toArray()
          }),
        ),
      )
    tracks.push(
      new T.VectorKeyframeTrack(
        'hips.position',
        times,
        poses.flatMap(({ dy, dx }) => [dx, 0.91 + dy, 0]),
      ),
    )
    clips.set(name, new T.AnimationClip(name, 1, tracks))
  }
  return clips.get(name)!
}
// The attack clock drives the pose, including during a hit pause. Keep the
// limb extended through the active window even on moves with short recovery.
export function strikePhase(f: Fighter) {
  const { windup, active, recovery } = f.attack!
  const elapsed = f.age - windup
  if (elapsed < 0) return (0.45 * f.age) / windup
  if (elapsed < active) return 0.45 + (0.14 * elapsed) / active
  return 0.59 + (0.41 * (elapsed - active)) / recovery
}
export class Animator {
  mixer: T.AnimationMixer
  current?: T.AnimationAction
  name = ''
  constructor(public mesh: T.SkinnedMesh) {
    this.mixer = new T.AnimationMixer(mesh)
  }
  play(f: Fighter, dt: number) {
    const gait = f.action ? '' : f.gait
    let id = f.action || f.motion
    if (id === 'pickup' && (f.target ?? f.held)?.kind === 'knife') id = 'pickupKnife'
    if (id === 'fall' && f.special === 'boss' && !f.alive) id = 'bossKO'
    if (!gait && !f.action) {
      if (id === 'carry') id = 'hold'
      else if (id === 'strafe' || id === 'run' || id === 'sprint' || id === 'back') id = 'guard'
    }
    const phase = f.attack
      ? strikePhase(f)
      : f.action
        ? f.phase
        : gait
          ? f.stepPhase
          : id === 'jump'
            ? T.MathUtils.clamp((1 - f.vertical / jumpSpeed) / 2, 0, 1)
            : undefined
    const sequence =
      id === 'dodge'
        ? clip(id, f.dodgeSide, f.dodgeForward)
        : clip(id, gait === 'strafe' ? f.lateral : 0, f.longitudinal, gait)
    if (sequence.name !== this.name) {
      const next = this.mixer.clipAction(sequence).reset().play()
      if (this.current) {
        const blend = f.attack ? Math.min(0.075, f.attack.windup * 0.48) : 0.075
        next.crossFadeFrom(this.current, blend, false)
      }
      this.name = sequence.name
      this.current = next
    }
    this.current!.paused = phase !== undefined
    if (phase !== undefined) this.current!.time = Math.min(0.9999, phase)
    else this.current!.timeScale = id === 'guard' ? 0.61 : id === 'walk' ? 1.16 : 1
    if (id === 'enter') {
      this.current!.paused = true
      this.current!.time = f.seatPhase * 0.999
    }
    this.mixer.update(dt)
    if (id === 'drive') {
      const b = this.mesh.skeleton
      b.getBoneByName('armL')!.rotation.x = -1.14 + f.steering * 0.29
      b.getBoneByName('armR')!.rotation.x = -1.14 - f.steering * 0.29
      b.getBoneByName('head')!.rotation.y = f.steering * 0.28
    }
  }
  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mesh)
    this.mesh.skeleton.dispose()
  }
}
