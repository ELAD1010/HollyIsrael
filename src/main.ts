import { cinema } from './cinema/timeline'
import './ui/style.css'
import './ui/hud.css'
import './ui/street.css'
import { TouchControls } from './ui/touch'
import './ui/touch.css'
import R from '@dimforge/rapier3d-compat'
import { loop } from './core/loop'
import { Input, defaults, type Action } from './core/input'
import { save, persist, record } from './core/save'
import { Assets } from './rendering/assets'
import { Stage } from './rendering/stage'
import { Timeline } from './rendering/cinema'
import { Session } from './levels/session'
import { restore } from './missions/checkpoint'
import { parking } from './levels/parking'
import { yamit, LevelRegistry } from './levels/yamit'
import { HUD } from './ui/hud'
import * as menus from './ui/menu'
import { Sound } from './audio/sound'
import type { Feedback } from './combat/fighter'
type Mode = 'home' | 'loading' | 'intro' | 'play' | 'pause' | 'end'
const { ui } = menus
export class Game {
  assets = new Assets()
  stage = new Stage(document.querySelector('canvas')!, this.assets)
  input = new Input(this.stage.canvas, save.keys, (k) => this.key(k))
  hud = new HUD()
  sound = new Sound()
  level = yamit
  ready = Promise.all([R.init(), this.assets.load(), document.fonts.ready])
  mode: Mode = 'home'
  touch = new TouchControls(this)
  screen = 'home'
  s?: Session
  cinema?: Timeline
  time = 0
  slow = 1
  debug?: { toggle(): void; update(dt: number): void; open: boolean }
  fx: Feedback = (k, p, n) => {
    if (this.s?.mission && k === 'impact') {
      this.stage.follow.shake = 0.39
      this.s.mission.slowed = 0.31
    }
    if (this.s && k === 'avoided') this.s.stats.avoided++
    if (k === 'wave' && this.s) this.hud.notify(this.level.waves[n!].label)
    if (k === 'slam' || k === 'hurt') this.stage.follow.shake = k === 'slam' ? 0.113 : 0.068
    this.hud.fx(k, p, n)
    if (k === 'mist' && this.s) {
      const can = this.stage.actors.get(this.s.hero)?.can
      if (can?.visible) this.stage.effects.emit(k, can.localToWorld(p.clone().set(0, 0.16, 0)), n)
    } else this.stage.effects.emit(k, p, n)
    this.sound.play(k, p)
  }
  constructor() {
    this.home()
    ui.addEventListener('click', (e) => {
      const id = (e.target as Element).closest('button')?.dataset.do
      if (id) {
        this.audio()
        this.sound.play('click')
        this.do(id)
      }
    })
    ui.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement,
        k = target.dataset.set as Exclude<keyof typeof save.settings, 'muted'>
      if (!k) return
      save.settings[k] = +target.value
      if (target.nextElementSibling) target.nextElementSibling.textContent = target.value
      if (k === 'quality') this.stage.resize()
      if (k === 'distance') this.stage.follow.distance = +target.value
      this.sound.volumes()
      persist()
    })
    addEventListener('blur', () => {
      if (this.mode === 'play' && !this.debug?.open) this.pause()
    })
    document.addEventListener('pointerlockchange', () => {
      if (!this.touch.enabled && !document.pointerLockElement && this.mode === 'play' && !this.debug?.open)
        this.pause()
    })
    document.addEventListener('fullscreenchange', menus.utilities)
    loop(
      (dt) => this.step(dt * this.slow),
      (dt) => this.render(dt),
    )
    if (import.meta.env.DEV) import('./debug').then((m) => (this.debug = m.panel(this)))
  }
  audio() {
    void this.sound.start(this.level.audio.music, this.level.audio.ambient).catch(console.warn)
  }
  key(code: string) {
    if (this.input.capture) {
      const a = this.input.capture
      if (code !== 'Escape' && !['F3', 'MetaLeft', 'MetaRight'].includes(code)) {
        const swap = (Object.keys(save.keys) as Action[]).find((k) => save.keys[k] === code)
        if (swap) save.keys[swap] = save.keys[a]
        save.keys[a] = code
        persist()
      }
      this.input.capture = undefined
      menus.keys()
      return
    }
    if (code === 'F3' && this.debug) {
      this.debug.toggle()
      return
    }
    if (this.mode === 'intro' && (code === 'Space' || code === 'Enter')) {
      this.finishIntro()
      return
    }
    if (this.mode === 'play' && (code === save.keys.pause || code === 'Escape')) {
      this.pause()
      return
    }
    if (code === 'Escape' && ['pause', 'home'].includes(this.mode)) {
      if (this.screen === 'pause') this.resume()
      else this.do('back')
      return
    }
    if (['home', 'pause', 'end'].includes(this.mode)) {
      if (document.activeElement?.matches('input,select')) return
      if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        const buttons = Array.from(
          ui.querySelectorAll<HTMLButtonElement>(
            'nav button:enabled,.binds button:enabled,.stages button:enabled,article .choice:enabled,.reset',
          ),
        )
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const next = code === 'ArrowDown' || code === 'ArrowLeft'
        buttons[
          index < 0
            ? next
              ? 0
              : buttons.length - 1
            : (index + (next ? 1 : -1) + buttons.length) % buttons.length
        ]?.focus()
      }
      if (code === 'Enter' && document.activeElement === document.body && this.screen === 'home') {
        this.audio()
        this.start()
      }
    }
  }
  do(k: string) {
    switch (k) {
      case 'sound':
        save.settings.muted = !save.settings.muted
        this.sound.volumes()
        persist()
        menus.utilities()
        return
      case 'full':
        void (
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        ).catch(() => {})
        return
      case 'selectCinema':
      case 'cinemaCheckpoint':
        if (!save.stars[parking.id]) return
        this.level = cinema
        if (k === 'cinemaCheckpoint') void this.start(true, true)
        else menus.levels(cinema)
        return
      case 'selectPark':
      case 'selectStreet':
        if (k === 'selectStreet' && !save.stars[yamit.id]) return
        this.level = k === 'selectStreet' ? parking : yamit
        menus.levels(this.level)
        return
      case 'checkpoint':
        if (save.stars[yamit.id] && save.checkpoint) {
          this.level = parking
          void this.start(true, true)
        }
        return
      case 'start':
      case 'restart':
        void this.start(
          k === 'restart',
          k === 'restart' &&
            this.s?.ended !== 'win' &&
            !!(this.s?.mission?.checkpoint || this.s?.theater?.checkpoint),
        )
        return
      case 'continue':
        if (this.level.next && LevelRegistry.has(this.level.next)) {
          this.level = LevelRegistry.get(this.level.next)!
          this.start()
        } else this.home()
        return
      case 'home':
        this.home()
        return
      case 'resume':
        this.resume()
        return
      case 'back':
        this.input.capture = undefined
        if (this.mode === 'pause') this.pause()
        else this.home()
        return
      case 'defaults':
        Object.assign(save.keys, defaults)
        persist()
        menus.keys()
        return
      case 'levels':
        menus.levels(this.level)
        break
      case 'settings':
        menus.settings()
        break
      case 'keys':
        menus.keys()
        break
      case 'about':
        menus.about()
        break
      default:
        if (k.startsWith('key-')) {
          this.input.capture = k.slice(4) as Action
          menus.keys(this.input.capture)
        }
        return
    }
    this.screen = k
  }
  modeTo(mode: Mode) {
    this.mode = mode
    if (mode === 'pause') this.sound.hall?.sync(this.s?.theater?.dialogue.cue, true)
    if (['loading', 'home', 'end'].includes(mode)) this.sound.hall?.stop()
    if (mode !== 'play')
      this.sound.speech?.sync(mode === 'pause' ? this.s?.mission?.dialogue.cue : undefined, mode === 'pause')
    this.screen = mode
    this.touch.reset()
    this.input.reset()
    this.input.active = mode === 'play'
    if (['home', 'pause', 'end'].includes(mode)) document.exitPointerLock?.()
  }
  home() {
    document.title = 'עושים פה סדר'
    this.level = yamit
    this.modeTo('home')
    this.hud.clear()
    this.sound.engine(false)
    this.stage.clear()
    this.s?.dispose()
    this.s = undefined
    this.cinema = undefined
    document.body.className = 'title'
    menus.home()
  }
  async start(skip = false, resume = false) {
    this.modeTo('loading')
    this.input.lock()
    ui.className = 'shade'
    ui.innerHTML =
      '<div id="pop">' +
      (this.level === cinema
        ? 'מחשיכים את האולם…'
        : this.level === parking
          ? 'מגיעים למרכז…'
          : 'מכינים את הבריכה…') +
      '</div>'
    try {
      await this.ready
      if (this.level === cinema) await Promise.all([this.assets.loadStreet(), this.sound.enterHall()])
      if (this.level === parking) await Promise.all([this.assets.loadStreet(), this.sound.speech?.preload()])
      this.s?.dispose()
      this.s = new Session(this.level, this.fx)
      if (this.s.mission && resume && save.checkpoint) restore(this.s.mission, save.checkpoint)
      if (this.s.theater && resume && save.theater) this.s.theater.restore(save.theater)
      this.stage.load(this.s)
      document.body.className = ''
      ui.className = ''
      ui.innerHTML = ''
      if (this.s.theater) {
        document.title = 'עושים פה סדר · אולם 7 · elevenlabs.io'
        this.cinema = undefined
        this.modeTo('play')
        this.hud.show(this.s)
        if (skip && !this.s.theater.checkpoint) this.s.theater.skip()
        return
      }
      if (this.s.mission) {
        document.title = 'עושים פה סדר · מלחמת החניות · elevenlabs.io'
        this.cinema = undefined
        this.modeTo('play')
        this.hud.show(this.s)
        if (skip && !this.s.mission.checkpoint) this.s.mission.skip()
        return
      }
      this.cinema = new Timeline(this.s, this.stage.cam)
      this.hud.intro()
      this.modeTo('intro')
      if (skip) this.finishIntro()
    } catch (error) {
      document.exitPointerLock?.()
      console.error(error)
      ui.innerHTML = '<section class="panel">טעינת המשחק נכשלה. רעננו את הדף.</section>'
    }
  }
  finishIntro() {
    this.modeTo('play')
    this.hud.show(this.s!)
    this.cinema?.finish()
    this.cinema = undefined
    this.stage.follow.update(1 / 60, this.s!.hero, this.s!.enemies, this.input, this.s!.world, true)
  }
  pause() {
    this.modeTo('pause')
    menus.pause(!!(this.s?.mission?.checkpoint || this.s?.theater?.checkpoint))
  }
  resume() {
    this.modeTo('play')
    ui.className = ''
    ui.innerHTML = ''
    this.input.lock()
  }
  step(dt: number) {
    const s = this.s
    if (this.mode === 'intro' && this.cinema) {
      if (this.cinema.tick(dt)) this.finishIntro()
      return
    }
    if (!s || this.mode !== 'play') return
    this.input.keyboardLook(dt)
    const f = this.stage.follow
    const m = s.mission,
      cam = this.stage.cam
    const snap = m?.resetCamera
    if (m) {
      if (snap) {
        f.yaw = m.focusYaw
        f.lock = undefined
        f.pitch = 0.32
        m.resetCamera = false
      }
      if (m.slowed > 0) {
        m.slowed -= dt
        dt *= 0.32
      }
    }
    if (!s.theater && (!m || (m.mode === 'foot' && m.phase !== 'arrival')))
      f.update(dt, s.hero, s.living, this.input, s.world, snap)
    if (!f.free) s.step(dt, this.input, f.yaw, f.lock)
    if (m) {
      if (m.checkpoint && save.checkpoint !== m.checkpoint) {
        save.checkpoint = m.checkpoint
        persist()
      }
      if (m.scene) {
        cam.position.copy(m.film.eye)
        cam.lookAt(m.film.aim)
        cam.fov = m.film.fov
        cam.updateProjectionMatrix()
      } else if (m.phase === 'arrival') {
        const t = m.phases.time
        if (t < 1.6) {
          cam.position.set(m.boss.pos.x - 2.2, 2.2, m.boss.pos.z + 2.5)
          cam.lookAt(m.boss.pos.clone().setY(1.34))
        } else {
          const c = m.arrivals[t < 4.5 ? 0 : 1]
          cam.position.copy(c.local(4.7, 6, 2.89))
          cam.lookAt(c.pos.clone().setY(0.92))
        }
      } else if (m.mode === 'vehicle' || m.mode === 'transfer')
        m.camera.update(cam, m.player, this.input, s.world, dt, snap, m.fleet, m.mode === 'transfer')
    }
    if (s.theater?.checkpoint && save.theater !== s.theater.checkpoint) {
      save.theater = s.theater.checkpoint
      persist()
    }
    this.input.flush()
    if (s.ended) {
      this.modeTo('end')
      if (s.ended === 'win') {
        if (m) {
          save.results[s.level.id] = {
            ...s.stats,
            health: s.hero.hp,
            accuracy: m.bay.accuracy,
            stars: s.rating,
          }
          save.checkpoint = undefined
        }
        if (s.theater) {
          save.results[s.level.id] = {
            ...s.theater.stats,
            health: s.hero.hp,
            stars: s.rating,
            achievement: +(s.rating === 3),
          }
          save.theater = undefined
        }
        record(s.level.id, s.rating, s.stats.score)
      }
      this.hud.clear()
      menus.results(s)
    }
  }
  render(dt: number) {
    this.touch.update()
    if (this.mode !== 'pause' && this.mode !== 'end') this.time += dt * this.slow
    if (this.mode === 'home' || this.mode === 'loading') this.stage.title(this.time)
    else if (this.s) {
      const frame = ['play', 'intro'].includes(this.mode) ? dt * this.slow : 0
      this.stage.render(this.s, frame, this.time)
      this.sound.camera(this.stage.cam)
      if (this.s.theater && this.mode === 'play')
        this.sound.hall?.sync(this.s.theater.dialogue.cue, false, this.s.theater)
      const m = this.s.mission
      if (this.mode === 'play') this.sound.speech?.sync(m?.dialogue.cue)
      const car = m?.fleet.cars
        .filter((c) => c.engine && !c.hidden)
        .sort(
          (a, b) =>
            a.pos.distanceToSquared(this.stage.cam.position) -
            b.pos.distanceToSquared(this.stage.cam.position),
        )[0]
      this.sound.engine(!!m, car?.speed, this.mode === 'play' ? car?.pos : undefined, car?.flash)
      if (this.cinema) this.hud.cinema(this.cinema)
      if (this.mode === 'play') this.hud.update(this.s, this.stage.cam, dt, this.stage.follow.lock)
    }
    this.debug?.update(dt)
  }
}
new Game()
