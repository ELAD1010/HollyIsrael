export type Phase<K extends string> = {
  objective: string
  enter?: () => void
  ready?: () => boolean
  tick?: (dt: number) => void
  complete?: () => boolean
  next?: K
  checkpoint?: boolean
  fail?: () => boolean
  cinematic?: boolean
}
export class Phases<K extends string> {
  time = 0
  current!: K
  constructor(
    public phases: Record<K, Phase<K>>,
    public save: (id: K) => void,
    public fail: () => void,
  ) {}
  get active() {
    return this.phases[this.current]
  }
  go(id: K) {
    const phase = this.phases[id]
    if (phase.ready && !phase.ready()) return
    this.current = id
    this.time = 0
    phase.enter?.()
    if (phase.checkpoint) this.save(id)
  }
  tick(dt: number) {
    const phase = this.active
    this.time += dt
    phase.tick?.(dt)
    if (this.active !== phase) return
    if (phase.fail?.()) {
      this.fail()
      return
    }
    if (phase.next && phase.complete?.()) this.go(phase.next)
  }
}
