import type { Action } from '../core/input'
import { save } from '../core/save'
import type { Game } from '../main'
import { icon } from './menu'

type Context = 'film' | 'drive' | 'transfer' | 'foot' | 'watch' | 'seats'
type Key = Action | 'target'
type Finger = { x: number; y: number; role: Key | 'stick' | 'look' }
type SymbolName = Parameters<typeof icon>[0]
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

// Pointer capture belongs to the surface. A pickup or a catch can change the
// button under a finger, but only lifting that finger ends its original action.
export class TouchControls {
  private root = document.querySelector<HTMLElement>('#touch')!
  private pad = document.createElement('div')
  private knob = document.createElement('i')
  private fingers = new Map<number, Finger>()
  private buttons = new Map<Key, HTMLButtonElement>()
  private context?: Context
  private layout = ''
  private travel = 1
  private dimAt = 0
  private media = matchMedia('(pointer: coarse)')
  enabled = this.media.matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches)

  constructor(private game: Game) {
    this.pad.id = 'joystick'
    this.pad.append(this.knob)
    this.root.append(this.pad)
    this.enable(this.enabled)
    this.media.addEventListener('change', (e) => this.enable(e.matches))
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.enabled && (e.pointerType === 'touch' || e.pointerType === 'pen')) this.enable(true)
        else if (this.enabled && e.pointerType === 'mouse' && !this.media.matches) this.enable(false)
      },
      true,
    )
    this.root.addEventListener('pointerdown', this.start)
    this.root.addEventListener('pointermove', this.move)
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      this.root.addEventListener(type, this.end)
    window.addEventListener('resize', this.reset)
    window.addEventListener('blur', this.reset)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !this.enabled) return
      if (this.game.mode === 'play') this.game.pause()
      else this.reset()
    })
  }
  private enable(on: boolean) {
    this.enabled = on
    const html = document.documentElement
    if (html.classList.contains('touch') !== on) {
      html.classList.toggle('touch', on)
      this.game.stage.resize()
    }
    if (on && document.pointerLockElement) document.exitPointerLock?.()
    this.reset()
  }
  private cancelThrow() {
    const hall = this.game.s?.theater
    if (hall) hall.player.charge = -1
  }
  private releaseStick() {
    const k = this.game.input
    k.stick = undefined
    if (this.context === 'drive') return this.resetPad()
    for (const a of ['forward', 'back', 'left', 'right'] as const) k.touchDown.delete(a)
    if (this.context === 'foot') k.touchDown.delete('sprint')
    this.resetPad()
  }
  private resetPad() {
    this.pad.removeAttribute('style')
    this.pad.classList.remove('active', 'running')
    this.knob.style.transform = ''
  }
  reset = () => {
    if (!this.context && !this.fingers.size) return
    // Input may already have cleared its held actions when the tab loses focus.
    for (const [id, finger] of this.fingers) {
      if (finger.role === 'light') this.cancelThrow()
      if (this.root.hasPointerCapture(id)) this.root.releasePointerCapture(id)
    }
    this.fingers.clear()
    this.releaseStick()
    const k = this.game.input
    k.touchDown.clear()
    k.touchEdges.clear()
    this.buttons.forEach((b) => b.classList.remove('held'))
    this.root.classList.remove('dim')
    this.root.hidden = true
    this.layout = ''
    this.context = undefined
  }
  private press(a: Key, on: boolean) {
    const k = this.game.input
    if (on && (a === 'target' || !k.touchDown.has(a))) k.touchEdges.add(a)
    if (a !== 'target') {
      if (on) k.touchDown.add(a)
      else k.touchDown.delete(a)
    }
  }
  private start = (e: PointerEvent) => {
    if (!this.context || this.root.hidden || e.button !== 0) return
    e.preventDefault()
    this.dimAt = performance.now() + 3300
    this.root.classList.remove('dim')
    const x = e.clientX,
      y = e.clientY
    const button = (e.target as Element).closest<HTMLButtonElement>('button')
    let role: Finger['role']
    if (button) role = button.dataset.act as Key
    else if (
      !this.pad.hidden &&
      (this.pad.contains(e.target as Node) || (x < innerWidth * 0.41 && y > innerHeight * 0.42))
    )
      role = 'stick'
    else if (!['film', 'transfer'].includes(this.context)) role = 'look'
    else return
    for (const f of this.fingers.values()) if (f.role === role) return
    this.root.setPointerCapture(e.pointerId)
    this.fingers.set(e.pointerId, { x, y, role })
    if (role === 'stick') {
      const radius = this.pad.offsetHeight / 2
      this.travel = this.context === 'drive' ? radius * 1.86 : radius * 0.72
      this.pad.style.left = clamp(x, radius, innerWidth - radius) + 'px'
      this.pad.style.bottom = clamp(innerHeight - y, radius, innerHeight - radius) + 'px'
      this.pad.classList.add('active')
      this.axis(0, 0)
    } else if (role !== 'look') {
      button!.classList.add('held')
      if (role !== 'pause' && role !== 'skip') this.press(role, true)
    }
  }
  private axis(dx: number, dy: number) {
    const drive = this.context === 'drive'
    if (drive) dy = 0
    const length = Math.hypot(dx, dy)
    const force = Math.min(length / this.travel, 1)
    const reach = Math.max(0, (force - 0.12) / 0.88)
    const nx = dx / (length || 1),
      ny = dy / (length || 1)
    const offset = force * this.travel
    this.knob.style.transform = 'translate(' + nx * offset + 'px,' + -ny * offset + 'px)'
    this.game.input.stick = { x: nx * reach, y: ny * reach }
    if (drive) return
    const threshold = this.context === 'foot' ? 0 : 0.2
    const moving = reach > threshold
    this.press('left', moving && nx < -0.32)
    this.press('right', moving && nx > 0.32)
    this.press('forward', moving && ny > 0.32)
    this.press('back', moving && ny < -0.32)
    if (this.context === 'foot') {
      const run = force >= 0.96
      this.press('sprint', run)
      this.pad.classList.toggle('running', run)
    }
  }
  private move = (e: PointerEvent) => {
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    if (f.role === 'stick') return this.axis(e.clientX - f.x, f.y - e.clientY)
    if (f.role !== 'look' && f.role !== 'light' && f.role !== 'spray') return
    // Tiny tremors during a charged throw should not cancel a chosen target.
    if (f.role === 'light' && this.context === 'seats' && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 4)
      return
    const k = this.game.input
    const scale = clamp(1550 / innerWidth, 1, 3.6) * (this.game.s?.theater ? save.settings.sensitivity : 1)
    k.dx += (e.clientX - f.x) * scale
    k.dy += (e.clientY - f.y) * scale
    f.x = e.clientX
    f.y = e.clientY
  }
  private end = (e: PointerEvent) => {
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    this.fingers.delete(e.pointerId)
    const a = f.role
    if (a === 'stick') return this.releaseStick()
    if (a === 'look') return
    this.buttons.get(a)?.classList.remove('held')
    if (a === 'light' && e.type !== 'pointerup') this.cancelThrow()
    this.press(a, false)
    if (e.type !== 'pointerup') {
      this.game.input.touchEdges.delete(a)
      return
    }
    if (a === 'pause') this.game.pause()
    if (a === 'skip') {
      if (this.game.mode === 'intro') this.game.finishIntro()
      else this.game.input.touchEdges.add('skip')
    }
  }

  private button(a: Key, slot: string, glyph: SymbolName, label: string) {
    let b = this.buttons.get(a)
    if (!b) {
      b = document.createElement('button')
      b.dataset.act = a
      this.buttons.set(a, b)
      this.root.append(b)
    }
    b.hidden = false
    b.className = slot + (b.classList.contains('held') ? ' held' : '')
    b.setAttribute('aria-label', label)
    b.innerHTML = icon(glyph) + '<span>' + label + '</span>'
  }

  update() {
    if (!this.enabled) return
    const g = this.game,
      s = g.s
    if (!s || (g.mode !== 'play' && g.mode !== 'intro')) return
    const m = s.mission,
      hall = s.theater
    const context: Context =
      g.mode === 'intro' || m?.scene || m?.phase === 'arrival' || hall?.cinematic
        ? 'film'
        : hall
          ? hall.battle
            ? 'seats'
            : 'watch'
          : m?.mode === 'vehicle'
            ? 'drive'
            : m?.mode === 'transfer'
              ? 'transfer'
              : 'foot'
    if (this.context !== context) {
      this.reset()
      this.dimAt = performance.now() + 3300
      this.context = context
      this.root.hidden = false
      this.root.dataset.context = context
      this.root.style.setProperty('--opacity', String(save.settings.touchOpacity / 100))
      this.pad.hidden = context === 'film' || context === 'transfer'
    }
    if (context === 'watch')
      this.root.classList.toggle(
        'dim',
        !this.fingers.size && performance.now() > this.dimAt && hall?.phase === 'watch',
      )
    // Only change the layout when actions become available or change meaning.
    const item = s.hero.held
    const enter = m?.canEnter
    const exit = context === 'drive' && Math.abs(m!.player.speed) <= 0.4
    const pickup = !!s.combat.near && s.hero.action !== 'pickup'
    const cup = !!hall?.held,
      nearby = !!hall?.nearby
    const key = [context, g.mode, item?.kind, enter, exit, pickup, cup, nearby].join('/')
    if (key !== this.layout) {
      this.layout = key
      this.buttons.forEach((b) => (b.hidden = true))
      if (g.mode === 'play') this.button('pause', 'pause', 'Pause', 'השהיה')
      if (context === 'film' || context === 'watch') this.button('skip', 'skip', 'FastForward', 'דילוג')
      if (context === 'foot') {
        this.button('light', 'primary', 'HandFist', item ? 'תקיפה' : 'אגרוף')
        this.button('dodge', 'evade', 'MoveHorizontal', 'חמיקה')
        if (item && item.kind !== 'knife') this.button('throw', 'power', 'ArrowUpRight', 'זריקה')
        else this.button('heavy', 'power', 'ChevronsUp', 'חזקה')
        if (!item) {
          this.button('kick', 'inner', 'Footprints', 'בעיטה')
          this.button('block', 'guard', 'Shield', 'הגנה')
          this.button('spray', 'aux', 'Wind', 'תרסיס')
        }
        this.button('jump', 'jump', 'ArrowUp', 'קפיצה')
        this.button('lock', 'view', 'Crosshair', 'נעילה')
        if (enter) this.button('use', 'action', 'LogIn', 'כניסה')
        else if (item || pickup) this.button('use', 'action', 'Hand', item ? 'הנחה' : 'הרמה')
      }
      if (context === 'drive') {
        this.button('forward', 'primary', 'ArrowUp', 'גז')
        this.button('back', 'evade', 'ArrowDown', 'בלם')
        this.button('jump', 'power', 'CircleStop', 'עצירה')
        this.button('sprint', 'guard', 'Eye', 'אחורה')
        this.button('camera', 'jump', 'Camera', 'מצלמה')
        this.button('horn', 'aux', 'Megaphone', 'צופר')
        if (exit) this.button('use', 'inner', 'LogOut', 'יציאה')
      }
      if (context === 'seats' || context === 'watch') {
        this.button('camera', 'jump', 'RotateCw', 'סיבוב')
        this.button('lock', 'view', 'Eye', 'מבט')
        this.button('sprint', 'action', 'Armchair', 'מעבר')
        if (context === 'watch') {
          this.button('use', 'primary', 'Popcorn', 'פופקורן')
          this.button('kick', 'evade', 'CupSoda', 'שתייה')
        } else {
          if (cup) {
            this.button('light', 'primary', 'ArrowUpRight', 'זריקה')
            this.button('target', 'inner', 'Target', 'מטרה')
            this.button('heavy', 'guard', 'Crosshair', 'כוונת')
          } else {
            this.button('use', 'primary', 'Hand', 'תפיסה')
            if (nearby) this.button('kick', 'inner', 'CupSoda', 'הרמה')
          }
          this.button('jump', 'evade', 'MoveHorizontal', 'חמיקה')
          this.button('dodge', 'power', 'Shield', 'הגנה')
        }
      }
    }
    if (context === 'seats') this.buttons.get('use')?.classList.toggle('ready', !!hall?.canCatch)
    if (context === 'foot') this.buttons.get('lock')?.classList.toggle('ready', !!g.stage.follow.lock)
  }
}
