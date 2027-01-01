export const speakers = {
  hero: 'אתם',
  shlomi: 'שלומי',
  friend: 'החבר של שלומי',
  driver: 'הנהג',
} as const

// A cue ID is also its audio filename. Subtitles, timing and casting live together.
export const lines = {
  search: { role: 'hero', words: 'כבר עשרים דקות אני מסתובב פה... מה ביקשתי, חניה?', seconds: 3.66 },
  deed: { role: 'hero', words: 'מה זאת אומרת שלך? יש עליה את השם שלך בטאבו?', seconds: 3.63 },
  milk: { role: 'hero', words: 'וואלה, רק רציתי לקנות חלב.', seconds: 2.27 },
  calm: { role: 'hero', words: 'כולה חניה, תרגע.', seconds: 2.2 },
  street: { role: 'hero', words: 'יש עוד אחת בסוף הרחוב.', seconds: 2.2 },
  monaco: { role: 'hero', words: 'אחי, אנחנו בחולון, לא במונקו.', seconds: 2.5 },
  only: { role: 'hero', words: 'אני רק רציתי לקנות חלב.', seconds: 2.2 },
  country: { role: 'hero', words: 'מה נהיה מהמדינה הזאת?', seconds: 2.2 },
  relief: { role: 'hero', words: 'סוף סוף אפשר ללכת לקנות חלב.', seconds: 3.2 },
  fine: { role: 'hero', words: 'מה?! מאתיים חמישים שקל?!', seconds: 3.1 },
  mine: { role: 'shlomi', words: 'אח שלי, מה אתה עושה?! זאת החניה שלי!', seconds: 3.26 },
  threat: { role: 'shlomi', words: 'אתה יודע עם מי אתה מתעסק בכלל?!', seconds: 2.48 },
  phone: { role: 'shlomi', words: 'איפה אתם? בואו מהר למרכז, יש פה אחד שעושה בעיות!', seconds: 3.54 },
  backup: { role: 'shlomi', words: 'חכו חכו, הנה החברים שלי מגיעים!', seconds: 3.05 },
  waiting: { role: 'shlomi', words: 'אחי, אני חיכיתי פה!', seconds: 2.2 },
  howlong: { role: 'shlomi', words: 'אתה יודע כמה זמן אני מחפש חניה?!', seconds: 2.5 },
  move: { role: 'shlomi', words: 'תוציא את האוטו עכשיו!', seconds: 2.2 },
  who: { role: 'shlomi', words: 'מי אתה בכלל?!', seconds: 2.2 },
  coming: { role: 'shlomi', words: "החבר'ה שלי בדרך!", seconds: 2.2 },
  first: { role: 'shlomi', words: 'אני הייתי פה לפניך!', seconds: 2.2 },
  rage: { role: 'shlomi', words: 'בגלל חניה!!!', seconds: 2.3 },
  what: { role: 'friend', words: 'מה קרה פה שלומי?', seconds: 2.2 },
  him: { role: 'friend', words: 'זה הוא?', seconds: 1.6 },
  everyone: { role: 'friend', words: 'בגלל זה קראת לכולם?!', seconds: 2.2 },
  drive: { role: 'driver', words: 'עזוב, אני מביא את האוטו!', seconds: 2.35 },
} as const
export type LineId = keyof typeof lines
export type Cue = { id: LineId }
const pools = {
  shlomi: ['waiting', 'howlong', 'move', 'who', 'coming', 'first'],
  friend: ['what', 'him', 'everyone'],
  hero: ['calm', 'street', 'monaco', 'only', 'country'],
} satisfies Record<string, LineId[]>

export class Script<K extends string> {
  cue?: { id: K }
  constructor(
    readonly script: Record<K, { role: string; words: string; seconds: number }>,
    readonly cast: Record<string, string>,
  ) {}
  life = 0
  cool = 0
  recent: K[] = []
  private pending?: K

  get speaker() {
    return this.cue ? this.cast[this.script[this.cue.id].role] : ''
  }
  get line() {
    return this.cue ? this.script[this.cue.id].words : ''
  }
  clear() {
    this.cue = this.pending = undefined
    this.life = this.cool = 0
  }
  say(id: K) {
    this.pending = undefined
    this.cue = { id }
    this.life = this.script[id].seconds
    this.cool = this.life + 3
  }
  afterLine(id: K) {
    if (this.cue) this.pending = id
    else this.say(id)
  }
  random(ids: K[]) {
    if (this.cool > 0) return
    const choices = ids.filter((id) => !this.recent.includes(id))
    if (!choices.length) return
    const id = choices[Math.floor(Math.random() * choices.length)]
    this.recent = [...this.recent.slice(-1), id]
    this.say(id)
  }
  tick(dt: number) {
    this.life -= dt
    this.cool -= dt
    if (this.life <= 0) {
      this.cue = undefined
      if (this.pending) this.say(this.pending)
    }
  }
}

export class Dialogue extends Script<LineId> {
  constructor() {
    super(lines, speakers)
  }
  bark(role: keyof typeof pools) {
    this.random(pools[role])
  }
}
