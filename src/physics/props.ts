import R from '@dimforge/rapier3d-compat'
import { Vector3 as V, Quaternion } from 'three'
import { dir, type Feedback, type Fighter } from '../combat/fighter'
import { type Kind, propData, registry, WeaponFactory } from '../weapons/registry'
import { Physics, inside } from './world'
export type Placement = [Kind, number, number, number?, number?]
export class Prop {
  body: R.RigidBody
  owner?: Fighter
  pickupSide = 1
  reserved?: Fighter
  source?: Fighter
  pos = new V()
  hp: number
  air = 0
  wet = false
  left = false
  near = false
  weapon
  constructor(
    public physics: Physics,
    public kind: Kind,
    x: number,
    z: number,
    yaw = 0,
    tilt = 0,
  ) {
    const [, mass, h, r, bounce, , hp] = propData[kind]
    this.hp = hp
    this.weapon = WeaponFactory.create(kind)
    this.pos.set(x, tilt ? 0.55 : h + 0.028, z)
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(...this.pos.toArray())
        .setRotation(
          new Quaternion()
            .setFromAxisAngle(new V(0, 1, 0), yaw)
            .multiply(new Quaternion().setFromAxisAngle(new V(1, 0, 0), tilt)),
        )
        .setLinearDamping(0.33)
        .setAngularDamping(1.6)
        .setCcdEnabled(true),
    )
    const shape =
      kind === 'ball'
        ? R.ColliderDesc.ball(r)
        : kind === 'chair'
          ? R.ColliderDesc.roundCuboid(0.255, 0.45, 0.232, 0.035)
          : R.ColliderDesc.cylinder(h, r)
    physics.world.createCollider(shape.setMass(mass).setRestitution(bounce).setFriction(0.56), this.body)
  }
  get available() {
    return (
      this.kind !== 'scooter' &&
      !this.owner &&
      !this.reserved &&
      !this.source &&
      !this.wet &&
      this.hp > 0 &&
      inside(this.pos, this.physics.bounds, 0.15)
    )
  }
  reserve(f: Fighter) {
    if (!this.available) return false
    this.reserved = f
    f.target = this
    return true
  }
  attach(f: Fighter) {
    if (f.held || this.reserved !== f || this.owner || this.wet || this.pos.distanceTo(f.pos) > 2.55)
      return false
    // Keep the lift on the same side even if the player turns mid-pickup.
    const side = (this.pos.x - f.pos.x) * Math.cos(f.yaw) - (this.pos.z - f.pos.z) * Math.sin(f.yaw)
    this.pickupSide = side < 0 ? -1 : 1
    this.owner = f
    this.body.setEnabled(false)
    f.held = this
    this.reserved = f.target = undefined
    return true
  }
  release(target?: V) {
    const f = this.owner
    if (!f) return
    // Disarms and normal drops also release melee weapons, which have no projectile.
    const projectile = this.weapon.spec.projectile
    const throwing = !!target && !!projectile
    const aim = throwing ? target.clone().sub(f.pos).setY(0) : dir(f.yaw)
    const range = Math.min(17, aim.length()),
      forward = aim.normalize()
    this.pos
      .copy(f.pos)
      .addScaledVector(forward, 1.04)
      .setY(f.pos.y + f.scale * (throwing ? 2.02 : 1.05))
    if (this.physics.cast(f.pos, this.pos, 0.25) < 1) this.pos.copy(f.pos).setY(2.4)
    const vel = forward
    if (throwing) {
      const speed = f.hero ? projectile.speed : 11.8
      const t = Math.max(0.12, (range - 1) / speed)
      vel.multiplyScalar(speed)
      vel.y = Math.min(7, Math.max(-3, (1.09 - this.pos.y) / t + projectile.gravity * t * 0.54))
    } else {
      vel.multiplyScalar(1.4)
    }
    this.body.setTranslation(this.pos, true)
    this.body.setRotation(new Quaternion().setFromAxisAngle(new V(0, 1, 0), f.yaw), true)
    this.body.setLinvel(vel, true)
    this.body.setAngvel({ x: throwing ? 6 : 1, y: 1, z: throwing ? 4 : 0 }, true)
    this.body.setEnabled(true)
    // Keep the lift on the same side even if the player turns mid-pickup.
    const side = (this.pos.x - f.pos.x) * Math.cos(f.yaw) - (this.pos.z - f.pos.z) * Math.sin(f.yaw)
    this.pickupSide = side < 0 ? -1 : 1
    this.owner = f.held = undefined
    if (f.slot === 3) f.slot = 1
    if (throwing) {
      this.source = f
      this.air = 0
      this.near = false
    }
  }
  update(
    dt: number,
    actors: Fighter[],
    fx: Feedback,
    impact: (a: Fighter, b: Fighter, damage: number, velocity: V) => void,
  ) {
    if (this.owner || this.hp <= 0) return
    const body = this.body
    if (body.isSleeping() && !this.source && !this.wet) return
    const prev = this.pos.clone()
    this.pos.copy(body.translation())
    const p = this.pos,
      v = new V().copy(body.linvel())
    if (!this.wet && p.y < 0.1 && this.physics.pools.some((b) => inside(p, b, 0.2))) {
      this.wet = true
      body.setLinearDamping(1.42)
      fx('splash', p)
    }
    if (this.wet) {
      v.y += (-0.09 - p.y) * dt * 37 + (15 - 5 * v.y) * dt
      v.x *= 0.97
      v.z *= 0.97
      body.setLinvel(v, true)
    }
    if (p.y < -1.45 && !this.wet) {
      this.hp = 0
      body.setEnabled(false)
    }
    if (!this.source) return
    this.air += dt
    const source = this.source
    let collided = false,
      victim: Fighter | undefined
    this.physics.world.contactPairsWith(body.collider(0), (c) => {
      const b = c.parent()
      if (b === source.body) return
      collided = true
      victim = actors.find((a) => a.alive && a.body === b) || victim
    })
    for (const a of actors) {
      if (!a.alive || a.seated || a === source) continue
      const dist = Math.hypot(p.x - a.pos.x, p.z - a.pos.z)
      if (a.hero && dist < 2.3) this.near = true
      if (
        !victim &&
        dist < propData[this.kind][3] + 0.38 &&
        p.y > a.pos.y &&
        p.y < a.pos.y + 2.08 * a.scale &&
        this.physics.cast(prev, p) === 1
      ) {
        victim = a
        collided = true
      }
    }
    if (collided || this.wet || this.air > 2 || this.hp === 0) {
      this.source = undefined
      if (victim)
        impact(
          source,
          victim,
          Math.round(registry.get(this.kind).attack.damage * (source.hero ? 1 : 0.26)),
          prev.clone().sub(source.pos).setY(0).normalize(),
        )
      if (!source.hero && this.kind === 'chair' && (!victim?.hero || victim.invulnerable) && this.near)
        fx('avoided', p)
      if (collided) {
        this.hp--
        fx(this.hp > 0 ? 'clack' : 'break', p)
        if (this.hp <= 0) body.setEnabled(false)
      }
    }
  }
}
export function unreserve(f: Fighter) {
  if (f.target?.reserved === f) f.target.reserved = undefined
  f.target = undefined
}
