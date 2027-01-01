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
  held: (a: Action) => boolean
  pressed: (a: Action) => boolean
}
export class Input implements Controls {
  keys: Keys
  down = new Set<string>()
  edges = new Set<string>()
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
  held = (k: Action) => this.down.has(this.keys[k])
  pressed = (k: Action) => this.edges.has(this.keys[k])
  lock() {
    try {
      this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* cursor fallback */
    }
  }
  flush() {
    this.edges.clear()
    this.dx = this.dy = this.zoom = 0
  }
  reset() {
    this.flush()
    this.down.clear()
  }
}
