import type { Session } from '../src/levels/session'
import { heading } from '../src/combat/fighter'
import type { Action } from '../src/core/input'
export function pilot(s: Session) {
  const p = s.hero,
    dist = (q: typeof p.pos) => p.pos.distanceTo(q)
  const enemy = s.living.sort((a, b) => dist(a.pos) - dist(b.pos))[0]
  const obj =
    enemy ||
    s.pickups.find((x) => x.type === 'health' && p.hp < 100) ||
    s.pickups.find((x) => x.type === 'refill' && p.energy < 100)
  const target = obj?.pos ?? p.pos
  const face = heading(p.pos, target)
  const d = dist(target)
  const held = (key: Action) =>
    (key === 'forward' && d > (enemy ? 1.67 : 0.5)) ||
    (key === 'spray' &&
      d < 3.65 &&
      !!enemy &&
      enemy.blind <= 0 &&
      enemy.immune <= 0 &&
      p.energy > 1 &&
      !p.action)
  const pressed = (key: Action) =>
    !!enemy && d < 2.24 && key === (p.stamina > 25 ? 'heavy' : 'light') && !p.action
  return { held, pressed, face }
}
