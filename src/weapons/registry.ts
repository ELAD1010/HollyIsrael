export type Category = 'unarmed' | 'melee' | 'ranged' | 'throwable' | 'environmental' | 'area' | 'control'
export type Attack = {
  damage: number
  range: number
  arc: number
  windup: number
  active: number
  recovery: number
  knockback: number
  cost: number
  animation: string
  sound: string
  effect: string
  multiHit?: number
}
export function strike(
  animation: string,
  damage: number,
  range: number,
  arc: number,
  windup: number,
  active: number,
  recovery: number,
  knockback: number,
  cost: number,
  sound = 'hit',
  effect = 'burst',
): Attack {
  return { animation, damage, range, arc, windup, active, recovery, knockback, cost, sound, effect }
}
export const knifeLight = strike('slash', 12, 2.04, 96, 0.55, 0.13, 0.48, 4, 0, 'clack')
export const knifeHeavy = strike('lunge', 22, 2.42, 92, 0.82, 0.17, 0.84, 9, 0, 'slam')
export const knifeRules = { light: 1.4, heavy: 2.5, resist: 0.16 }
// Player attacks use the action itself as the cooldown. Enemy knives retain their longer tells.
export const playerSlash = { ...knifeLight, windup: 0.155, active: 0.105, recovery: 0.22 }
export const playerLunge = { ...knifeHeavy, windup: 0.26, active: 0.14, recovery: 0.34 }
export const attacks = {
  left: strike('left', 19, 2.15, 125, 0.095, 0.08, 0.105, 2.4, 6),
  right: strike('right', 23, 2.2, 135, 0.11, 0.08, 0.11, 2.7, 6),
  upper: strike('upper', 39, 2.45, 145, 0.145, 0.105, 0.225, 10, 10, 'slam'),
  heavy: strike('heavy', 45, 2.55, 143, 0.23, 0.12, 0.27, 11, 15, 'slam'),
  swing: strike('melee', 35, 2.97, 160, 0.245, 0.15, 0.275, 8, 14, 'clack'),
  kick: strike('kick', 34, 2.75, 153, 0.185, 0.12, 0.24, 9, 12, 'slam'),
  jab: strike('right', 7, 1.87, 94, 0.42, 0.12, 0.46, 3, 0),
  boot: strike('kick', 10, 2.05, 106, 0.56, 0.13, 0.55, 6, 0),
  smash: strike('heavy', 17, 2.25, 125, 0.71, 0.16, 0.62, 10, 0, 'slam'),
}
export type Weapon = {
  id: string
  name: string
  category: Category
  attack: Attack
  cooldown: number
  durability: number
  model: string
  equipped: string
  projectile?: { speed: number; gravity: number; radius: number }
  collision: 'hit' | 'bounce' | 'burst'
  status?: { kind: 'blind' | 'stun'; duration: number }
  ai: boolean
}
export class WeaponRegistry {
  entries = new Map<string, Weapon>()
  add(w: Weapon) {
    if (this.entries.has(w.id)) throw Error('Duplicate ' + w.id)
    this.entries.set(w.id, w)
  }
  get(id: string) {
    const def = this.entries.get(id)
    if (!def) throw Error('Unknown weapon ' + id)
    return def
  }
}
export const registry = new WeaponRegistry()
export class WeaponFactory {
  static create(id: string) {
    const spec = registry.get(id)
    return { spec, uses: spec.durability, ready: 0 }
  }
  static fire(item: ReturnType<typeof WeaponFactory.create>, now: number, distance: number) {
    if (now < item.ready || item.uses <= 0 || distance > item.spec.attack.range) return null
    item.ready = now + item.spec.cooldown
    item.uses--
    const { projectile, attack, collision, status } = item.spec
    return {
      attack,
      collision,
      status,
      delay: distance / (projectile?.speed || Infinity),
      radius: projectile?.radius || 0,
    }
  }
}
export const spray = { range: 4, arc: 55, capacity: 100, cost: 25, duration: 3, immunity: 4 }
function add(
  id: string,
  name: string,
  category: Category,
  a: Attack,
  model: string,
  durability = Infinity,
  projectile?: Weapon['projectile'],
  collision: Weapon['collision'] = 'hit',
  status?: Weapon['status'],
  ai = false,
) {
  registry.add({
    id,
    name,
    category,
    attack: a,
    model,
    equipped: model,
    projectile,
    durability,
    collision,
    status,
    ai,
    cooldown: id === 'knife' ? knifeRules.light : a.windup + a.active + a.recovery,
  })
}
add('fists', 'אגרופים', 'unarmed', attacks.left, '')
add('kick', 'בעיטה', 'unarmed', attacks.kick, '')
add(
  'spray',
  'גז פלפל',
  'control',
  strike('spray', 0, spray.range, spray.arc, 0, 0.1, 0, 2, 0, 'hiss', 'mist'),
  'spray',
  100,
  undefined,
  'hit',
  { kind: 'blind', duration: spray.duration },
)
export const propData = {
  knife: ['סכין משחק', 0.42, 0.046, 0.206, 0.17, 12, 16],
  cart: ['עגלת קניות', 14, 0.59, 0.47, 0.2, 54, 5],
  basket: ['סל קניות', 1, 0.2, 0.25, 0.23, 20, 3],
  crate: ['ארגז', 2, 0.19, 0.27, 0.23, 28, 3],
  barrier: ['מחסום', 8, 0.49, 0.54, 0.17, 42, 4],
  box: ['קרטון', 1.2, 0.3, 0.32, 0.27, 17, 2],
  scooter: ['קטנוע', 40, 0.73, 0.59, 0.14, 52, 6],
  cone: ['קונוס', 1, 0.34, 0.2, 0.36, 18, 3],
  chair: ['כיסא', 4, 0.5, 0.32, 0.3, 44, 3],
  table: ['שולחן', 9, 0.4, 0.58, 0.19, 59, 3],
  ball: ['כדור', 0.58, 0.31, 0.307, 0.86, 11, 20],
  ring: ['גלגל', 1.5, 0.13, 0.47, 0.69, 16, 8],
  bin: ['פח', 6, 0.45, 0.27, 0.32, 37, 5],
  bottle: ['בקבוק', 0.44, 0.17, 0.06, 0.46, 14, 1],
} as const
export type Kind = keyof typeof propData
for (const id of Object.keys(propData) as Kind[]) {
  if (id === 'knife') continue
  const [name, , , , , damage, hp] = propData[id]
  add(
    id,
    name,
    'environmental',
    strike('throw', damage, 19, 66, 0.32, 0.07, 0.32, 9, 9, 'clack', 'burst'),
    id,
    hp,
    { speed: 16, gravity: 15, radius: 0 },
    'bounce',
    undefined,
    ['chair', 'table', 'bottle'].includes(id),
  )
}
// Development loadouts use existing pickup proxies. No spawns in Holon.
add('stick', 'מקל', 'melee', strike('melee', 26, 3, 125, 0.23, 0.15, 0.3, 6, 9), 'bottle', 10)
add('knife', 'סכין צעצוע', 'melee', knifeLight, 'knife', 16)
add('pistol', 'אקדח קצף', 'ranged', strike('spray', 12, 20, 6, 0.1, 0.1, 0.3, 2, 2), 'spray', 12, {
  speed: 28,
  gravity: 0,
  radius: 0,
})
add(
  'grenade',
  'רימון מים',
  'area',
  strike('throw', 20, 12, 360, 0.38, 0.1, 0.54, 8, 12),
  'ball',
  1,
  { speed: 10, gravity: 15, radius: 3 },
  'burst',
  { kind: 'stun', duration: 1 },
)
add('water', 'פצצת מים', 'throwable', strike('throw', 16, 15, 90, 0.2, 0.1, 0.3, 5, 5), 'ball', 1, {
  speed: 14,
  gravity: 15,
  radius: 0,
})
