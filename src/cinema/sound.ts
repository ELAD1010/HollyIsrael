import { Vector3 as V } from 'three'
import { words, type Key } from './lines'
import { VoiceTrack } from '../audio/voiceTrack'
import type { Sound } from '../audio/sound'
import { save } from '../core/save'

const movie = ['friday', 'chair', 'spot', 'jam', 'mine', 'milk', 'deed']
export class HallSound {
  track: VoiceTrack<Key>
  background: VoiceTrack<string>
  room: ConvolverNode
  film: GainNode
  rear: GainNode
  enabled = false
  constructor(
    private sound: Sound,
    private c: AudioContext,
  ) {
    this.room = c.createConvolver()
    const response = c.createBuffer(2, c.sampleRate * 1.28, c.sampleRate)
    for (let i = 0; i < 2; i++) {
      const a = response.getChannelData(i)
      for (let j = 0; j < a.length; j++) a[j] = (Math.random() - 0.5) * (1 - j / a.length) ** 4
    }
    this.room.buffer = response
    const wet = c.createGain()
    wet.gain.value = 0.123
    this.room.connect(wet).connect(sound.gains.effects)
    this.film = c.createGain()
    this.film.connect(sound.gains.ambience)
    this.rear = c.createGain()
    this.rear.connect(sound.gains.voices)
    this.track = new VoiceTrack<Key>(
      c,
      this.rear,
      () => this.mix(),
      './assets/cinema/',
      Object.keys(words) as Key[],
    )
    this.background = new VoiceTrack<string>(
      c,
      this.film,
      () => {},
      './assets/audio/parking/',
      movie.slice(4),
    )
  }
  async load() {
    await Promise.all([this.track.preload(), this.background.preload()])
    for (const id of movie.slice(0, 4)) {
      const b = this.track.clips.get(id as Key)
      if (b) this.background.clips.set(id, b)
    }
  }
  mix() {
    this.film.gain.setTargetAtTime(this.track.active ? 0.076 : 0.45, this.c.currentTime, 0.086)
    this.sound.volumes()
  }
  sync(cue?: { id: Key }, paused = false) {
    this.track.sync(cue, paused)
    this.background.sync(this.backgroundCue, paused)
  }
  private backgroundCue?: { id: string }
  stop() {
    this.backgroundCue = undefined
    this.sync()
    this.enabled = false
    this.mix()
  }
  effect(k: string, pos: V) {
    if (k.startsWith('film-')) {
      this.backgroundCue = { id: k.slice(5) }
      this.background.sync(this.backgroundCue)
      return true
    }
    const def: Record<string, number[]> = {
      ringtone: [6, 0.15, 786, 0.16],
      laugh: [8, 0.115, 198, 0.15],
      shutter: [2, 0.045, 4200, 0.14],
      ice: [4, 0.06, 1760, 0.12],
      crunch: [8, 0.032, 2600, 0.21],
      eat: [12, 0.076, 1600, 0.14],
      drink: [13, 0.065, 550, 0.086],
      clap: [98, 0.023, 1270, 0.19],
      rustle: [6, 0.044, 2400, 0.11],
      fold: [3, 0.085, 231, 0.13],
      boom: [1, 0.6, 61, 0.45],
      whisper: [5, 0.12, 2000, 0.04],
    }
    if (!def[k]) return false
    const c = this.c,
      [n, gap, hz, amp] = def[k]
    const source = c.createPanner()
    source.panningModel = 'HRTF'
    const d = pos.clone().sub(this.sound.listener)
    source.positionX.value = d.dot(this.sound.right) / 6
    source.positionZ.value = Math.sign(d.z * this.sound.right.x - d.x * this.sound.right.z || 1) * 0.8
    source.connect(this.sound.gains.effects)
    source.connect(this.room)
    for (let i = 0; i < n; i++) {
      const start = c.currentTime + i * gap,
        env = c.createGain(),
        filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = hz * (0.86 + Math.random() * 0.46)
      filter.Q.value = 0.91
      const length = k === 'clap' ? 0.084 : k === 'ringtone' ? 0.14 : k === 'laugh' ? 0.114 : gap * 1.94
      env.gain.setValueAtTime(0.0001, start)
      env.gain.linearRampToValueAtTime(amp, start + 0.007)
      env.gain.exponentialRampToValueAtTime(0.0001, start + length)
      filter.connect(env).connect(source)
      if (['ringtone', 'laugh', 'ice', 'boom'].includes(k)) {
        const o = c.createOscillator()
        o.type = k === 'laugh' ? 'sawtooth' : 'sine'
        o.frequency.setValueAtTime(hz * (i % 2 ? 1.32 : 1), start)
        o.frequency.exponentialRampToValueAtTime(
          hz * (k === 'laugh' ? 0.64 : k === 'boom' ? 0.44 : 1),
          start + length,
        )
        o.connect(filter)
        o.start(start)
        o.stop(start + length)
      } else {
        const node = c.createBufferSource()
        node.buffer = this.sound.noise!
        node.connect(filter)
        node.start(start, Math.random() * 0.52, length)
      }
    }
    return true
  }
}
