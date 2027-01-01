import { lines, type LineId } from '../missions/dialogue'

// Follow the visible subtitle once per rendered frame. A cinematic skip advances
// hundreds of simulation ticks, but should never start any of the skipped lines.
export class VoiceTrack<K extends string = LineId> {
  readonly clips = new Map<K, AudioBuffer>()
  private cue?: { id: K }
  private playing?: { node: AudioBufferSourceNode; fade: GainNode; start: number }
  private offset = 0
  private paused = false
  constructor(
    private context: AudioContext,
    private output: AudioNode,
    private updateMix: () => void,
    private folder = './assets/audio/parking/',
    private ids = Object.keys(lines) as K[],
  ) {}

  async preload() {
    await Promise.all(
      this.ids.map(async (id) => {
        if (this.clips.has(id)) return
        try {
          const response = await fetch(this.folder + id + '.mp3', {
            signal: AbortSignal.timeout(8000),
          })
          if (!response.ok) throw new Error(String(response.status))
          this.clips.set(id, await this.context.decodeAudioData(await response.arrayBuffer()))
        } catch (error) {
          // A missing or corrupt line must not block gameplay. Keep its subtitle.
          console.warn('Missing dialogue recording', id, error)
        }
      }),
    )
  }
  get active() {
    return !!this.playing
  }
  sync(cue?: { id: K }, paused = false) {
    if (cue === this.cue && paused === this.paused) return
    const ctx = this.context,
      now = ctx.currentTime
    const prev = this.playing
    if (prev) {
      this.offset += now - prev.start
      prev.fade.gain.setTargetAtTime(0, now, 0.004)
      prev.node.stop(now + 0.02)
      this.playing = undefined
    }
    if (this.cue !== cue) this.offset = 0
    this.cue = cue
    this.paused = paused
    const clip = cue && this.clips.get(cue.id)
    if (clip && !paused && this.offset < clip.duration) {
      const node = ctx.createBufferSource()
      const fade = ctx.createGain()
      node.buffer = clip
      fade.gain.setValueAtTime(0, now)
      fade.gain.linearRampToValueAtTime(1, now + 0.009)
      node.connect(fade).connect(this.output)
      node.onended = () => {
        node.disconnect()
        fade.disconnect()
        if (node !== this.playing?.node) return
        this.playing = undefined
        this.offset = clip.duration
        this.updateMix()
      }
      this.playing = { node, fade, start: now }
      node.start(now, this.offset)
    }
    this.updateMix()
  }
}
