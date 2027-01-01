import type { Rect, Solid } from '../physics/world'
import type { Placement } from '../physics/props'
import type { Session } from './session'
import type { Role } from '../combat/fighter'
export type Point = [number, number, number]
export type Landmark = { kind: string; at: Point; yaw: number; scale: number }
export type ShotTrigger = (s: Session, dt: number, time: number, u: number, shot: Shot) => void
export type Shot = {
  time: number
  from: Point
  to: Point
  look: Point
  end: Point
  fov: [number, number]
  title: string
  event?: string
}
export type LevelDefinition = {
  id: string
  name: string
  city: string
  location: string
  event: string
  description: string
  objective: string
  bounds: Rect
  pools: Rect[]
  solids: Solid[]
  landmarks: Landmark[]
  objects: Placement[]
  spawn: Point
  gates: Point[]
  refills: Point[]
  waves: { label: string; roles: Role[] }[]
  recovery: number
  slots: number
  friendlyFire: boolean
  weapons: string[]
  environment: string
  triggers: Record<string, ShotTrigger>
  shots: Shot[]
  lighting: { sun: number; sky: number }
  audio: { music: string; ambient: string }
  finish: 'clear' | 'mission' | 'cinema'
  reward: number
  next?: string
}
