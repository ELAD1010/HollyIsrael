import { Vector3 as V } from 'three'
import { WeaponFactory, type Weapon } from './registry'
import { dir, heading, inArc, type Fighter } from '../combat/fighter'
import type { Combat } from '../combat/system'
type Item = ReturnType<typeof WeaponFactory.create>
type Shot = { owner: Fighter; def: Weapon; pos: V; v: V; remaining: number }
/** Optional projectile, area, and direct weapon behavior for additional levels.
 * Uses the combat resolver for friendly fire, hit reactions and scoring.
 * Environmental props have their own rigid-body path in physics/props. */
export class WeaponActions {
  shots: Shot[] = []
  constructor(readonly combat: Combat) {}
  use(owner: Fighter, item: Item, point: V, now: number) {
    const def = item.spec,
      a = def.attack
    const distance = owner.pos.distanceTo(point)
    if (owner.action || !owner.alive || owner.stamina < a.cost || !WeaponFactory.fire(item, now, distance))
      return false
    owner.face(heading(owner.pos, point))
    if (!def.projectile) return owner.swing(a)
    owner.spend(a.cost)
    owner.act(a.animation, def.cooldown)
    const remaining = Math.max(0.1, distance / def.projectile.speed)
    const v = point.clone().sub(owner.pos).divideScalar(remaining)
    v.y += def.projectile.gravity * remaining * 0.5
    this.shots.push({ owner, def, remaining, v, pos: owner.pos.clone().setY(owner.pos.y + 1) })
    this.combat.fx('whoosh', owner.pos)
    return true
  }
  update(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i],
        { pos, v, def, owner } = shot,
        projectile = def.projectile!
      const step = Math.min(dt, shot.remaining),
        end = pos.clone().addScaledVector(v, step)
      end.y -= projectile.gravity * step * step * 0.5
      v.y -= projectile.gravity * step
      const cut = this.combat.world.cast(pos, end)
      shot.remaining -= step
      pos.lerp(end, cut)
      const targets = this.combat.actors.filter(
        (f) => f !== owner && f.alive && (this.combat.friendlyFire || owner.hero !== f.hero),
      )
      const close = targets.find(
        (f) => Math.hypot(pos.x - f.pos.x, pos.z - f.pos.z) < 0.42 && Math.abs(pos.y - f.pos.y - 1) < 1,
      )
      if (cut === 1 && shot.remaining > 0 && !close) continue
      this.shots.splice(i, 1)
      const center = pos.clone().setY(pos.y - 1)
      for (const f of targets) {
        const area =
          projectile.radius > 0 &&
          inArc(center, 0, f.pos, projectile.radius, 360) &&
          this.combat.visible(center, f.pos)
        if (!area && f !== close) continue
        const life = f.hp
        const a = def.attack
        this.combat.hit(
          owner,
          f,
          a.damage,
          dir(heading(projectile.radius ? center : owner.pos, f.pos)),
          a.knockback,
          a.sound,
          a.effect,
        )
        if (def.status && life > f.hp && f.alive) {
          if (def.status.kind === 'stun') f.act('stagger', def.status.duration)
          else f.blind = def.status.duration * (1 - f.resist)
        }
      }
    }
  }
}
