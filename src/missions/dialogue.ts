export const pools = {
  שלומי: [
    'אחי, אני חיכיתי פה!',
    'אתה יודע כמה זמן אני מחפש חניה?!',
    'תוציא את האוטו עכשיו!',
    'מי אתה בכלל?!',
    "החבר'ה שלי בדרך!",
    'אני הייתי פה לפניך!',
  ],
  'החבר׳ה': ['מה קרה פה שלומי?', 'זה הוא?', 'בגלל זה קראת לכולם?!', 'עזוב, אני מביא את האוטו!'],
  אתם: [
    'כולה חניה, תרגע.',
    'יש עוד אחת בסוף הרחוב.',
    'אחי, אנחנו בחולון, לא במונקו.',
    'אני רק רציתי לקנות חלב.',
    'מה נהיה מהמדינה הזאת?',
  ],
}
export type Speaker = keyof typeof pools
export class Dialogue {
  speaker: Speaker = 'אתם'
  line = ''
  life = 0
  cool = 0
  recent: string[] = []
  voice?: (clip: string) => void
  say(name: Speaker, line: string, time = 2.6, voice?: string) {
    this.speaker = name
    this.line = line
    this.life = time
    this.cool = time + 3
    if (voice) this.voice?.(voice)
  }
  bark(name: Speaker) {
    if (this.cool > 0) return
    const choices = pools[name].filter((l) => !this.recent.includes(l))
    if (!choices.length) return
    const line = choices[Math.floor(Math.random() * choices.length)]
    this.recent = [...this.recent.slice(-2), line]
    this.say(name, line, 2.2)
  }
  tick(dt: number) {
    this.life -= dt
    this.cool -= dt
    if (this.life <= 0) this.line = ''
  }
}
