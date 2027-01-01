import { Vector3 as V } from 'three'
import { words, type Key } from './lines'
import type { CinemaMission } from './mission'
import { VoiceTrack } from '../audio/voiceTrack'
import type { Sound } from '../audio/sound'
import { save } from '../core/save'

const movie = ['friday', 'chair', 'spot', 'jam', 'mine', 'milk', 'deed']
// Row positions of the speakers during the confrontation and fight.
const heckler: Partial<Record<Key, number>> = {
  talk: 4,
  buy: 2,
  take: 1,
  p1: 2,
  p2: 1,
  p3: 0,
  p4: 1,
  p5: 4,
  p6: 2,
  p7: 1,
  p8: 1,
  p9: 2,
}
export class HallSound {
  track: VoiceTrack<Key>
  background: VoiceTrack<string>
  room: ConvolverNode
  film: GainNode
  private stage: StereoPannerNode
  private reflections: GainNode
  private lastPan = 0
  private roomLevel = -1
  private inScene = false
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
    this.stage = c.createStereoPanner()
    this.stage.connect(sound.gains.voices)
    // Short, damped side-wall reflections stay on the voice volume control.
    this.reflections = c.createGain()
    const damp = c.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = 3900
    this.stage.connect(this.reflections).connect(damp)
    for (const [delay, side, amount] of [
      [0.022, -0.73, 0.13],
      [0.038, 0.68, 0.095],
      [0.061, -0.18, 0.052],
    ]) {
      const tap = c.createDelay(0.08),
        position = c.createStereoPanner(),
        gain = c.createGain()
      tap.delayTime.value = delay
      position.pan.value = side
      gain.gain.value = amount
      damp.connect(tap).connect(position).connect(gain).connect(sound.gains.voices)
    }
    this.track = new VoiceTrack<Key>(
      c,
      this.stage,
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
    // Hold the movie down across pauses between speakers so it never answers them.
    const speaking = this.track.active && save.settings.voices > 0
    const volume = this.inScene ? 0.032 : speaking ? 0.045 : 0.42
    this.film.gain.setTargetAtTime(volume, this.c.currentTime, this.inScene || speaking ? 0.032 : 0.45)
    this.sound.volumes()
  }
  sync(cue?: { id: Key }, paused = false, hall?: CinemaMission) {
    const scene = !!hall && (hall.cinematic || hall.battle) && save.settings.voices > 0
    if (scene !== this.inScene) {
      this.inScene = scene
      this.mix()
    }
    if (cue && hall) {
      const id = cue.id,
        role = words[id].role
      const index = heckler[id]
      const spectator = role === 'מהקהל' ? hall.audience.people[Number(id.slice(1)) || 0] : undefined
      const pos =
        index !== undefined
          ? hall.foes[index].pos
          : role === 'ליאור'
            ? hall.boss.pos
            : role === 'הסדרן'
              ? hall.usher
              : spectator?.pos
      // Follow camera turns while keeping dialogue near the centre on headphones.
      const pan = pos ? pos.clone().sub(this.sound.listener).normalize().dot(this.sound.right) * 0.46 : 0
      if (Math.abs(pan - this.lastPan) > 0.005) {
        this.stage.pan.setTargetAtTime(pan, this.c.currentTime, 0.05)
        this.lastPan = pan
      }
    }
    const level = paused || !cue ? 0 : words[cue.id].role === 'אתם' ? 0.24 : 1
    if (this.roomLevel !== level) {
      this.reflections.gain.setTargetAtTime(level, this.c.currentTime, 0.015)
      this.roomLevel = level
    }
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
      laugh: [4, 0.14, 210, 0.032],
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
        o.type = k === 'laugh' ? 'triangle' : 'sine'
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
