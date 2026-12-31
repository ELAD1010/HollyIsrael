import * as T from 'three'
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
  const power = Math.max(0, 1 - Math.abs(u - 0.45) * 2.6),
    wind = Math.sin(Math.min(1, u * 3) * Math.PI)
  switch (id) {
    case 'idle':
    case 'walk':
    case 'run':
    case 'back':
    case 'sprint':
    case 'hold':
    case 'carry': {
      const run = id === 'run' || id === 'sprint',
        f = id === 'idle' || id === 'hold' ? 0 : (run ? 0.92 : 0.48) * (id === 'back' ? -1 : 1),
        lean = id === 'sprint' ? 0.34 : run ? 0.22 : 0.07
      dy = -0.025 + (Math.abs(b) - 0.5) * (run ? 0.125 : 0.047)
      set({
        hips: [0, a * f * 0.17],
        chest: [lean, -a * f * 0.34],
        head: [-lean + 0.04, a * f * 0.2],
        thighL: [a * f - 0.19],
        thighR: [-a * f - 0.19],
        shinL: [0.19 + Math.max(0, b) * Math.abs(f)],
        shinR: [0.19 + Math.max(0, -b) * Math.abs(f)],
        armL: [-a * f + 0.13, 0, -0.16],
        armR: [a * f + 0.13, 0, 0.16],
        foreL: [run ? -1.15 : -0.32],
        foreR: [run ? -1.15 : -0.33],
      })
      if (id === 'carry' || id === 'hold')
        set({ armL: [-2.25, 0, -0.32], armR: [-2.25, 0, 0.32], foreL: [-0.85, 0.31], foreR: [-0.85, -0.31] })
      break
    }
    case 'guard':
      p.chest = [0.12, 0.24 + 0.04 * a]
      p.armL = [-0.59 + 0.08 * a, 0, -0.23]
      p.foreR = [-1.94 + 0.14 * b, -0.31]
      break
    case 'jump':
      set({
        thighL: [-1.22],
        thighR: [0.16],
        shinL: [0.73],
        shinR: [1],
        armL: [-1.63],
        armR: [0.63],
        foreL: [-0.6],
        foreR: [-0.6],
      })
      break
    case 'land':
    case 'pickup':
      dy -= pop * 0.37
      set({
        chest: [0.16 + 0.96 * pop],
        thighL: [-1.13 * pop],
        thighR: [-1.24 * pop],
        shinR: [1.6 * pop],
        shinL: [1.68 * pop],
        armL: [-0.4 * pop],
        armR: [-0.4 * pop],
        foreL: [-0.32],
        foreR: [-0.32],
      })
      break
    case 'dodge':
      dy -= 0.24 * pop
      set({
        chest: [0.89 * pop, 0.22, -0.5 * pop],
        armR: [0.5, 0, 0.6],
        armL: [-1.42],
        foreR: [-0.56],
        thighR: [-1],
        shinR: [1.1],
      })
      break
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
      p.chest = [0.14 + power * 0.17, dir * (wind * 0.59 - power * (strong ? 1 : 0.64)), wind * 0.17]
      p.head = [-0.1, -p.chest[1] * 0.66]
      p['arm' + s] = [
        -0.32 + wind * 0.54 - power * (upper ? 1.84 : 1.52),
        -dir * 0.2,
        dir * (0.18 + 0.64 * wind),
      ]
      p['fore' + s] = [-1.7 + power * (upper ? 0.65 : 1.65), -dir * 0.26]
      if (strong) dy -= 0.14 * wind
      if (id === 'melee') {
        const angle = -2.47 + power * 1.34 - 0.44 * wind
        set({ armL: [angle, 0, -0.06], armR: [angle, 0, 0.06], foreL: [-0.39, 0.12], foreR: [-0.39, -0.12] })
      }
      break
    }
    case 'kick':
      set({
        chest: [-0.42 * power, -0.31],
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
    case 'fall':
    case 'ko':
    case 'rise': {
      const t = id === 'rise' ? 1 - u : id === 'ko' ? 1 : u
      dy = -0.72 * t
      set({
        hips: [-1.53 * t],
        chest: [0.06],
        head: [0.19],
        armL: [0, 0, -1.08 * t],
        armR: [0, 0, 0.9 * t],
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
  return { p, dy }
}
// Bake ankle paths into the joint tracks. During contact the foot moves back
// relative to the hips. On the return it lifts, clearing the other shoe.
function sideStep(u: number, lateral: number, forward: number, upper: string) {
  const direction = -lateral // the rig faces +Z, so local +X is the player's left
  const { p } = pose(upper === 'carry' ? 'hold' : upper, u)
  const cycle = u * Math.PI * 2
  const dy = -0.145 - 0.038 * Math.sin(2 * cycle)
  const dx = direction * 0.042 * Math.sin(cycle)
  const diagonal = forward ? Math.SQRT1_2 : 1
  const thigh = joints.thighL[2] - joints.shinL[2]
  const shin = joints.shinL[2] - joints.footL[2]
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'L' : 'R'
    const lead = side === direction
    const phase = (u + (lead ? 0 : 0.5)) % 1
    const swing = Math.max(0, (phase - 0.25) / 0.75)
    const lift = Math.sin(Math.PI * swing)
    const stride = phase < 0.25 ? 0.21 - 1.68 * phase : -0.21 * Math.cos(Math.PI * swing)
    const x = side * 0.155 + direction * stride * diagonal - dx
    const z = (lead ? 0.105 : -0.105) + forward * diagonal * stride
    const drop = thigh + shin + dy - lift * (lead ? 0.17 : 0.21)
    // Solve the two-link leg and counter-rotate the ankle to plant a flat sole.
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
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(0.26 * lift, side * 0.17, 0)))
    const foot = new T.Euler().setFromQuaternion(ankle, 'YXZ')
    p['foot' + key] = [foot.x, foot.y, foot.z]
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
export function clip(id: string, lateral = 0, forward = 0) {
  const upper = ['carry', 'block', 'spray'].includes(id) ? id : 'guard'
  const name = lateral ? `strafe${lateral < 0 ? 'Left' : 'Right'}:${forward}:${upper}` : id
  if (!clips.has(name)) {
    const frames = lateral ? 40 : 20
    const times = Array.from({ length: frames + 1 }, (_, i) => i / frames),
      poses = times.map((t) => (lateral ? sideStep(t, lateral, forward, upper) : { ...pose(id, t), dx: 0 })),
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
export class Animator {
  mixer: T.AnimationMixer
  current?: T.AnimationAction
  name = ''
  constructor(public mesh: T.SkinnedMesh) {
    this.mixer = new T.AnimationMixer(mesh)
  }
  play(id: string, dt: number, duration = 1, phase?: number, lateral = 0, forward = 0) {
    const sequence = clip(id, lateral, forward)
    if (sequence.name !== this.name) {
      const next = this.mixer.clipAction(sequence).reset().play()
      if (this.current && lateral && this.name.startsWith('strafe')) next.time = this.current.time
      if (this.current) next.crossFadeFrom(this.current, 0.075, false)
      this.name = sequence.name
      this.current = next
    }
    this.current!.paused = phase !== undefined
    if (phase !== undefined) this.current!.time = Math.min(0.9999, phase)
    else this.current!.timeScale = 1 / duration
    this.mixer.update(dt)
  }
  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mesh)
    this.mesh.skeleton.dispose()
  }
}
