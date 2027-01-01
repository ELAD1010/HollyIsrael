import { Vector3 as V } from 'three'
import type { Physics } from '../physics/world'
import { Prop, unreserve } from '../physics/props'
import { attacks, spray, playerLunge, playerSlash } from '../weapons/registry'
import { dir, Fighter, heading, inArc, jumpSpeed, pickupContact, type Feedback } from './fighter'
import type { Controls } from '../core/input'
export const newStats = () => ({
  time: 0,
  kills: 0,
  damage: 0,
  dodges: 0,
  avoided: 0,
  longest: 0,
  score: 0,
  vehicleDodges: 0,
  disabled: 0,
  combos: 0,
})
export class Combat {
  stats = newStats()
  combo = 0
  window = 0
  chain = 0
  chainTime = 0
  private buffer = ''
  private expires = 0
  private queuedUpper = false
  dodgeWindow = 0
  private dodgeSide = 0
  private dodgeForward = 0
  stop = 0
  invincible = false
  near?: Prop
  constructor(
    public hero: Fighter,
    public actors: Fighter[],
    public props: Prop[],
    public world: Physics,
    public fx: Feedback,
    public friendlyFire = false,
  ) {}
  visible(a: V, b: V) {
    return this.world.cast(new V(a.x, a.y + 1.14, a.z), new V(b.x, b.y + 1.14, b.z), 0.1) === 1
  }
  target(yaw: number, max: number, arc = 150) {
    const p = this.hero
    let best: Fighter | undefined,
      weight = Infinity
    for (const f of this.actors) {
      if (
        f.hero ||
        f.seated ||
        !f.alive ||
        !inArc(p.pos, yaw, f.pos, max, arc) ||
        !this.visible(p.pos, f.pos)
      )
        continue
      const w = p.pos.distanceTo(f.pos) + 1.8 * (1 - Math.cos(heading(p.pos, f.pos) - yaw))
      if (w < weight) {
        weight = w
        best = f
      }
    }
    return best
  }
  hit = (
    source: Fighter,
    v: Fighter,
    damage: number,
    vector: V,
    power = 8,
    sound = 'slam',
    effect = 'burst',
    collision = false,
  ) => {
    if (!v.alive || v.seated || source === v || (!collision && !this.friendlyFire && source.hero === v.hero))
      return
    if (v.invulnerable || (v.hero && this.invincible)) {
      if (v.hero && v.action === 'dodge' && !v.dodged) {
        v.dodged = true
        this.stats.dodges++
        this.fx('evade', v.pos)
      }
      return
    }
    const guarded = !collision && v.block && v.stamina >= 4 && inArc(v.pos, v.yaw, source.pos, 30, 190)
    if (guarded) {
      v.spend(4)
      power *= 0.17
      const edged = source.held?.kind === 'knife'
      damage = Math.ceil(damage * (edged ? 0.42 : 0.16))
      if (edged) v.act('parry', 0.17)
    }
    if (!collision && v.blind > 0) damage = Math.round(damage * 1.36)
    damage = Math.min(v.hp - v.minimumHP, damage)
    if (damage <= 0) return
    v.hp -= damage
    if (v.hero) {
      this.stats.damage += damage
      v.shield = 0.63
      this.fx('hurt', v.pos, damage)
    } else if (source.hero) {
      this.combo++
      if (this.combo % 3 === 0) this.stats.combos++
      this.window = 2.25
      this.stats.longest = Math.max(this.stats.longest, this.combo)
      this.stats.score += damage * 4 + 10 * this.combo
      if (this.combo % 5 === 0) this.fx('combo', v.pos)
    }
    this.fx(guarded ? 'block' : sound, v.pos)
    this.fx(effect, v.pos, damage)
    this.stop = Math.max(this.stop, power >= 8 ? 0.057 : 0.025)
    v.force.copy(vector).multiplyScalar(power * (1 - v.resist))
    if (!v.alive || (!guarded && (power >= 7 || v.role !== 'heavy' || !v.attack))) {
      if (v.hero) {
        this.buffer = ''
        this.queuedUpper = false
        this.chain = 0
      }
      unreserve(v)
      const disarmed = v.held?.kind === 'knife'
      v.held?.release()
      if (!v.alive) {
        v.state = 'KnockedOut'
        v.act('fall', v.special === 'boss' ? 0.86 : 0.47)
        v.body.setEnabled(false)
        if (!v.hero) {
          this.stats.kills++
          this.stats.score += 250
        }
        this.fx('ko', v.pos)
      } else if (power >= 9 && v.role !== 'heavy' && v.blind <= 0) {
        v.knock = 0.85
        v.act('fall', 0.43)
      } else if (disarmed) v.act('disarm', 0.48)
      else v.act(power > 5 ? 'stagger' : 'hit', (0.16 + power * 0.025) * (1 - v.resist))
    }
  }
  mist(dt: number) {
    const p = this.hero
    if (p.energy <= 0) {
      if (p.cool <= 0) {
        this.fx('empty', p.pos)
        p.cool = 1
      }
      return
    }
    p.energy = Math.max(0, p.energy - dt * spray.cost)
    p.motion = 'spray'
    this.fx('mist', p.pos, p.yaw)
    for (const f of this.actors) {
      if (
        !f.alive ||
        f.hero ||
        f.seated ||
        f.immune > 0 ||
        f.blind > 0 ||
        !inArc(p.pos, p.yaw, f.pos, spray.range, spray.arc) ||
        !this.visible(p.pos, f.pos)
      )
        continue
      f.blind = spray.duration * (1 - f.resist)
      f.immune = f.blind + spray.immunity
      f.action = ''
      f.block = false
      f.attack = undefined
      f.held?.release()
      unreserve(f)
      f.force.copy(dir(p.yaw)).multiplyScalar(3)
      f.state = 'PepperSprayed'
      this.fx('blind', f.pos)
    }
  }
  // Hit stop freezes simulation time, but a tap can begin and end during it.
  queueInput(keys: Controls) {
    const p = this.hero
    if (keys.pressed('dodge')) {
      this.dodgeWindow = 0.15
      this.dodgeSide = +keys.held('right') - +keys.held('left')
      this.dodgeForward = +keys.held('forward') - +keys.held('back')
    }
    for (const k of ['light', 'heavy', 'kick', 'throw', 'use'] as const)
      if (keys.pressed(k)) {
        // Only the first jab can bank two taps. An alternate move replaces both.
        this.queuedUpper =
          k === 'light' && p.attack === attacks.left && this.buffer === 'light' && this.expires > 0
        this.buffer = k
        const link = p.attack === attacks.left || p.attack === attacks.right
        const follow = k === 'light' || k === 'heavy' || k === 'kick'
        const committed = link || (p.attack && p.age >= p.attack.windup) || p.action === 'pickup'
        this.expires =
          committed && (follow || k === 'throw') ? Math.max(0.245, p.duration - p.age + 0.04) : 0.245
      }
  }
  control(keys: Controls, yaw: number, dt: number, lock?: Fighter) {
    const p = this.hero
    // Use the same facing for the model, the guard and every active hit frame.
    // Only an explicit target lock can override mouse look.
    const target = lock?.alive ? lock : undefined
    p.yaw = target ? heading(p.pos, target.pos) : yaw
    this.stats.time += dt
    this.window -= dt
    this.chainTime -= dt
    this.expires -= dt
    this.dodgeWindow -= dt
    this.queueInput(keys)
    if (this.window <= 0) this.combo = 0
    if (this.chainTime <= 0) this.chain = 0
    const forward = +keys.held('forward') - +keys.held('back')
    const right = +keys.held('right') - +keys.held('left')
    p.lateral = right
    p.longitudinal = forward
    const move = dir(yaw)
      .multiplyScalar(keys.stick?.y ?? forward)
      .addScaledVector(dir(yaw - Math.PI / 2), keys.stick?.x ?? right)
      .clampLength(0, 1)
    const moving = forward !== 0 || right !== 0
    const firing = keys.held('spray') || (p.slot === 2 && keys.held('light'))
    this.near = undefined
    let distance = 2.05
    for (const o of this.props)
      if (o.available && p.pos.distanceTo(o.pos) < distance && this.visible(p.pos, o.pos)) {
        this.near = o
        distance = p.pos.distanceTo(o.pos)
      }
    const cancel = !!p.attack && p.age > p.attack.windup + p.attack.active
    if (this.dodgeWindow > 0 && (!p.action || cancel) && p.spend(18)) {
      this.dodgeWindow = 0
      p.act('dodge', 0.43)
      p.dodgeSide = this.dodgeSide
      p.dodgeForward = this.dodgeForward || (this.dodgeSide ? 0 : -1)
      p.vel
        .copy(dir(yaw))
        .multiplyScalar(p.dodgeForward)
        .addScaledVector(dir(yaw - Math.PI / 2), p.dodgeSide)
      this.fx('dodge', p.pos)
      this.buffer = ''
    }
    if (p.action) {
      if (p.action === 'throw' && p.held) {
        // Track mouse turns through the windup. Use a nearby target only for range.
        const enemy = target || this.target(p.yaw, 17, 10)
        const range = enemy ? p.pos.distanceTo(enemy.pos) : 13
        p.aim.copy(p.pos).addScaledVector(dir(p.yaw), range)
      }
      if (p.action === 'dodge') {
        // Push off quickly and brake into the landing without changing course.
        p.vel.setLength(2.2 + 10.7 * Math.sin(Math.PI * p.phase))
      } else if (p.action === 'land') {
        p.vel.lerp(move.multiplyScalar(p.vel.length()), 1 - Math.exp(-dt * 18))
      } else if (p.attack) {
        // Regain movement as the striking limb returns to guard.
        const recovery = Math.max(0, 1 - (p.duration - p.age) / p.attack.recovery)
        const speed = p.held ? 3.84 : p.speed
        p.vel.copy(move).multiplyScalar(1.14 + (speed - 1.14) * recovery * recovery)
      } else p.vel.setScalar(0)
      return
    }
    if (keys.pressed('can') || keys.pressed('fists') || keys.pressed('melee')) {
      if (!keys.pressed('melee')) p.held?.release()
      p.slot = keys.pressed('can') ? 2 : keys.pressed('melee') && p.held ? 3 : 1
      p.act('equip', 0.22)
      this.fx('equip', p.pos)
      return
    }
    p.block = keys.held('block') && !p.held && p.stamina > 0
    const sprint = moving && keys.held('sprint') && !p.block && !firing && !p.held && p.stamina > 2
    if (sprint) p.spend(11 * dt)
    const speed = p.block ? 2 : firing ? 2.5 : p.held ? 3.84 : sprint ? 8.6 : p.speed
    p.vel.lerp(move.clone().multiplyScalar(speed), 1 - Math.exp(-dt * 26))
    if (p.block) p.motion = 'block'
    else if (p.held) p.motion = p.held.kind === 'knife' ? 'knife' : 'carry'
    else if (!moving) p.motion = 'guard'
    else if (forward < 0) p.motion = 'back'
    else if (forward === 0) p.motion = 'strafe'
    else p.motion = sprint ? 'sprint' : 'run'
    if (keys.pressed('jump') && p.pos.y <= 0 && p.spend(8)) {
      p.vertical = jumpSpeed
      this.fx('dodge', p.pos)
    }
    if ((p.pos.y > 0 || p.vertical > 0) && !p.held) p.motion = 'jump'
    if (p.block) return
    if (firing && !p.held) {
      this.mist(dt)
      this.buffer = ''
      return
    }
    if (this.expires <= 0 || !this.buffer) return
    const k = this.buffer
    this.buffer = ''
    if (k === 'use') {
      if (p.held) {
        p.held.release()
        p.slot = 1
      } else if (this.near?.reserve(p)) {
        p.act('pickup', 0.32)
        p.vel.setScalar(0)
      }
      return
    }
    if (p.held) {
      if (p.held.kind === 'knife') {
        if (k === 'light' || k === 'heavy') {
          p.swing(k === 'light' ? playerSlash : playerLunge)
          this.fx('whoosh', p.pos)
        }
        return
      }
      if (k === 'light' || k === 'heavy') {
        if (p.swing(attacks.swing)) this.fx('whoosh', p.pos)
        return
      }
      if (k !== 'throw' || !p.spend(p.held.weapon.spec.attack.cost)) return
      p.act('throw', 0.46)
      return
    }
    if (k === 'throw') return
    const a =
      k === 'kick'
        ? attacks.kick
        : k === 'heavy'
          ? attacks.heavy
          : [attacks.left, attacks.right, attacks.upper][this.chain]
    if (!p.swing(a)) {
      this.fx('tired', p.pos)
      return
    }
    const close = this.target(p.yaw, 1.26, a.arc)
    p.force.addScaledVector(dir(p.yaw), close ? 0.5 : 3.5)
    this.chain = k === 'light' ? (this.chain + 1) % 3 : 0
    if (this.queuedUpper && a === attacks.right) {
      this.buffer = 'light'
      this.expires = p.duration + 0.04
    }
    this.queuedUpper = false
    this.chainTime = 0.98
    this.fx('whoosh', p.pos)
  }
  resolve(f: Fighter, dt: number) {
    if (f.action === 'pickup' && f.phase >= pickupContact && f.target) {
      if (f.target.attach(f)) {
        this.fx('equip', f.pos)
        if (f.hero) f.slot = 3
      } else unreserve(f)
    }
    if (f.action === 'wind' && f.age + dt >= f.duration && f.held) {
      f.act('throw', 0.64)
      f.state = 'ThrowWeapon'
    }
    if (f.action === 'throw' && f.phase >= 0.54 && f.held) {
      f.held.release(f.aim)
      f.slot = 1
      f.cool = 1.84
      f.think = 2.1
      f.uses++
      this.fx('whoosh', f.pos)
    }
    const a = f.attack
    if (!a) return
    if (f.age >= a.windup && f.age - dt < a.windup) this.fx('trail', f.pos, f.yaw)
    for (const other of this.actors) {
      if (!other.alive || other.seated || other === f || (!this.friendlyFire && f.hero === other.hero))
        continue
      if (
        inArc(f.pos, f.yaw, other.pos, a.range, a.arc) &&
        this.visible(f.pos, other.pos) &&
        f.valid(other.id)
      ) {
        this.hit(f, other, a.damage, dir(heading(f.pos, other.pos)), a.knockback, a.sound, a.effect)
        if (a === attacks.swing && f.held && f.hit.size === 1 && --f.held.hp <= 0) {
          const prop = f.held
          prop.release()
          prop.body.setEnabled(false)
          f.slot = 1
          this.fx('break', other.pos)
        }
      }
    }
  }
}
