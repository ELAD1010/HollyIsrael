export const bindings = {
  forward: ['KeyW', 'קדימה'],
  back: ['KeyS', 'אחורה'],
  left: ['KeyA', 'שמאלה'],
  right: ['KeyD', 'ימינה'],
  sprint: ['ShiftLeft', 'ספרינט'],
  jump: ['Space', 'קפיצה'],
  light: ['Mouse0', 'אגרוף קל'],
  heavy: ['Mouse2', 'אגרוף כבד'],
  kick: ['KeyF', 'בעיטה'],
  dodge: ['KeyQ', 'חמיקה'],
  block: ['ControlLeft', 'חסימה'],
  use: ['KeyE', 'הרמה / הנחה'],
  throw: ['KeyG', 'זריקה'],
  spray: ['KeyR', 'גז פלפל'],
  fists: ['Digit1', 'אגרופים'],
  can: ['Digit2', 'מכל פלפל'],
  melee: ['Digit3', 'נשק מוחזק'],
  lock: ['Tab', 'נעילה על יריב'],
  skip: ['Enter', 'דילוג על סרטון'],
  camera: ['KeyC', 'מצלמת רכב'],
  horn: ['KeyH', 'צופר'],
  pause: ['Escape', 'השהיה'],
}
export type Action = keyof typeof bindings
export type Keys = Record<Action, string>
export const defaults = Object.fromEntries(Object.entries(bindings).map(([k, [v]]) => [k, v])) as Keys
export const keyLabel = (k: string) =>
  (
    ({
      Mouse0: 'עכבר שמאלי',
      Mouse2: 'עכבר ימני',
      Space: 'רווח',
      ShiftLeft: 'Shift',
      ControlLeft: 'Ctrl',
    }) as Record<string, string>
  )[k] || k.replace(/^(Key|Digit)/, '')
export interface Controls {
  stick?: { x: number; y: number }
  held: (a: Action) => boolean
  pressed: (a: Action) => boolean
}
export class Input implements Controls {
  keys: Keys
  down = new Set<string>()
  edges = new Set<string>()
  stick?: { x: number; y: number }
  touchDown = new Set<Action>()
  touchEdges = new Set<Action | 'target'>()
  dx = 0
  dy = 0
  zoom = 0
  active = false
  capture?: Action
  constructor(
    public canvas: HTMLCanvasElement,
    keys: Keys,
    public command: (key: string) => void,
  ) {
    this.keys = keys
    const press = (e: MouseEvent | KeyboardEvent) => {
      let code = 'code' in e ? e.code : 'Mouse' + e.button
      if (this.capture) {
        e.preventDefault()
        this.command(code)
        return
      }
      if (!this.active) {
        if ('code' in e && !e.repeat) this.command(code)
        return
      }
      if (e instanceof MouseEvent && e.target !== canvas) return
      if (!e.altKey && !e.metaKey) e.preventDefault()
      if ('repeat' in e && e.repeat) return
      if (e instanceof MouseEvent && !document.pointerLockElement) this.lock()
      if (!this.down.has(code)) this.edges.add(code)
      this.down.add(code)
      this.command(code)
    }
    window.addEventListener('keydown', press)
    window.addEventListener('mousedown', press)
    window.addEventListener('keyup', (e) => this.down.delete(e.code))
    window.addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button))
    window.addEventListener('mousemove', (e) => {
      if (this.active && (document.pointerLockElement || e.target === canvas)) {
        this.dx += e.movementX
        this.dy += e.movementY
      }
    })
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.active) {
          this.zoom += Math.sign(e.deltaY) * 0.45
          e.preventDefault()
        }
      },
      { passive: false },
    )
    window.addEventListener('contextmenu', (e) => e.preventDefault())
    document.addEventListener('pointerlockerror', () => {})
    window.addEventListener('blur', () => this.reset())
  }
  // Give existing custom bindings priority over laptop shortcuts.
  shortcut(code: string, keys = this.edges) {
    return keys.has(code) && !Object.values(this.keys).includes(code)
  }
  private matches(k: Action, keys: Set<string>) {
    return (
      keys.has(this.keys[k]) ||
      (k === 'light' && this.shortcut('KeyZ', keys)) ||
      (k === 'heavy' && this.shortcut('KeyX', keys))
    )
  }
  held = (k: Action) => this.touchDown.has(k) || this.matches(k, this.down)
  pressed = (k: Action) => this.touchEdges.has(k) || this.matches(k, this.edges)
  keyboardLook(dt: number) {
    const key = (code: string) => +(this.shortcut(code, this.down) || this.shortcut(code))
    // Accumulate with the trackpad deltas once per simulation tick.
    this.dx += (key('ArrowRight') - key('ArrowLeft')) * 780 * dt
    this.dy += (key('ArrowDown') - key('ArrowUp')) * 535 * dt
    this.zoom += (key('Minus') - key('Equal')) * 3.6 * dt
  }
  lock() {
    if (document.documentElement.classList.contains('touch')) return
    try {
      this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* cursor fallback */
    }
  }
  flush() {
    this.edges.clear()
    this.touchEdges.clear()
    this.dx = this.dy = this.zoom = 0
  }
  reset() {
    this.flush()
    this.down.clear()
    this.touchDown.clear()
    this.stick = undefined
  }
}
