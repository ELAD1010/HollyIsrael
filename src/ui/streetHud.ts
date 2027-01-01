import type { Session } from '../levels/session'
import { Vector3 as V, type PerspectiveCamera } from 'three'
import { angle } from '../vehicles/vehicle'
import { heading } from '../combat/fighter'
const el = (id: string) => document.getElementById(id)!
function label(id: string, v: string | number) {
  const n = el(id)
  if (n.textContent !== String(v)) n.textContent = String(v)
}
export const streetHud = `
<div id="movie"><div id="shot"></div><small>רווח / Enter לדילוג</small><div id="fade"></div></div>
<section id="speed"><span id="gear"></span><strong id="km"></strong> קמ״ש
<div class="carhp"><i id="motor"></i></div><small>מצב הרכב</small></section>
<div id="direction"><b id="arrow">➤</b><strong id="meters"></strong></div>
<div id="helpDrive"></div><div id="hint"></div><div id="notice"></div>
<div id="boss"><b>שלומי חניה פרטית</b> <em id="bossValue"></em><div><i id="blood"></i></div><div id="carBar"><i id="durability"></i></div></div>
<div id="sub"><span id="portrait"></span><section><b id="speaker"></b><div id="words"></div></section></div>`
export function updateStreet(s: Session, cam: PerspectiveCamera) {
  const touch = document.documentElement.classList.contains('touch')
  const m = s.mission!,
    d = m.dialogue,
    c = m.player,
    film = m.scene,
    drive = m.searching && m.mode !== 'foot',
    ai = m.attacker
  const hud = el('red').parentElement!
  hud.classList.toggle('cut', !!film || m.phase === 'arrival')
  hud.classList.toggle('driving', drive)
  el('movie').hidden = !film && m.phase !== 'arrival'
  label('shot', film ? m.film.title : '')
  el('fade').style.opacity = String(m.film.fade)
  label('wave', 'מלחמת החניות')
  label('left', m.objective)
  el('wave').parentElement!.querySelector('span')!.textContent =
    m.phase === 'gang'
      ? 'נשארו עוד ' + m.friends.filter((f) => f.alive).length + ' מתפרעים'
      : 'חולון  •  המרכז המסחרי'
  label('notice', film ? '' : m.notice)
  el('speed').hidden = !drive
  el('direction').hidden = !m.searching
  label('gear', Math.abs(c.speed) < 0.1 ? 'P' : c.speed < 0 ? 'R' : 'D')
  label('km', Math.round(Math.abs(c.speed) * 3.6))
  el('motor').style.width = c.hp / 2 + '%'
  const target = drive ? m.bay.center : c.pos
  const at = drive ? c.pos : s.hero.pos
  const view = cam.getWorldDirection(new V())
  const turn = (v: V) => angle(Math.atan2(view.x, view.z) - heading(at, v))
  el('arrow').style.transform = 'rotate(' + (turn(target) - Math.PI / 2) + 'rad)'
  label('meters', Math.round(at.distanceTo(target)) + ' מ׳')
  label(
    'helpDrive',
    drive
      ? 'W / S  גז ובלם    •    A / D  היגוי    •    רווח  בלם יד    •    C  מצלמה    •    Shift  מבט לאחור    •    H  צופר    •    E  יציאה'
      : '',
  )
  label(
    'hint',
    m.searching
      ? drive
        ? m.phase === 'park'
          ? ((touch
              ? m.bay.feedback.replace(/ עם [SD]/, '').replace('עם מקש הרווח', 'עם כפתור העצירה')
              : m.bay.feedback) || 'היכנסו למסגרת הירוקה') +
            (m.bay.dwell ? ' ' + Math.floor((m.bay.dwell / m.bay.hold) * 100) + '%' : '')
          : m.departing > 0
            ? 'מאטים כדי לתת לרכב האדום לצאת'
            : 'המשיכו ישר לאורך הרחוב'
        : m.canEnter
          ? touch
            ? 'לחצו על כניסה לרכב'
            : 'לחצו E כדי להיכנס לרכב'
          : 'חזרו לדלת הנהג'
      : '',
  )
  if (m.canEnter || drive) label('prompt', '')
  if (s.hero.held?.kind === 'knife') label('prompt', 'לחיצה שמאלית לתקיפה • ימנית לתקיפה חזקה • E להנחה')
  if (ai?.danger && ai.car) {
    const a = turn(ai.car.pos)
    label(
      'warning',
      'זהירות! רכב מתקרב! ' + (Math.cos(a) < -0.65 ? '▼' : Math.cos(a) > 0.65 ? '▲' : a > 0 ? '▶' : '◀'),
    )
  } else if (s.living.some((f) => f.held?.kind === 'knife' && f.attack && f.age < f.attack.windup))
    label('warning', 'זהירות! סכין!')
  el('boss').hidden = !['boss', 'chase', 'rage'].includes(m.phase)
  label('bossValue', Math.ceil(m.boss.hp) + ' / 250')
  el('blood').style.width = (100 * m.boss.hp) / 250 + '%'
  el('carBar').hidden = m.phase !== 'chase'
  el('durability').style.width = m.black.hp / 2 + '%'
  el('sub').hidden = !d.line
  label('speaker', d.speaker)
  label('words', d.line)
  el('portrait').className = d.speaker === 'אתם' ? 'face' : d.speaker === 'שלומי' ? 'angry' : 'friends'
}
