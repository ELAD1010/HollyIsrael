import type { LevelDefinition } from './definition'
import type { Solid } from '../physics/world'
import type { Model } from '../vehicles/vehicle'
import { models } from '../vehicles/vehicle'

export const parked: [Model, number, number, number][] = []
export const buildings: Solid[] = [],
  furniture: Solid[] = [],
  sidewalks: Solid[] = []
for (const s of [-1, 1]) {
  for (const z of [-50, -43, -36, -29, -22, 22, 29, 36, 43, 50]) {
    const list: Model[] = ['van', 'cross', 'family', 'sport', 'hatch']
    parked.push([list[(Math.abs(z) + (s + 1)) % 5], 7.2 * s, z, s === 1 ? Math.PI : 0])
  }
  if (s < 0) for (const z of [-6, 1, 7]) parked.push([z === 1 ? 'van' : 'family', -7.2, z, 0])
  for (const z of [-52, -39, -26, 0, 26, 39, 52]) {
    buildings.push([s * 26, z, 19, z ? 12.7 : 16.6, 22])
  }
  for (const z of [-36, 36, 0]) {
    const d = z ? 34 : 18
    sidewalks.push([s * 12.75, z, 7.5, d, 1])
  }
  for (const z of [-46, -28, -7, 7, 28, 46]) furniture.push([s * 10, z, 0.62, 0.62, 5])
  for (const z of [-46, -28, -7, 7, 28, 46]) furniture.push([s * 14.7, z, 1.4, 1.4, 6.4])
  furniture.push(
    [s * 11.76, 24, 2.86, 1.12, 1.42],
    [s * 11.75, -3, 1.34, 2.21, 1.28],
    [s * 13.74, s * 32, 0.19, 4.11, 2.75],
  )
  for (const z of [-32, 3, 32]) furniture.push([s * 13, z, 0.81, 2.5, 0.92])
}
for (let i = 0; i < 6; i++) parked.push([i % 2 ? 'cross' : 'hatch', -21 - i * 3.15, 10.97, Math.PI])
export const parking: LevelDefinition = {
  id: 'holon_parking_conflict',
  city: 'חולון',
  location: 'המרכז המסחרי',
  name: 'מלחמת החניות',
  event: 'מלחמת החניות',
  description:
    'אחרי עשרים דקות של חיפושים, סוף סוף מצאת חניה. לצערך, מישהו אחר היה בטוח שהיא שלו. מה שהתחיל בוויכוח קטן עומד להפוך לבלגן גדול.',
  objective: 'מצאו מקום חניה פנוי',
  environment: 'street',
  finish: 'mission',
  bounds: [0, 0, 78, 106],
  pools: [],
  landmarks: [],
  solids: [...buildings, ...furniture, ...parked.map(([m, x, z]): Solid => [x, z, ...models[m]])],
  objects: [
    ['cart', 11.8, 2],
    ['basket', 12, -5],
    ['barrier', -10, 9],
    ['bin', 10.2, 4],
    ['bin', -10.8, -4],
    ['scooter', -11.3, 3, 0.3],
    ['scooter', 10.9, 22],
    ['crate', -4.8, 5],
    ['barrier', 12, -8],
    ['table', 13.6, -4],
    ['chair', 12.5, -3.7],
    ['chair', 14.6, -4, Math.PI],
    ['box', -4, -5],
    ['box', -3.3, -5],
    ['box', -3.8, -5.7],
    ['cone', -4, 8],
    ['cone', -4, 10],
    ['cone', 6, -8],
    ['crate', 2, -10],
    ['basket', -10, -8],
  ],
  spawn: [3, 0, 41],
  gates: [],
  refills: [
    [10, 0, -3],
    [-10, 0, 1],
    [1, 0, 8],
  ],
  waves: [{ label: 'מלחמת החניות', roles: [] }],
  slots: 2,
  recovery: 4,
  friendlyFire: false,
  weapons: ['knife', 'spray', 'fists'],
  triggers: {},
  shots: [],
  lighting: { sun: 2.45, sky: 1.64 },
  audio: { music: 'theme', ambient: 'pool' },
  reward: 2800,
}
