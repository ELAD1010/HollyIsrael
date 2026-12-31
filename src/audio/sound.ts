import { save } from '../core/save'
import { Vector3 as V, PerspectiveCamera } from 'three'
type Channel = 'music' | 'ambience' | 'effects' | 'voices'
export class Sound {
  ctx?: AudioContext
  gains = {} as Record<Channel, GainNode>
  noise?: AudioBuffer
  listener = new V()
  right = new V()
  lastMist = 0
  lastStep = 0
  async start(music = 'theme', ambience = 'pool') {
    if (this.ctx) {
      await this.ctx.resume()
      return
    }
    const ctx = (this.ctx = new AudioContext())
    const n = (this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate))
    const buf = n.getChannelData(0)
    for (let i = 0; i < buf.length; i++) buf[i] = Math.random() * 2 - 1
    for (const k of ['music', 'ambience', 'effects', 'voices'] as Channel[]) {
      const gain = (this.gains[k] = ctx.createGain())
      gain.connect(ctx.destination)
    }
    this.volumes()
    await Promise.all(
      (
        [
          ['music', music],
          ['ambience', ambience],
        ] as const
      ).map(async ([k, file]) => {
        const track = ctx.createBufferSource()
        track.buffer = await ctx.decodeAudioData(
          await (await fetch('./assets/audio/' + file + '.mp3')).arrayBuffer(),
        )
        track.loop = true
        track.connect(this.gains[k])
        track.start()
      }),
    )
  }
  volumes() {
    const s = save.settings
    if (this.ctx)
      for (const k of Object.keys(this.gains) as Channel[])
        this.gains[k].gain.setTargetAtTime(
          s.muted ? 0 : (s[k] / 100) * (k === 'ambience' ? 3.5 : k === 'music' ? 0.42 : 1),
          this.ctx.currentTime,
          0.03,
        )
  }
  camera(cam: PerspectiveCamera) {
    this.listener.copy(cam.position)
    this.right.setFromMatrixColumn(cam.matrixWorld, 0)
  }
  play(k: string, pos?: V) {
    const c = this.ctx
    if (!c || save.settings.muted) return
    const t = c.currentTime
    if (k === 'mist') {
      if (t - this.lastMist < 0.084) return
      this.lastMist = t
    }
    if (k === 'step') {
      if (t - this.lastStep < 0.255) return
      this.lastStep = t
    }
    if (k === 'quip') {
      // Short non-verbal cartoon chatter with a different inflection on each syllable.
      const pan = c.createStereoPanner()
      pan.connect(this.gains.voices)
      pan.pan.value = pos ? Math.max(-1, Math.min(1, pos.clone().sub(this.listener).dot(this.right) / 11)) : 0
      for (let i = 0; i < 4; i++) {
        const osc = c.createOscillator(),
          formant = c.createBiquadFilter(),
          gain = c.createGain(),
          begin = t + i * 0.121
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(119 + Math.random() * 74, begin)
        osc.frequency.exponentialRampToValueAtTime(i % 2 ? 109 : 203, begin + 0.11)
        formant.type = 'bandpass'
        formant.frequency.value = i % 2 ? 545 : 870
        formant.Q.value = 4
        gain.gain.setValueAtTime(0.001, begin)
        gain.gain.linearRampToValueAtTime(0.18, begin + 0.017)
        gain.gain.exponentialRampToValueAtTime(0.001, begin + 0.118)
        osc.connect(formant).connect(gain).connect(pan)
        osc.start(begin)
        osc.stop(begin + 0.12)
      }
      return
    }
    const effects: Record<string, number[]> = {
      hit: [167, 48, 0.12, 0.44, 950],
      slam: [134, 36, 0.235, 0.7, 600],
      block: [435, 114, 0.14, 0.24, 2200],
      whoosh: [0, 0, 0.18, 0.29, 1050],
      clack: [460, 119, 0.16, 0.36, 2610],
      break: [322, 69, 0.34, 0.34, 4350],
      mist: [0, 0, 0.179, 0.29, 6300],
      splash: [0, 0, 0.54, 0.45, 3300],
      step: [99, 50, 0.087, 0.13, 910],
      dodge: [0, 0, 0.23, 0.2, 1260],
      equip: [629, 279, 0.09, 0.12, 3550],
      wave: [323, 652, 0.37, 0.125, 0],
      alarm: [436, 150, 0.33, 0.2, 0],
      victory: [300, 928, 0.86, 0.17, 0],
      ko: [180, 46, 0.52, 0.26, 0],
      click: [580, 860, 0.097, 0.09, 0],
      refill: [602, 1190, 0.25, 0.13, 0],
      health: [409, 956, 0.32, 0.13, 0],
      combo: [546, 852, 0.14, 0.13, 0],
      blind: [257, 97, 0.28, 0.1, 0],
      hurt: [158, 77, 0.32, 0.105, 0],
    }
    if (!effects[k]) return
    const [f, end, len, amp, noise] = effects[k],
      voice = ['ko', 'hurt', 'blind'].includes(k)
    const offset = pos?.clone().sub(this.listener)
    const pan = c.createStereoPanner()
    pan.pan.value = offset ? Math.max(-1, Math.min(1, offset.dot(this.right) / 10)) : 0
    pan.connect(this.gains[voice ? 'voices' : 'effects'])
    const gain = c.createGain()
    gain.connect(pan)
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.linearRampToValueAtTime(amp / (offset ? Math.max(1, offset.length() * 0.1) : 1), t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    if (f) {
      const o = c.createOscillator()
      o.type = voice ? 'sawtooth' : k === 'clack' ? 'square' : 'triangle'
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(end, t + len)
      if (voice) {
        const filter = c.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = 510
        filter.Q.value = 2
        o.connect(filter).connect(gain)
      } else o.connect(gain)
      o.start()
      o.stop(t + len)
    }
    if (noise) {
      const n = c.createBufferSource(),
        filter = c.createBiquadFilter()
      n.buffer = this.noise!
      filter.type = 'bandpass'
      filter.frequency.value = noise
      n.connect(filter).connect(gain)
      n.start(t, Math.random() * 0.3, len)
    }
  }
}
