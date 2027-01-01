import {
  Play,
  Map,
  Settings,
  Keyboard,
  Info,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  MapPin,
  ArrowRight,
  RotateCcw,
  House,
  Pause,
  Heart,
  Zap,
  LockKeyhole,
  Star,
  Shield,
  Target,
  Flame,
  Clock,
  ChevronLeft,
  Trophy,
  TriangleAlert,
  Wind,
  HandFist,
  Footprints,
  ChevronsUp,
  Hand,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Camera,
  Crosshair,
  MoveHorizontal,
  Armchair,
  CupSoda,
  Popcorn,
  Eye,
  LogOut,
  LogIn,
  CircleStop,
  Megaphone,
  Smartphone,
  FastForward,
  ArrowUpRight,
  Move,
  CircleGauge,
} from 'lucide'
import { bindings, keyLabel, type Action } from '../core/input'
import { save } from '../core/save'
import type { LevelDefinition } from '../levels/definition'
import type { Session } from '../levels/session'
const icons = {
  Play,
  Map,
  Settings,
  Keyboard,
  Info,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  MapPin,
  ArrowRight,
  RotateCcw,
  House,
  Pause,
  Heart,
  Zap,
  LockKeyhole,
  Star,
  Shield,
  Target,
  Flame,
  Clock,
  ChevronLeft,
  Trophy,
  TriangleAlert,
  Wind,
  HandFist,
  Footprints,
  ChevronsUp,
  Hand,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Camera,
  Crosshair,
  MoveHorizontal,
  Armchair,
  CupSoda,
  Popcorn,
  Eye,
  LogOut,
  LogIn,
  CircleStop,
  Megaphone,
  Smartphone,
  FastForward,
  ArrowUpRight,
  Move,
  CircleGauge,
}
type Icon = keyof typeof icons
export const icon = (k: Icon) =>
  `<svg viewBox="0 0 24 24" fill="${['Play', 'Heart', 'Zap', 'Star'].includes(k) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    k
  ]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([n, v]) => n + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')}</svg>`
export const ui = document.querySelector<HTMLElement>('#ui')!
export const seconds = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
function button(id: string, title: string, k: Icon, main = false) {
  return `<button class="choice ${main ? 'primary' : ''}" data-do="${id}"><b>${icon(k)}<span>${title}</span></b></button>`
}
const touch = () => document.documentElement.classList.contains('touch')
const controls = () =>
  touch() ? button('keys', 'שליטה במגע', 'Smartphone') : button('keys', 'מקשים', 'Keyboard')
export function utilities() {
  const el = document.querySelector('#utils')
  if (el)
    el.innerHTML = `<button class="square" data-do="sound" title="${save.settings.muted ? 'הפעלת שמע' : 'השתקה'}">${icon(save.settings.muted ? 'VolumeX' : 'Volume2')}</button><button class="square" data-do="full" title="מסך מלא">${icon(document.fullscreenElement ? 'Minimize' : 'Maximize')}</button>`
  if (!document.fullscreenEnabled) el?.querySelector('[data-do="full"]')?.remove()
}
const logo = `<div class="logo" role="img" aria-label="עושים פה סדר">
<svg viewBox="0 0 540 307" aria-hidden="true">
<defs>
<linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff369"/><stop offset=".53" stop-color="#ffda00"/><stop offset="1" stop-color="#ff9600"/></linearGradient>
<linearGradient id="ice" x2="0" y2="1"><stop offset=".52" stop-color="white"/><stop offset="1" stop-color="#c6ebff"/></linearGradient>
<g id="letters" text-anchor="middle" direction="rtl" font-weight="900"><text x="276" y="109" font-size="106" textLength="422" lengthAdjust="spacingAndGlyphs">עושים פה</text><text x="266" y="248" font-size="220" textLength="392" lengthAdjust="spacingAndGlyphs">סדר</text></g>
</defs>
<g transform="translate(37 0) skewX(-8)" stroke-linejoin="round">
<path fill="#fc4427" stroke="#081e41" stroke-width="9" d="M10 271 Q261 231 516 261 L449 272 L483 279 Q235 264 77 294 L104 279Z"/>
<use href="#letters" stroke="#061e40" stroke-width="26" fill="#061e40" y="10"/>
<use href="#letters" stroke="#061e40" stroke-width="23" fill="#061e40"/>
<use href="#letters" stroke="#15427a" stroke-width="5" fill="#15427a" y="7"/>
<g text-anchor="middle" direction="rtl" font-weight="900" paint-order="stroke" stroke-width="3">
<text x="276" y="109" font-size="106" textLength="422" lengthAdjust="spacingAndGlyphs" stroke="white" fill="url(#ice)">עושים פה</text>
<text x="266" y="248" font-size="220" textLength="392" lengthAdjust="spacingAndGlyphs" stroke="#ffdc23" fill="url(#gold)">סדר</text></g>
<g fill="#ffdb18" stroke="#081e41" stroke-width="6"><path d="M48 89 4 60 19 47Z M50 65 30 21 50 17Z M473 136 527 109 526 128Z M475 148 518 151 508 170Z"/></g></g></svg></div>`
export function home() {
  ui.className = 'home'
  ui.innerHTML = `<div id="utils"></div><section class="rack">${logo}<nav>
 ${button('start', 'התחלת משחק', 'Play', true)}
 ${button('levels', 'בחירת שלב', 'Map')}
 ${button('settings', 'הגדרות', 'Settings')}
 ${controls()}
 ${button('about', 'אודות', 'Info')}</nav></section>
 <div class="place">${icon('MapPin')} ימית 2000, חולון</div>`
  utilities()
}
const back = `<button data-do="back" class="back">${icon('ArrowRight')} חזרה</button>`
function panel(title: string, body: string, cls = '', close = true) {
  ui.className = 'shade'
  ui.innerHTML = `<section class="panel ${cls}">${close ? back : ''}<h1>${title}</h1>${body}</section>`
}
export function pause(checkpoint = false) {
  panel(
    'הפסקה',
    `<nav>${button('resume', 'המשך', 'Play', true)}${button('restart', checkpoint ? 'חזרה לנקודת השמירה' : 'התחלה מחדש', 'RotateCcw')}${button('settings', 'הגדרות', 'Settings')}${controls()}${button('home', 'חזרה לתפריט הראשי', 'House')}</nav>`,
    'small',
    false,
  )
}
export function settings() {
  const options = ['נמוכה', 'בינונית', 'גבוהה', 'מרבית']
  const fields = {
    touchOpacity: ['אטימות כפתורי המגע', 35, 100, 1],
    sensitivity: [touch() ? 'רגישות המבט' : 'רגישות עכבר', 0.25, 2.5, 0.05],
    distance: ['מרחק מצלמה', 3, 10, 0.1],
    music: ['מוזיקה', 0, 100, 1],
    effects: ['אפקטים', 0, 100, 1],
    ambience: ['צלילי סביבה', 0, 100, 1],
    voices: ['קולות דמויות', 0, 100, 1],
    reducedFlash: ['הפחתת הבהובים', 0, 1, 1],
    catchScale: ['הרחבת חלון התפיסה', 1, 2, 0.25],
    audience: ['קהל באולם בכניסה הבאה', 50, 100, 10],
    filmQuality: ['חדות ההקרנה', 0, 2, 1],
    particles: ['כמות חלקיקים', 80, 320, 40],
    light: ['תאורת מסך דינמית', 0, 1, 1],
    liquid: ['אפקטים של קולה', 0, 1, 1],
    post: ['אפקטים של הקרנה', 0, 1, 1],
  } as const
  panel(
    'הגדרות',
    `<div class="rows"><label>איכות גרפיקה<select data-set="quality">${options.map((s, i) => '<option ' + (save.settings.quality === i ? 'selected' : '') + ' value="' + i + '">' + s + '</option>').join('')}</select></label>${(
      Object.keys(fields) as (keyof typeof fields)[]
    )
      .map((k) => {
        if (k === 'touchOpacity' && !touch()) return ''
        const [name, min, max, step] = fields[k]
        return (
          '<label>' +
          name +
          '<input type="range" data-set="' +
          k +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          save.settings[k] +
          '"><output>' +
          save.settings[k] +
          '</output></label>'
        )
      })
      .join('')}</div>`,
  )
}
export function keys(capture?: Action) {
  if (touch() && !capture)
    return panel(
      'שליטה במגע',
      `<div class="gesture-guide">
  <p>${icon('Move')}<span><b>תנועה ומבט</b> גררו משמאל למטה לתנועה, עד הקצה לריצה. גררו בשטח הפנוי כדי להסתכל סביב.</span></p>
  <p>${icon('HandFist')}<span><b>קרב</b> הקישו ברצף לשילוב מכות. החזיקו את המגן להגנה או את התרסיס לריסוס. התקרבו לחפץ כדי להרים אותו.</span></p>
  <p>${icon('CircleGauge')}<span><b>נהיגה</b> היגוי משמאל ודוושות מימין. החזיקו את הבלם לנסיעה לאחור. עצרו כדי לצאת מהרכב.</span></p>
  <p>${icon('CupSoda')}<span><b>קולנוע</b> הטו לצד לחמיקה או למטה להתכופפות. לחצו על מעבר תוך כדי הטיה להחלפת מושב. תפסו בירוק, החזיקו לטעינה ושחררו לזריקה. אפשר לגרור לכיוון או לבחור מטרה.</span></p>
  </div>`,
    )

  panel(
    'מקשים',
    `<p>${capture ? 'לחצו על מקש חדש או על Esc לביטול' : 'ללא עכבר · חצים למבט · Z ו־X לפעולה קלה וכבדה · L למעבר בין מטרות באולם · ‎+/− לתקריב<br>לחצו על מקש כדי להחליף אותו'}</p><div class="binds">${(Object.keys(bindings) as Action[]).map((k) => '<button data-do="key-' + k + '">' + bindings[k][1] + '<kbd>' + (capture === k ? '…' : keyLabel(save.keys[k])) + '</kbd></button>').join('')}</div><button data-do="defaults" class="reset">שחזור ברירות מחדל</button>`,
    'wide',
  )
}
export function about() {
  panel(
    'אודות',
    `<p>עושים פה סדר הוא משחק פעולה סאטירי ישראלי. באתם לתפוס כיסא בבריכה וגיליתם שהכיסאות עפים אליכם.</p><p>${touch() ? 'כשהכיסא ביד, לחצו על תקיפה כדי להכות בו או כוונו ליריב ולחצו על זריקה.' : 'כשהכיסא ביד, לחיצה שמאלית מכה בו. כדי לזרוק אותו, כוונו אל יריב ולחצו על מקש הזריקה.'}</p><p>שרדו שלושה גלים, התחמקו מהכיסאות ועצרו את המתפרעים. בין הגלים חפשו ערכת עזרה ראשונה ומכל גז פלפל.</p><p>הדמויות והאירוע בדיוניים. עיצוב הפארק מבוסס על תמונות מימית 2000 בחולון.</p><p>דיבוב עברי ב״מלחמת החניות״ ובאולם 7 באדיבות <bdi>elevenlabs.io</bdi> ו־<bdi>Microsoft</bdi>. אפשר לכוון את עוצמת הדיבוב בהגדרות תחת ״קולות דמויות״.</p>`,
  )
}
function stars(n: number) {
  return (
    '<div class="stars">' +
    [1, 2, 3].map((i) => '<i class="' + (i <= n ? 'won' : '') + '">' + icon('Star') + '</i>').join('') +
    '</div>'
  )
}
export function levels(l: LevelDefinition) {
  panel(
    'בחירת שלב',
    `<div class="select"><div class="map">
 <svg viewBox="0 0 320 430"><defs><pattern id="grid" width="35" height="35" patternUnits="userSpaceOnUse"><path d="M35 0H0V35" fill="none" stroke="#ffffff36"/></pattern></defs>
 <path fill="#1083bd" d="M0 0H320V430H0Z"/><path fill="url(#grid)" d="M0 0H320V430H0Z"/>
 <path fill="#ffdc88" stroke="white" stroke-width="4" d="M164 46 204 60 224 41 233 14 246 19 245 76 222 99 221 131 204 155 211 200 194 247 174 287 168 343 154 410 77 226 111 193 129 152 144 94 159 83Z"/>
 <path fill="#85c952" d="M167 51 207 65 229 40 235 22 241 24 238 77 218 97 205 125 181 131 128 166 147 93 164 83Z"/>
 <path fill="#1083bd" d="M203 179 214 180 204 223 197 222Z M218 91Q238 79 221 108Q210 104 218 91"/>
 <path fill="none" stroke="#ad7744" stroke-dasharray="4 6" stroke-width="3" d="M158 77Q123 189 179 175T155 386"/></svg>
 ${[
   ['חיפה', 49, 19],
   ['ירושלים', 59, 40],
   ['אילת', 47, 89],
 ]
   .map(([t, x, y]) => '<span style="left:' + x + '%;top:' + y + '%">' + icon('LockKeyhole') + t + '</span>')
   .join('')}
 <button class="marker" data-do="${l.finish === 'cinema' ? 'selectPark' : 'start'}">${icon('MapPin')} חולון</button><button class="marker rishon" data-do="selectCinema" ${save.stars.holon_parking_conflict ? '' : 'disabled'}>${icon(save.stars.holon_parking_conflict ? 'MapPin' : 'LockKeyhole')} ראשון לציון</button></div>
 <article><div class="stages"><button data-do="selectPark" class="${l.finish === 'clear' ? 'current' : ''}">1 · ימית 2000</button><button data-do="selectStreet" class="${l.finish === 'mission' ? 'current' : ''}" ${save.stars.holon ? '' : 'disabled'}>${save.stars.holon ? '' : icon('LockKeyhole')} 2 · מלחמת החניות</button><button data-do="selectCinema" class="${l.finish === 'cinema' ? 'current' : ''}" ${save.stars.holon_parking_conflict ? '' : 'disabled'}>${save.stars.holon_parking_conflict ? '' : icon('LockKeyhole')} 3 · סינמה סיטי</button></div><h2>${l.location}</h2><strong>${l.city} • ${l.event}</strong>${stars(save.stars[l.id] || 0)}<p>${l.description}</p>${save.best[l.id] ? '<p>שיא אישי ' + save.best[l.id] + '</p>' : ''}${button('start', 'התחלת משחק', 'Play', true)}${l.finish === 'mission' && save.checkpoint ? button('checkpoint', 'המשך מנקודת השמירה', 'RotateCcw') : ''}${l.finish === 'cinema' && save.theater ? button('cinemaCheckpoint', 'המשך מנקודת השמירה', 'RotateCcw') : ''}${l.finish === 'mission' && !save.stars.holon_parking_conflict ? '<p>סיימו את מלחמת החניות כדי לפתוח את אולם 7</p>' : ''}${!save.stars.holon ? '<p>סיימו את ימית 2000 כדי לפתוח את שלב 2</p>' : ''}</article></div>`,
    'wide',
  )
}
export function results(s: Session) {
  const w = s.ended === 'win',
    stats = s.stats
  if (s.theater) {
    const m = s.theater,
      d = m.stats
    const items = [
      ['מתפרעים שנוטרלו', d.kills],
      ['התחמקויות מפופקורן', d.dodged],
      ['כוסות שנתפסו', d.caught],
      ['תפיסות מושלמות', d.perfect],
      ['התחמקויות מושלמות', d.perfectDodge],
      ['פגיעות בהחזרה', d.hits],
      ['פגיעות בקהל', d.civilians],
      ['רצף שיא', d.longest],
      ['חיים שנותרו', s.hero.hp],
      ['זמן', seconds(d.time)],
      ['גרגרי פופקורן שבוזבזו', d.popcorn],
      ['ליטרים של קולה שנשפכו', d.liters.toFixed(1)],
      ['פעמים שאמרו ששש', m.audience.shush],
      ['אחוז הסרט שראית', Math.round((d.watch / Math.max(1, d.time)) * 100) + '%'],
      ['מחיר הקומבו שהלך לפח', '70 ₪'],
      ['ניקוד סופי', d.score],
    ]
    return panel(
      w ? 'השלב הושלם!' : 'הקולה עליכם!',
      `<b>שקט, מתחיל הסרט!</b>${w ? stars(s.rating) : ''}${w && s.rating === 3 ? '<strong>★ הסדרן של המדינה</strong>' : ''}<div class="summary">${items.map(([k, v]) => '<label>' + k + '<strong>' + v + '</strong></label>').join('')}</div><nav>${button('restart', w ? 'שחקו שוב' : 'חזרה לנקודת השמירה', 'RotateCcw', true)}${button('home', 'לתפריט', 'House')}</nav>`,
      'wide result2 hallResult',
      false,
    )
  }
  panel(
    s.mission && w ? 'השלב הושלם!' : w ? 'הסדר הוחזר!' : 'זה לא הלך כמתוכנן...',
    `${s.mission ? `<b>מלחמת החניות</b><p>${w ? 'חניה נמצאה: 1 · עלות החניה: 250 ₪' : s.mission.engineFailure ? 'הרכב הושבת' : 'נסו שוב'}</p>` : ''}${w ? stars(s.rating) : ''}<div class="summary">${[
      ['זמן', seconds(stats.time)],
      ['מתפרעים שנעצרו', stats.kills],
      ['נזק שספגתם', stats.damage],
      ['חמיקות מוצלחות', stats.dodges],
      ...(s.mission
        ? [
            ['דיוק בחניה', s.mission.bay.accuracy + '%'],
            ['חמיקות מרכב', stats.vehicleDodges],
            ['רכבים שהושבתו', stats.disabled],
            ['קומבואים', stats.combos],
            ['חיים שנותרו', s.hero.hp],
          ]
        : [['כיסאות שחמקתם מהם', stats.avoided]]),
      ['קומבו שיא', stats.longest],
      ['ניקוד סופי', stats.score],
    ]
      .map(([n, v]) => '<label>' + n + '<strong>' + v + '</strong></label>')
      .join(
        '',
      )}</div><nav>${button('restart', w ? 'שחקו שוב' : 'נסה שוב', 'RotateCcw', true)}${button(w ? 'continue' : 'home', w ? 'המשך' : 'חזור לתפריט', w ? 'ChevronLeft' : 'House')}</nav>`,
    s.mission ? 'wide result2' : '',
    false,
  )
}
