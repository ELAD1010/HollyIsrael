import { Fighter, roles, heading, dir } from '../combat/fighter'
import { attacks, knifeLight, knifeHeavy, knifeRules } from '../weapons/registry'
import { Prop, unreserve } from '../physics/props'
import { CrowdManager, Navigation } from './navigation'
export function decide(
  f: Fighter,
  p: Fighter,
  group: Fighter[],
  props: Prop[],
  nav: Navigation,
  crowd: CrowdManager,
) {
  f.vel.setScalar(0)
  if (!f.alive) {
    f.state = 'KnockedOut'
    return
  }
  if (f.blind > 0) {
    f.state = 'PepperSprayed'
    f.vel.copy(dir(f.yaw)).multiplyScalar(-0.31)
    return
  }
  if (f.action) {
    switch (f.action) {
      case 'fall':
        f.state = 'KnockedDown'
        break
      case 'rise':
        f.state = 'Recover'
        break
      case 'hit':
        f.state = 'Stunned'
        break
      case 'stagger':
        f.state = 'Staggered'
        break
      case 'pickup':
        f.state = 'PickUpWeapon'
        break
      case 'wind':
        f.state = 'PrepareThrow'
        break
      case 'throw':
        f.state = 'ThrowWeapon'
        break
      default:
        f.state = 'MeleeAttack'
    }
    return
  }
  const r = roles[f.role],
    distance = p.pos.distanceTo(f.pos),
    towards = heading(f.pos, p.pos),
    heavy = f.role === 'heavy',
    ranged = f.role === 'thrower'
  const walk = (t: typeof p.pos, factor = 1) =>
    nav.steer(f, t, f.speed * factor * (0.93 + 0.035 * (f.id % 5)))
  const clear = nav.world.cast(f.pos, p.pos, 0.24) === 1
  if (f.state === 'Idle' || f.state === 'Patrol') {
    if (distance < 40) {
      f.state = 'Alert'
      f.think = r.delay * (0.3 + (f.id % 3) * 0.35)
    } else {
      f.state = 'Patrol'
      walk(f.pos.clone().add(dir(f.id)), 0.35)
    }
    return
  }
  if (f.state === 'Alert' && f.think > 0) {
    f.face(towards, 0.16)
    return
  }
  if (f.held?.kind === 'knife') {
    f.face(towards, 0.32)
    const big = f.choice % 3 === 2
    const strike = big ? knifeHeavy : knifeLight
    if (!clear || distance > strike.range - 0.23) {
      f.state = 'Chase'
      walk(p.pos)
    } else if (f.cool <= 0 && crowd.slot(group)) {
      f.state = 'MeleeAttack'
      f.choice++
      f.swing(strike)
      f.cool = big ? knifeRules.heavy : knifeRules.light
    } else f.state = 'Reposition'
    return
  }
  if (f.held) {
    f.state = 'CarryWeapon'
    if (!clear || distance > 13.8) {
      walk(p.pos, 0.85)
      return
    }
    f.face(towards)
    if (f.cool <= 0 && crowd.slot(group)) {
      f.state = 'PrepareThrow'
      f.aim.copy(p.pos).addScaledVector(p.vel, 0.14)
      f.act('wind', r.delay + 0.3)
    } else if (distance < 3) walk(f.pos.clone().add(dir(towards + Math.PI)), 0.52)
    return
  }
  if (f.target) {
    if (f.target.hp <= 0 || f.target.wet || f.patience < 0 || distance < 1.62) {
      unreserve(f)
      f.think = 1.6
    } else if (f.target.pos.distanceTo(f.pos) < 1.38 && nav.world.cast(f.pos, f.target.pos, 0.12) === 1) {
      f.state = 'PickUpWeapon'
      f.face(heading(f.pos, f.target.pos))
      f.act('pickup', 0.61)
      return
    } else {
      f.state = 'MoveToWeapon'
      walk(f.target.pos)
      return
    }
  }
  if (f.think <= 0 && distance > 2.4 && f.uses < (ranged ? 4 : 1)) {
    f.think = 1.5
    if (!f.special && (ranged || heavy || (f.id + f.choice) % 4 === 0)) {
      f.state = 'SearchForWeapon'
      const prop = props
        .filter(
          (o) =>
            o.available &&
            o.weapon.spec.ai &&
            (o.kind === 'chair' || (heavy && o.kind === 'table')) &&
            f.pos.distanceTo(o.pos) < (ranged ? 15 : 5),
        )
        .sort((a, b) => a.pos.distanceToSquared(f.pos) - b.pos.distanceToSquared(f.pos))[0]
      if (prop?.reserve(f)) {
        f.patience = 5
        return
      }
    }
  }
  if (f.cool > 0 && distance < 3.5) {
    f.state = 'Reposition'
    walk(f.pos.clone().add(dir(towards + Math.PI + (f.id % 2 ? 0.74 : -0.74))), 0.46)
    f.face(towards, 0.37)
    return
  }
  const ready = crowd.slot(group) && f.cool <= 0
  if (ready && distance < (heavy ? 1.94 : 1.55) && clear) {
    f.face(towards)
    f.state = 'MeleeAttack'
    f.swing(heavy ? attacks.smash : (f.id + f.choice++) % 3 ? attacks.jab : attacks.boot)
    f.cool = f.duration + r.delay + (0.95 - r.aggro) + 0.34
    return
  }
  if (ready || distance > 5) {
    f.state = 'Chase'
    walk(p.pos)
    return
  }
  f.state = 'SurroundPlayer'
  const anchor = p.pos.clone().addScaledVector(dir(2.4 * f.id + f.choice), 2.7 + (f.id % 3) * 0.39)
  nav.world.constrain(anchor, 0.62)
  if (f.pos.distanceTo(anchor) > 0.46) walk(anchor, 0.6)
  else f.face(towards, 0.28)
}
