import { MathUtils as M } from 'three'
import type { LevelDefinition } from '../levels/definition'
export const cinema: LevelDefinition = {
  id: 'cinema_city_chaos',
  name: 'שקט, מתחיל הסרט!',
  city: 'ראשון לציון',
  event: 'שקט, מתחיל הסרט!',
  location: 'סינמה סיטי',
  description:
    'אחרי יום ארוך של החזרת הסדר למדינה, כל מה שרצית זה לשבת בשקט ולראות סרט. אבל לחבורה שיושבת מאחוריך היו תוכניות אחרות.',
  objective: 'אולם 7',
  environment: 'cinema',
  finish: 'cinema',
  bounds: [0, 8, 26, 38],
  solids: [],
  landmarks: [],
  pools: [],
  spawn: [0, 0, 0],
  objects: [],
  refills: [],
  gates: [],
  shots: [],
  triggers: {},
  weapons: [],
  waves: [],
  recovery: 0,
  slots: 1,
  friendlyFire: false,
  lighting: { sun: 1, sky: 1 },
  audio: { music: 'theme', ambient: 'pool' },
  reward: 3500,
}
export class MovieTimeline {
  time = 0
  credits = -1
  get t() {
    return this.time % 36
  }
  get beat() {
    const t = this.t
    if (this.credits >= 0) return 'ending'
    if ([6.4, 12, 17.6, 21].some((at) => t >= at && t < at + 0.22)) return 'flash'
    if (t < 3.5 || (t > 25 && t < 32)) return 'quiet'
    if (t >= 32) return 'dark'
    if ((t >= 3.5 && t < 6.4) || t > 21) return 'comedy'
    if ((t >= 6.4 && t < 12) || t > 15) return 'action'
    return 'bright'
  }
  get color() {
    return this.credits >= 0
      ? 0xbac9ff
      : this.t < 12
        ? 0x72caff
        : this.t < 21
          ? 0xff9053
          : this.t < 32
            ? 0xffc085
            : 0x6461cc
  }
  get caption() {
    const t = this.t
    if (this.credits >= 0) return this.credits < 2.25 ? 'הסוף' : 'הפקק האחרון'
    return t < 3.5
      ? 'ימית 2000  •  יום שישי'
      : t < 6.4
        ? 'מהומת הכיסאות'
        : t < 12
          ? 'מי שמר לי מקום?!'
          : t < 15
            ? 'מלחמת החניות  •  חולון'
            : t < 19
              ? 'עוד עשר דקות שבת!'
              : t < 21
                ? ''
                : t < 25.6
                  ? 'זאת החניה שלי!'
                  : t < 29.3
                    ? 'יש עליה את השם שלך בטאבו?'
                    : t < 32
                      ? 'רק רציתי לקנות חלב.'
                      : 'הפקק האחרון'
  }
  tick(dt: number) {
    this.time += dt
    if (this.credits >= 0) this.credits += dt
  }
}
export const filmEvents = [
  [3.21, 'friday'],
  [8.48, 'chair'],
  [12.2, 'spot'],
  [22.3, 'mine'],
  [25.65, 'deed'],
  [29.38, 'milk'],
  [32, 'jam'],
] as const

export const projection = {
  width: 18.95,
  height: 9.16,
  y: 5.88,
  z: -7.68,
  curve: 0.011,
  get edgeZ() {
    return this.z + this.curve * (this.width / 2) ** 2
  },
}

export class MovieScreenSystem {
  video = document.createElement('video')
  surface = document.createElement('canvas')
  ctx = this.surface.getContext('2d')!
  private last = -1
  private blocked = false
  private intro = true
  constructor() {
    const v = this.video
    v.onseeked = v.onloadeddata = () => {
      this.last = -1
    }
    v.loop = true
    v.muted = true
    v.playsInline = true
    v.src = './assets/cinema/feature.mp4'
    v.preload = 'auto'
  }
  paint(movie: MovieTimeline, playing: boolean, q: number, reduce: boolean, intro: boolean) {
    if (this.intro !== intro) {
      this.intro = intro
      this.last = -1
    }
    const v = this.video,
      t = movie.t,
      w = [480, 720, 960][q] ?? 960
    if (this.surface.width !== w) {
      this.surface.width = w
      this.surface.height = (w * 9) / 16
      this.last = -1
    }
    if (!playing || movie.credits >= 0) {
      if (!v.paused) v.pause()
    } else if (v.paused && !this.blocked) {
      this.blocked = true
      void v
        .play()
        .finally(() => (this.blocked = false))
        .catch(() => {})
    }
    if (movie.credits < 0 && v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - t) > 0.24)
      v.currentTime = t
    if (this.last >= 0 && Math.abs(this.last - movie.time) < 1 / 30) return false
    this.last = movie.time
    const c = this.ctx
    c.save()
    c.scale(w / 960, w / 960)
    c.fillStyle = '#080a1b'
    c.fillRect(0, 0, 960, 540)
    const text = (s: string, y: number, size: number, ink = '#fff') => {
      c.fillStyle = ink
      c.font = '900 ' + size + 'px "Rubik Variable",Arial'
      c.textAlign = 'center'
      c.direction = 'rtl'
      c.shadowColor = '#030417'
      c.shadowBlur = 7
      c.fillText(s, 480, y, 920)
      c.shadowBlur = 0
    }
    if (movie.credits >= 0) {
      text(movie.caption, 245, 105, '#ffca50')
      if (movie.credits > 2.25) {
        c.beginPath()
        c.rect(0, 270, 960, 270)
        c.clip()
        ;[
          'בתפקיד עצמו     האיש שרק רצה חלב',
          'פעלולים     כיסא פלסטיק',
          'חניה     בתשלום בלבד',
          'צילום     הצופה משורה תשע',
          'צולם בחולון ללא מקום חניה',
        ].forEach((s, i) => text(s, 413 + i * 83 - (movie.credits - 2.25) * 78, 39))
      }
    } else {
      if (v.readyState >= 2) c.drawImage(v, 0, 0, 960, 540)
      if (intro || t >= 32 || v.readyState < 2) {
        c.fillStyle = '#050e2dda'
        c.fillRect(0, 0, 960, 540)
        text('הפקק האחרון', 282, 94, '#ffc53c')
        text('בהשראת פקקים אמיתיים', 351, 34)
      } else {
        c.fillStyle = '#080d24'
        c.fillRect(0, 0, 960, 35)
        c.fillRect(0, 469, 960, 71)
        text(movie.caption, 519, 44, t < 6.4 || (t > 12 && t < 15) ? '#ffda60' : '#fff')
        if (!reduce && movie.beat === 'flash') {
          c.globalAlpha = 0.33
          c.fillStyle = '#ffdeb3'
          c.fillRect(0, 0, 960, 540)
        }
      }
    }
    c.restore()
    return true
  }
  dispose() {
    this.video.pause()
    this.video.removeAttribute('src')
    this.video.load()
  }
}
