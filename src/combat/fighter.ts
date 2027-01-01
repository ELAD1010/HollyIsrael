import { Vector3 as V } from 'three'
import type { RigidBody } from '@dimforge/rapier3d-compat'
import type { Attack } from '../weapons/registry'
import type { Prop } from '../physics/props'
export const roles = {
  hero: { hp: 100, speed: 5.3, scale: 1, resist: 0, delay: 0, aggro: 0 },
  thrower: { hp: 55, speed: 3.05, scale: 0.91, resist: 0, delay: 0.64, aggro: 0.45 },
  brawler: { hp: 75, speed: 3.81, scale: 0.97, resist: 0.1, delay: 0.39, aggro: 0.9 },
  heavy: { hp: 130, speed: 2.48, scale: 1.18, resist: 0.38, delay: 0.83, aggro: 0.78 },
}
export type Role = keyof typeof roles
// Metres travelled in a full left/right cycle, before model scaling.
export const strides = { walk: 1.64, run: 2.78, sprint: 3.56, back: 2.22, strafe: 1.68 }
export const jumpSpeed = 6.52
export type VehicleState =
  | 'SearchForVehicle'
  | 'ReserveVehicle'
  | 'ApproachVehicle'
  | 'OpenVehicleDoor'
  | 'EnterVehicle'
  | 'StartEngine'
  | 'Drive'
  | 'PrepareVehicleAttack'
  | 'VehicleAttack'
  | 'Brake'
  | 'Reverse'
  | 'RecoverVehicle'
  | 'ExitVehicle'
  | 'ReturnToCombat'
export type State =
  | VehicleState
  | 'Idle'
  | 'Patrol'
  | 'Alert'
  | 'Chase'
  | 'SearchForWeapon'
  | 'MoveToWeapon'
  | 'PickUpWeapon'
  | 'CarryWeapon'
  | 'PrepareThrow'
  | 'ThrowWeapon'
  | 'MeleeAttack'
  | 'SurroundPlayer'
  | 'Reposition'
  | 'AvoidObstacle'
  | 'Stunned'
  | 'PepperSprayed'
  | 'Staggered'
  | 'KnockedDown'
  | 'Recover'
  | 'KnockedOut'
export const dir = (yaw: number) => new V(Math.sin(yaw), 0, Math.cos(yaw))
export const heading = (a: V, b: V) => Math.atan2(b.x - a.x, b.z - a.z)
export function inArc(p: V, yaw: number, q: V, range: number, arc: number) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    d = Math.hypot(dx, dz)
  return (
    Math.abs(p.y - q.y) < 1.6 &&
    d <= range &&
    (d < 0.01 || Math.sin(yaw) * dx + Math.cos(yaw) * dz >= d * Math.cos((arc * Math.PI) / 360) - 1e-7)
  )
}
export class Fighter {
  yaw = 0
  vel = new V()
  force = new V()
  vertical = 0
  body!: RigidBody
  hp: number
  max: number
  scale: number
  resist: number
  speed: number
  stamina = 100
  energy = 100
  breath = 0
  held?: Prop
  target?: Prop
  slot = 1
  state: State = 'Idle'
  special: '' | 'boss' | 'driver' | 'knife' = ''
  minimumHP = 0
  bladeCooldown = 0
  seated = false
  steering = 0
  seatPhase = 0
  motion = 'idle'
  lateral = 0
  longitudinal = 0
  gait: keyof typeof strides | '' = ''
  stepPhase = 0
  lastPos = new V()
  dodgeSide = 0
  dodgeForward = 0
  action = ''
  age = 0
  duration = 0
  attack?: Attack
  hit = new Map<number, number>()
  block = false
  cool = 0
  immune = 0
  blind = 0
  shield = 0
  knock = 0
  died = 0
  uses = 0
  think = 0
  patience = 0
  choice = 0
  way?: V
  route = 0
  aim = new V()
  dodged = false
  constructor(
    public id: number,
    public role: Role,
    public pos: V,
    public look: number,
  ) {
    const r = roles[role]
    this.hp = this.max = r.hp
    this.resist = r.resist
    this.speed = r.speed
    this.scale = r.scale * (role === 'hero' ? 1 : 1 + ((id % 4) - 2) * 0.023)
  }
  get alive() {
    return this.hp > 0
  }
  trackSteps(dt: number, fx: Feedback) {
    const dx = this.pos.x - this.lastPos.x,
      dz = this.pos.z - this.lastPos.z
    const speed = this.vel.length()
    // Measure only progress along the intended move, excluding enemy shoves.
    const travel = Math.min(speed * dt, (dx * this.vel.x + dz * this.vel.z) / Math.max(speed, 0.01))
    if (
      !this.alive ||
      this.action ||
      this.pos.y > 0 ||
      this.blind > 0 ||
      travel < 0.35 * dt ||
      (this.hero && !this.lateral && !this.longitudinal)
    ) {
      this.gait = ''
      return
    }
    const reverse = this.hero ? this.longitudinal < 0 : this.vel.dot(dir(this.yaw)) < -speed * 0.5
    const gait = this.lateral
      ? 'strafe'
      : reverse
        ? 'back'
        : this.motion === 'sprint'
          ? 'sprint'
          : speed > 2.65
            ? 'run'
            : 'walk'
    if (!this.gait) this.stepPhase = 0
    this.gait = gait
    const prev = this.stepPhase
    this.stepPhase += Math.min(travel / (strides[gait] * this.scale), dt * 3.75)
    if (Math.floor(prev * 2) !== Math.floor(this.stepPhase * 2)) {
      const foot = this.pos
        .clone()
        .addScaledVector(
          dir(this.yaw + Math.PI / 2),
          (this.stepPhase >= 1 ? 1 : -1) * (-this.lateral || 1) * 0.18,
        )
      if (this.hero) fx('step', foot)
      if (speed > 4) fx('dust', foot)
    }
    this.stepPhase %= 1
  }
  get hero() {
    return this.role === 'hero'
  }
  get invulnerable() {
    return (this.action === 'dodge' && this.age < 0.34) || this.shield > 0 || this.knock > 0.18
  }
  get phase() {
    return this.age / this.duration
  }
  face(yaw: number, rate = 1) {
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * rate
  }
  act(name: string, duration: number, attack?: Attack) {
    this.action = name
    this.duration = duration
    this.age = 0
    this.attack = attack
    this.hit.clear()
    this.block = false
    this.dodged = false
  }
  spend(n: number) {
    if (this.stamina < n) return false
    this.stamina -= n
    this.breath = 0.45
    return true
  }
  swing(a: Attack) {
    if (!this.spend(a.cost)) return false
    this.act(a.animation, a.windup + a.active + a.recovery, a)
    return true
  }
  valid(other: number) {
    const a = this.attack
    if (!a || this.age < a.windup || this.age >= a.windup + a.active) return false
    if (this.hit.has(other) && (!a.multiHit || this.age - this.hit.get(other)! < a.multiHit)) return false
    this.hit.set(other, this.age)
    return true
  }
  tick(dt: number) {
    this.bladeCooldown -= dt
    this.cool -= dt
    this.breath -= dt
    this.immune -= dt
    this.shield -= dt
    this.knock -= dt
    this.blind -= dt
    this.think -= dt
    this.route -= dt
    this.patience -= dt
    if (this.breath <= 0 && !this.block) this.stamina = Math.min(100, this.stamina + dt * 22)
    if (!this.alive) this.died += dt
    if (this.action) {
      this.age += dt
      if (this.age >= this.duration) {
        const last = this.action
        this.action = ''
        this.attack = undefined
        if (last === 'slash' || last === 'lunge') {
          if (!this.hit.size) this.act('miss', 0.19)
        }
        if (last === 'fall') this.act(this.alive ? 'rise' : 'ko', this.alive ? 0.54 : Infinity)
        if (last === 'rise') this.shield = 0.25
      }
    }
  }
}
export type Feedback = (key: string, pos: V, amount?: number) => void
