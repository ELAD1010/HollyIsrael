import { hallHud, showHall } from '../cinema/hud'
import { streetHud, updateStreet } from './streetHud'
import { Vector3 as V, type PerspectiveCamera } from 'three'
import { keyLabel } from '../core/input'
import { save } from '../core/save'
import type { Session } from '../levels/session'
import { registry } from '../weapons/registry'
import type { Timeline } from '../rendering/cinema'
import type { Fighter } from '../combat/fighter'
import { ui, icon } from './menu'
const layer = document.querySelector<HTMLElement>('#overlay')!
const get = (id: string) => document.getElementById(id)!
function set(id: string, v: string) {
  const el = get(id)
  if (el && el.textContent !== v) el.textContent = v
}
const prompt = (key: keyof typeof save.keys, text: string) => 'לחץ ' + keyLabel(save.keys[key]) + ' ' + text
export class HUD {
  toast = 0
  floaters: { node: HTMLElement; p: V; life: number }[] = []
  clear() {
    layer.replaceChildren()
    this.floaters = []
    this.toast = 0
  }
  intro() {
    this.clear()
    layer.innerHTML =
      '<div id="cine"><div id="shot"></div><small>לחצו על רווח כדי לדלג</small><div id="fade"></div></div>'
  }
  cinema(c: Timeline) {
    const node = get('shot')
    if (node.textContent !== c.title) {
      node.textContent = c.title
      node.getAnimations().forEach((a) => a.cancel())
      node.animate(
        [
          { translate: '0 40px', opacity: 0 },
          { translate: '0 0', opacity: 1 },
        ],
        { duration: 480, easing: 'ease-out' },
      )
    }
    node.style.opacity = String(Math.min(1, 5 - 5 * c.fraction))
    get('fade').style.opacity = String(c.fade)
    get('cine').style.setProperty('--bars', String(c.bars))
  }
  show(s: Session) {
    ui.className = ''
    ui.innerHTML = ''
    this.clear()
    if (s.theater) {
      layer.innerHTML = hallHud
      return
    }
    layer.innerHTML = `<div class="hud"><div id="red"></div><div class="meters"><i class="face"></i><div class="lines">
 ${(['Heart', 'Zap', 'Wind'] as const).map((k, i) => '<div class="meter">' + icon(k) + '<i><b id="bar' + i + '"></b></i><em id="value' + i + '"></em></div>').join('')}</div></div>
 <div class="mission"><strong id="wave"></strong><b id="left"></b><span>${s.level.objective}</span></div>
 <div id="score"></div><div id="chain"></div><div id="weapon"></div><div id="pop"></div><div id="prompt"></div><div id="warning"></div><div id="tags"></div></div>${s.mission ? streetHud : ''}`
  }
  notify(t: string, life = 1.9) {
    if (get('pop')) {
      set('pop', t)
      this.toast = life
      get('pop').animate([{ scale: '.78', opacity: 0 }, { scale: '1.09', opacity: 1 }, { scale: '1' }], {
        duration: 310,
      })
    }
  }
  fx(k: string, p: V, n = 0) {
    if (!get('tags')) return
    const note: Record<string, string> = {
      rest: 'הפוגה קצרה! אספו ציוד',
      tired: 'נגמר הכוח',
      empty: 'אזל גז הפלפל',
      health: 'החיים התחדשו',
      refill: 'מכל מלא!',
      victory: 'הסדר הוחזר!',
      evade: 'חמיקה מוצלחת!',
      combo: 'קומבו!',
    }
    if (note[k]) this.notify(note[k], 1.4)
    if (k === 'hurt') get('red').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 390 })
    if (k === 'burst' || k === 'ko') {
      const node = document.createElement('b')
      node.className = 'value'
      node.textContent = k === 'ko' ? '★ ★ ★' : String(n)
      layer.append(node)
      this.floaters.push({ node, p: p.clone().setY(2.1), life: 0.82 })
    }
  }
  update(s: Session, cam: PerspectiveCamera, dt: number, lock?: Fighter) {
    if (s.theater) return showHall(s.theater, cam)
    const p = s.hero,
      c = s.combat,
      arr = [p.hp, p.stamina, p.energy]
    arr.forEach((v, i) => {
      get('bar' + i).style.width = v + '%'
      set('value' + i, String(Math.ceil(v)))
    })
    set('wave', s.level.waves[s.wave].label)
    set('score', 'ניקוד  ' + s.stats.score.toLocaleString('en-US'))
    set(
      'left',
      s.rest > 0 ? 'הגל הבא בעוד ' + Math.ceil(s.rest) : 'נשארו עוד ' + s.living.length + ' מתפרעים',
    )
    set('chain', c.combo > 1 ? 'קומבו ×' + c.combo : '')
    set('weapon', p.held?.weapon.spec.name || registry.get(p.slot === 2 ? 'spray' : 'fists').name)
    set(
      'prompt',
      p.held
        ? prompt('throw', 'כדי לזרוק') + '  •  ' + prompt('use', 'כדי להניח')
        : c.near && p.action !== 'pickup'
          ? prompt('use', 'כדי להרים ' + c.near.weapon.spec.name)
          : '',
    )
    this.toast -= dt
    if (this.toast <= 0) set('pop', '')
    const proj = (pos: V) => pos.clone().project(cam)
    const danger =
      s.living.find((f) => f.action === 'wind' || (f.action === 'throw' && f.held)) ||
      s.props.find((o) => o.source && !o.source.hero)?.source
    if (danger) {
      const point = proj(danger.pos),
        side = Math.abs(point.x) > 0.32 || point.z > 1 ? (point.x > 0 === point.z < 1 ? '  ▶' : '  ◀') : ''
      const object = danger.held || s.props.find((o) => o.source === danger)
      set('warning', 'זהירות! ' + (object?.weapon.spec.name || 'כיסא') + ' בדרך' + side)
    } else set('warning', '')
    if (s.mission) updateStreet(s, cam)
    let tags = ''
    for (const f of s.living) {
      const warn = (!!f.attack && f.age < f.attack.windup) || f.action === 'wind'
      const v = proj(f.pos.clone().setY(2.27 * f.scale))
      if (v.z >= 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue
      const taunt =
        f.action === 'wind'
          ? ['זה הכיסא שלי!', 'שמתי פה מגבת!', 'תפוס, אחי!', 'מי הזיז לי את הכיסא?'][f.id % 4]
          : ''
      const name =
        f.blind > 0
          ? '✦ ✦'
          : taunt
            ? '<small>' + taunt + '</small>!'
            : warn
              ? '!'
              : lock === f
                ? '◎'
                : f.role === 'heavy'
                  ? 'כבד'
                  : ''
      tags +=
        '<div class="tag ' +
        (warn ? 'danger' : '') +
        '" style="left:' +
        (v.x + 1) * 50 +
        '%;top:' +
        (1 - v.y) * 50 +
        '%">' +
        name +
        '<div><b style="width:' +
        (100 * f.hp) / f.max +
        '%"></b></div></div>'
    }
    if (get('tags').innerHTML !== tags) get('tags').innerHTML = tags
    for (const x of this.floaters.slice()) {
      x.life -= dt
      x.p.y += dt * 1.25
      const v = proj(x.p)
      Object.assign(x.node.style, {
        left: (v.x + 1) * 50 + '%',
        top: (1 - v.y) * 50 + '%',
        opacity: Math.min(1, x.life * 4),
      })
      if (x.life <= 0) {
        x.node.remove()
        this.floaters.splice(this.floaters.indexOf(x), 1)
      }
    }
  }
}
