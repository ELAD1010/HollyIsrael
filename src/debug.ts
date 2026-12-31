import GUI from 'lil-gui'
import * as T from 'three'
import type { Game } from './main'
import { Prop } from './physics/props'
declare global {
  interface Window {
    game: Game
  }
}
export function panel(game: Game) {
  window.game = game
  const gui = new GUI({ title: 'כלי פיתוח • F3', width: 315 }).hide(),
    scene = game.stage.scene
  const lines = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ vertexColors: true, depthTest: false }),
  )
  const points = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 'lime', size: 0.1 }))
  scene.add(lines, points)
  lines.visible = points.visible = false
  const info = document.createElement('pre')
  info.style.cssText = 'font:12px monospace;direction:ltr;white-space:pre-wrap;text-align:left'
  gui.domElement.append(info)
  const opts = {
    free: false,
    ai: false,
    god: false,
    slow: false,
    collision: false,
    nav: false,
    spawn: 0,
    teleport() {
      const s = game.s
      if (s) s.hero.pos.set(...(opts.spawn ? s.level.gates[opts.spawn - 1] : s.level.spawn))
    },
    enemy() {
      game.s?.spawn('thrower', new T.Vector3(...game.level.gates[0]))
    },
    chair() {
      const s = game.s
      if (s) s.props.push(new Prop(s.world, 'chair', s.hero.pos.x + 1, s.hero.pos.z))
    },
    heal() {
      if (game.s) game.s.hero.hp = 100
    },
    refill() {
      if (game.s) game.s.hero.energy = 100
    },
    restart() {
      game.start(true)
    },
    replay() {
      game.start()
    },
    skip() {
      if (game.cinema) game.finishIntro()
    },
  }
  gui
    .add(opts, 'free')
    .name('מצלמה חופשית')
    .onChange((v: boolean) => (game.stage.follow.free = v))
  gui
    .add(opts, 'god')
    .name('חסינות')
    .onChange((v: boolean) => {
      if (game.s) game.s.combat.invincible = v
    })
  gui
    .add(opts, 'ai')
    .name('הקפאת יריבים')
    .onChange((v: boolean) => {
      if (game.s) game.s.freeze = v
    })
  gui
    .add(opts, 'slow')
    .name('הילוך איטי')
    .onChange((v: boolean) => (game.slow = v ? 0.25 : 1))
  gui.add(opts, 'collision').name('התנגשויות')
  gui.add(opts, 'nav').name('רשת ניווט')
  gui.add(opts, 'spawn', 0, 8, 1).name('נקודת התחלה')
  for (const [k, n] of Object.entries({
    teleport: 'שיגור',
    enemy: 'יריב נוסף',
    chair: 'כיסא נוסף',
    heal: 'מילוי חיים',
    refill: 'מילוי גז',
    restart: 'התחלה מחדש',
    replay: 'סרטון פתיחה',
    skip: 'דילוג',
  }))
    gui.add(opts, k as keyof typeof opts).name(n)
  game.level.waves.forEach(({ label }, i) =>
    gui.add({ wave: () => game.s?.startWave(i) }, 'wave').name(label),
  )
  let elapsed = 0,
    frames = 0,
    fps = 0,
    session = game.s
  return {
    open: false,
    toggle() {
      this.open = !this.open
      gui.show(this.open)
      if (this.open) {
        document.exitPointerLock()
        game.input.active = false
        game.input.reset()
      } else if (game.mode === 'play') {
        game.input.active = true
        game.input.lock()
      }
    },
    update(dt: number) {
      const s = game.s
      if (!s) {
        points.visible = lines.visible = false
        return
      }
      if (session !== s) {
        session = s
        s.freeze = opts.ai
        s.combat.invincible = opts.god
        game.stage.follow.free = opts.free
        points.geometry.setFromPoints(s.nav.nodes.map((v) => v.clone().setY(0.14)))
      }
      elapsed += dt
      frames++
      if (elapsed > 0.5) {
        fps = Math.round(frames / elapsed)
        elapsed = frames = 0
      }
      points.visible = opts.nav
      lines.visible = opts.collision
      if (opts.collision) {
        const data = s.world.world.debugRender()
        lines.geometry.dispose()
        lines.geometry = new T.BufferGeometry()
        lines.geometry.setAttribute('position', new T.BufferAttribute(data.vertices, 3))
        lines.geometry.setAttribute('color', new T.BufferAttribute(data.colors, 4))
      }
      if (this.open) {
        const { calls, triangles } = game.stage.renderer.info.render
        info.textContent = [
          fps + ' FPS   ' + calls + ' calls   ' + triangles + ' tris',
          s.world.world.bodies.len() + ' bodies • ' + s.living.length + ' enemies',
          s.hero.pos
            .toArray()
            .map((x) => x.toFixed(2))
            .join(', '),
          ...s.living.map((e) => e.id + ' ' + e.role + ' ' + e.state),
        ].join('\n')
      }
    },
  }
}
