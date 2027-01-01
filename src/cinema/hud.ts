import { flashDuration, type CinemaMission } from './mission'
import { isCup } from './projectiles'
import type { Vector3, PerspectiveCamera } from 'three'
import { save } from '../core/save'
import './hud.css'

export const hallHud = `<section id="hallUI"><div id="theaterFx"></div><div id="strip"><span>אולם 7</span><strong id="goal7"></strong><small id="remaining7"></small></div>
<div id="ticket7"><b id="hp7"></b><meter min="0" max="100" id="health7"></meter><b>מד העצבים של הקהל</b><meter min="0" max="100" id="anger7"></meter><small id="streak7"></small></div>
<div id="lior">ליאור קומבו XL <span id="boss7"></span><meter id="bossHealth" min="0" max="220"></meter></div>
<div id="seatLabels">${Array.from({ length: 8 }, (_, i) => '<span id="seat' + i + '"></span>').join('')}</div>
<div id="aim7"></div><div id="flare7" hidden></div><div id="incoming"><b></b><strong></strong></div>
<div id="title7"></div><div id="info7"></div><div id="speech7"><b></b> <span></span></div>
<div id="controls7"></div><div id="black7"></div></section>`
const el = (id: string) => document.getElementById(id)!
const caption = (n: Element, text: string) => {
  if (n.textContent !== text) n.textContent = text
}
function locate(n: HTMLElement, pos: Vector3, c: PerspectiveCamera) {
  const q = pos.clone().project(c)
  n.hidden = q.z > 1 || q.z < -1 || Math.abs(q.x) > 1.1 || Math.abs(q.y) > 1.1
  n.style.left = 50 + q.x * 50 + '%'
  n.style.top = 50 - q.y * 50 + '%'
}
export function showHall(m: CinemaMission, c: PerspectiveCamera) {
  const touch = document.documentElement.classList.contains('touch')
  const p = m.player,
    phase = m.phase,
    d = m.dialogue,
    t = m.time,
    b = m.battle
  el('hallUI').className = m.cinematic ? 'film' : b ? 'battle' : 'free'
  caption(el('goal7'), m.objective)
  caption(
    el('remaining7'),
    phase === 'boss' ? 'נותר רק ליאור' : 'נשארו עוד ' + (8 - m.stats.kills) + ' מתפרעים',
  )
  caption(el('hp7'), 'חיים  ' + m.s.hero.hp + ' / 100')
  ;(el('health7') as HTMLMeterElement).value = m.s.hero.hp
  ;(el('anger7') as HTMLMeterElement).value = m.audience.irritation
  caption(el('streak7'), 'רצף ×' + m.chain + '   •   תפיסות מושלמות ' + m.stats.perfect)
  el('lior').hidden = phase !== 'boss'
  caption(el('boss7'), Math.ceil(m.boss.hp) + ' / 220')
  ;(el('bossHealth') as HTMLMeterElement).value = m.boss.hp
  const speech = el('speech7')
  speech.hidden = !d.line
  caption(speech.children[0], d.speaker)
  caption(speech.children[1], d.line)
  const n = m.threat,
    prep = m.ai.pending,
    a = b && m.held ? m.aim : undefined
  const aim = el('aim7')
  aim.hidden = true
  if (b && m.held && a) {
    locate(aim, a.end, c)
    aim.style.color = '#' + a.color.toString(16)
    aim.style.scale = String(1.18 - Math.max(0, Math.min(0.42, p.charge * 0.6)))
  }
  for (const f of m.foes) {
    const node = el('seat' + f.id)
    node.hidden = true
    if (!b || !m.targets.includes(f)) continue
    const active = f === prep?.foe || f.id === n?.from
    const kind = f.id === n?.from ? n.kind : f.snack
    const target = (a?.target === f && !!m.held) || m.keyboardTarget === f
    locate(node, f.center.add({ x: 0, y: 0.74, z: 0 } as Vector3), c)
    node.className = active ? 'fire' : target ? 'lock7' : ''
    caption(
      node,
      active
        ? '⚠ ' +
            (kind === 'bucket' ? 'דלי!' : kind === 'bag' ? 'חטיף' : kind && isCup(kind) ? 'קולה' : 'פופקורן')
        : target
          ? f.name + ' • ' + Math.ceil(f.hp)
          : '',
    )
    node.style.setProperty('--hp', (100 * f.hp) / f.max + '%')
  }
  const danger = el('incoming'),
    cup = n ? m.cupInReach : prep && !prep.fake && isCup(prep.kind)
  danger.hidden = (!b || (!n && !prep)) && !(m.flashTimer > 0 && p.rear)
  const origin = n?.origin || prep?.foe.pos,
    dir = origin ? origin.x - p.pos.x : 0
  const text =
    m.flashTimer > 0
      ? touch
        ? 'פלאש! החזיקו הגנה או התכופפו'
        : 'פלאש! החזיקו Q או התכופפו עם S'
      : cup && !m.held
        ? m.canCatch
          ? touch
            ? 'תפסו עכשיו!'
            : 'E  •  תפיסה'
          : 'היכונו לתפוס'
        : !p.rear
          ? touch
            ? 'לחצו על סיבוב'
            : 'C  •  הסתובבו'
          : prep?.fake
            ? 'שימו לב…'
            : touch
              ? 'התחמקו הצידה'
              : 'A / D  •  התחמקו'
  caption(danger.children[1], (dir > 1 ? '◀  ' : '') + text + (dir < -1 ? '  ▶' : ''))
  danger.className = m.canCatch ? (n!.left <= 0.1 * save.settings.catchScale ? 'perfect7' : 'ready7') : ''
  danger.style.setProperty('--angle', Math.round(n ? (360 * n.left) / n.duration : 360) + 'deg')
  let title = ''
  if (phase === 'outside') title = t < 3.25 ? 'ראשון לציון   •   22:30' : 'סינמה סיטי'
  if (phase === 'settle') title = t < 2.4 ? 'אולם 7' : t > 6.9 ? 'שקט, מתחיל הסרט!' : ''
  if (phase === 'intro' || phase === 'finish') title = m.objective
  caption(el('title7'), title)
  caption(
    el('info7'),
    m.duration > 0
      ? m.message
      : phase === 'noise' && !p.rear && t > 2.2 && t < 10.1
        ? touch
          ? 'מישהו מדבר מאחוריכם  ·  לחצו על סיבוב'
          : 'מישהו מדבר מאחוריכם  ·  C למבט לאחור'
        : '',
  )
  const hints =
    phase === 'watch' || phase === 'noise'
      ? 'חצים או עכבר למבט  ·  E פופקורן  ·  F קולה  ·  C סיבוב  ·  Tab גוף ראשון  ·  Enter דילוג'
      : m.cinematic
        ? 'רווח / Enter לדילוג'
        : !p.rear
          ? 'C  חזרה לקרב'
          : m.held
            ? 'קולה ' +
              { small: 'S', medium: 'M', large: 'L', xl: 'XL' }[m.held.kind] +
              (m.held.perfect ? ' ★' : '') +
              '  ·  L בחירת יריב  ·  חצים או עכבר לכיוון  ·  X או ימני לתקריב  ·  Z או שמאלי לזריקה'
            : phase === 'cola'
              ? (m.nearby ? 'F להרמת כוס  ·  ' : '') + 'E לתפיסה כשהטבעת ירוקה  ·  זהב לתפיסה מושלמת'
              : (m.nearby ? 'F להרמת כוס  ·  ' : '') +
                'A / D חמיקה  ·  S התכופפות  ·  Q הגנה  ·  Shift מעבר  ·  E תפיסה  ·  L בחירת יריב'
  caption(el('controls7'), hints)
  const fx = el('theaterFx')
  fx.className = m.splat > 1.55 ? 'covered' : 'wet'
  fx.style.opacity = String(Math.min(1, Math.max(m.splat, m.shake * 6, 0)))
  const flare = el('flare7')
  const strength = save.settings.reducedFlash ? 0 : Math.min(1, m.glare / flashDuration)
  if (strength > 0) {
    // Keep the afterimage at the point of exposure as the camera turns away.
    if (flare.hidden) {
      const source = m.flashOrigin.clone().project(c)
      flare.style.setProperty('--x', Math.max(5, Math.min(95, 50 + 50 * source.x)) + '%')
      flare.style.setProperty('--y', Math.max(5, Math.min(95, 50 - 50 * source.y)) + '%')
    }
    flare.style.opacity = String(Math.min(0.96, strength * 1.18))
    flare.style.setProperty('--wash', String(0.18 + 0.76 * strength ** 3))
    flare.style.setProperty('--blur', Math.round(12 * strength) + 'px')
  }
  flare.hidden = !strength
  el('black7').style.background = '#000'
  el('black7').style.opacity = String(phase === 'ending' && t > 7 ? t - 7 : 0)
}
