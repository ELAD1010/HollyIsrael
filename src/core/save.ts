import type { Checkpoint } from '../missions/checkpoint'
import { defaults } from './input'
const key = 'oseem.save.v1'
export function loadSave() {
  const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const base = {
    version: 1,
    theater: undefined as import('../cinema/mission').TheaterSave | undefined,
    checkpoint: undefined as Checkpoint | undefined,
    results: {} as Record<string, Record<string, number>>,
    stars: {} as Record<string, number>,
    best: {} as Record<string, number>,
    settings: {
      quality: mobile ? 1 : 2,
      reducedFlash: 0,
      catchScale: 1,
      audience: mobile ? 60 : 80,
      filmQuality: mobile ? 1 : 2,
      particles: 160,
      light: 1,
      liquid: 1,
      post: 1,
      sensitivity: 1,
      touchOpacity: 74,
      distance: 5.6,
      music: 33,
      effects: 65,
      ambience: 60,
      voices: 60,
      muted: false,
    },
    keys: { ...defaults },
  }
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null')
    if (s?.version === 1) {
      base.theater = s.theater
      base.checkpoint = s.checkpoint
      Object.assign(base.results, s.results)
      Object.assign(base.settings, s.settings)
      Object.assign(base.keys, s.keys)
      Object.assign(base.stars, s.stars)
      Object.assign(base.best, s.best)
    }
  } catch {}
  return base
}
export const save = loadSave()
export function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(save))
  } catch {}
}
export function record(id: string, stars: number, score: number) {
  save.stars[id] = Math.max(stars, save.stars[id] || 0)
  save.best[id] = Math.max(score, save.best[id] || 0)
  persist()
}
