import { heading } from '../src/combat/fighter'
import type { Session } from '../src/levels/session'
import type { Action } from '../src/core/input'
import { pilot } from './pilot'
export function parkingPilot(s: Session, frame: number) {
  const m = s.mission!
  if (m.searching) {
    const held = (k: Action) =>
      frame < 137
        ? k === 'forward'
        : frame < 346
          ? k === 'jump'
          : frame < 392
            ? k === 'forward' || k === 'right'
            : frame < 507
              ? k === 'forward'
              : k === 'jump'
    return { held, pressed: () => false, face: Math.PI }
  }
  if (m.phase === 'chase') {
    const c = m.black
    const evade = m.attacker?.state === 'VehicleAttack' && c.pos.distanceTo(s.hero.pos) < 8
    return {
      held: (k: Action) => k === 'right' && evade,
      pressed: (k: Action) => k === 'dodge' && evade && !s.hero.action,
      face: heading(s.hero.pos, c.pos),
    }
  }
  return pilot(s)
}
