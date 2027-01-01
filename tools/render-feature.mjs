// Render original in-game scenes to a silent 24 fps reel. Start Vite first.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const dir = '.tmp/theater/frames'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  await page.goto('http://127.0.0.1:5173')
  await page.waitForFunction(() => window.game)
  await page.evaluate(async () => {
    const g = window.game
    g.step = g.render = () => {}
    await g.ready
    await g.assets.loadStreet()
    const { Session } = await import('/src/levels/session.ts'),
      { yamit } = await import('/src/levels/yamit.ts'),
      { parking } = await import('/src/levels/parking.ts'),
      { Timeline } = await import('/src/rendering/cinema.ts')
    const { cam } = g.stage
    let s = new Session(yamit, () => {}),
      cut = new Timeline(s, cam)
    g.stage.load(s)
    const chairs = Array.from({ length: 17 }, () => {
      const a = g.assets.prop('chair')
      g.stage.dynamic.add(a)
      return a
    })
    const view = (eye, aim, fov = 49) => {
      cam.position.set(...eye)
      cam.lookAt(...aim)
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    window.frame = (i) => {
      const t = i / 24,
        dt = 1 / 24
      if (i === 288) {
        s.dispose()
        s = new Session(parking, () => {})
        g.stage.load(s)
        s.mission.skip()
      }
      const p = s.hero
      if (t < 12) {
        p.pos.set(0, 0, 4.3)
        p.motion = 'guard'
        if (t < 3.5) {
          p.motion = t < 1 ? 'idle' : 'crack'
          view([1.3 - 0.44 * t, 1.32, 1.2 + 0.46 * t], [0, 1.49, 4.3], 40)
        } else if (t < 6.4) {
          if (cut.index < 2) {
            cut.index = 2
            cut.time = 0
          }
          cut.tick(dt * 1.11)
        } else {
          const u = t - 6.4
          view([Math.sin(u * 0.96) * 4.4, 1.15 + u * 0.27, 4.3 - Math.cos(u * 0.96) * 4.4], [0, 1.2, 4.3], 60)
          p.yaw = Math.PI - u * 0.96
          p.motion = 'guard'
        }
        chairs.forEach((o, j) => {
          o.visible = t > 6.4
          if (!o.visible) return
          const a = t - 6.4 - j * 0.14
          o.rotation.set(a * 3, j + a * 2, a)
          o.position.set(
            Math.sin(j * 5.7) * (1.3 + j * 0.23),
            0.85 + Math.max(0, 4.7 * a - 1.58 * a * a),
            -4 + 3.9 * a,
          )
          o.visible = a > 0 && a < 3.3
        })
      } else {
        const m = s.mission,
          b = m.black,
          c = m.player
        const u = t - 12
        if (u < 9) {
          const z = 35 - u * 7
          c.place(2 + 1.9 * Math.sin(u), z, Math.PI - 0.23 * Math.cos(u))
          b.place(2.2 + 2 * Math.sin(u - 0.9), z + 6.5, Math.PI - 0.22 * Math.cos(u - 0.9))
          c.spin = b.spin = u * 19
          m.movie(dt)
          if (u < 3) view([3 - u, 8 - u * 2, z - 11 + u * 1.9], [2, 1, z], 52)
          else if (u < 5.6) view([-0.65, 1.1, z + 2.9], [b.pos.x, 0.85, b.pos.z], 56)
          else view([6 * Math.cos(u), 3 + Math.sin(u), z - 8], [1, 1, z + 2], 62)
        } else {
          if (i === 504) {
            c.place(7, 0, Math.PI)
            b.place(2.3, 9.3, Math.PI)
            m.phases.go('argument')
            for (let j = 0; j < 334; j++) m.movie(1 / 60)
          }
          m.movie(dt)
          cam.position.copy(m.film.eye)
          cam.lookAt(m.film.aim)
          cam.fov = m.film.fov
          cam.updateProjectionMatrix()
        }
      }
      g.stage.render(s, dt, t)
      return g.stage.canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
    }
  })
  for (let i = 0; i < 36 * 24; i++) {
    const data = await page.evaluate((n) => window.frame(n), i)
    await writeFile(dir + '/' + String(i).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
  }
} finally {
  await browser.close()
}
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-framerate',
  '24',
  '-i',
  dir + '/%04d.jpg',
  '-c:v',
  'libx264',
  '-pix_fmt',
  'yuv420p',
  '-crf',
  '21',
  '-movflags',
  '+faststart',
  'public/assets/cinema/feature.mp4',
])
