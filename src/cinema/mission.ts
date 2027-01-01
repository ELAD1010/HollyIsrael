import { MathUtils as M, Vector3 as V } from 'three'
import type { Session } from '../levels/session'
import type { Input } from '../core/input'
import { save } from '../core/save'
import { Phases, type Phase } from '../missions/phases'
import { CinemaDialogue, type Key } from './lines'
import { MovieTimeline, filmEvents } from './timeline'
import { AudienceManager, SeatedPlayerController, seat, walkOut, movePath, entrance } from './seating'
import { CinemaEnemyAI, CinemaEncounterManager } from './encounter'
import {
  CatchableProjectileSystem,
  catchGrade,
  DebrisPool,
  impact,
  cupDamage,
  isCup,
  pointOnArc,
  solid,
  type Cup,
  type Drink,
  type Drop,
  type Flight,
  type Snack,
} from './projectiles'

type Id =
  | 'outside'
  | 'lobby'
  | 'settle'
  | 'watch'
  | 'noise'
  | 'argue'
  | 'popcorn'
  | 'cola'
  | 'battle'
  | 'intro'
  | 'boss'
  | 'finish'
  | 'usher'
  | 'exit'
  | 'ending'
const fresh = () => ({
  score: 0,
  kills: 0,
  dodged: 0,
  caught: 0,
  perfect: 0,
  perfectDodge: 0,
  hits: 0,
  civilians: 0,
  longest: 0,
  popcorn: 0,
  liters: 0,
  time: 0,
  watch: 0,
})
export type TheaterSave = {
  phase: Id
  hp: number
  col: number
  stats: ReturnType<typeof fresh>
  film: number
  irritation: number
  shush: number
  health: number[]
  seats: number[][]
  drops: { x: number; life: number; kind: Cup; holder: boolean }[]
}
export const flashDuration = 2.2
export class CinemaMission {
  movie = new MovieTimeline()
  dialogue = new CinemaDialogue()
  player = new SeatedPlayerController()
  audience = new AudienceManager(save.settings.audience)
  foes = Array.from({ length: 8 }, (_, i) => new CinemaEnemyAI(i))
  boss = this.foes[7]
  ai = new CinemaEncounterManager(this)
  usher = new V(entrance.x, entrance.y, 25.8)
  usherPath: V[] = []
  shots: CatchableProjectileSystem
  debris = new DebrisPool()
  phases: Phases<Id>
  stats = fresh()
  checkpoint?: TheaterSave
  drops: Drop[] = []
  held?: Drink
  splat = 0
  glare = 0
  bulbTime = 0
  readonly flashOrigin = new V()
  shake = 0
  flashTimer = 0
  keyboardTarget?: CinemaEnemyAI
  slow = 0
  clock = 0
  message = ''
  duration = 0
  chain = 0
  comboLife = 0
  gotIt = false
  returned = false
  finisher = false
  bucket = false
  shadow = 0
  alertTime = 0
  fx: Session['fx']
  constructor(public s: Session) {
    this.fx = s.fx
    this.shots = new CatchableProjectileSystem(s.world)
    const say = (id: Key) => this.dialogue.say(id)
    const scene = (
      objective: string,
      length: number,
      next: Id,
      enter?: () => void,
      tick?: (dt: number) => void,
    ): Phase<Id> => ({
      objective,
      cinematic: true,
      next,
      enter,
      tick,
      complete: () => this.time >= length - 1e-6,
    })
    const at = (time: number, dt: number) => this.time >= time && this.time - dt < time
    const tutorial = (objective: string, next: Id, complete: () => boolean): Phase<Id> => ({
      objective,
      next,
      checkpoint: true,
      enter: () => this.beginRound(),
      complete,
    })
    this.phases = new Phases<Id>(
      {
        outside: scene('ראשון לציון  •  22:30', 5.4, 'lobby'),
        lobby: scene('סינמה סיטי', 6.3, 'settle', () => say('price')),
        settle: scene('אולם 7', 8.6, 'watch', undefined, (dt) => {
          if (at(0.15, dt)) this.fx('door', new V(entrance.x, entrance.y, entrance.z))
          if (at(4.7, dt)) say('peace')
          if (at(3.9, dt)) this.fx('fold', this.player.pos)
        }),
        watch: {
          objective: 'הפקק האחרון',
          enter: () => {
            this.movie.time = 0
            this.player.face(false)
            this.dialogue.clear()
          },
          tick: (dt) => {
            if (at(1.05, dt)) say('me')
          },
          complete: () => this.time >= 12,
          next: 'noise',
        },
        noise: {
          objective: 'מה קורה שם מאחור?',
          next: 'argue',
          complete: () => this.time > 17.2,
          tick: (dt) => {
            const f = this.foes
            if (at(0.25, dt)) {
              f[1].set('Laugh', 2.7)
              this.fx('laugh', f[1].pos)
              this.annoy(4)
            }
            if (at(2.3, dt)) this.fx('ringtone', f[4].pos)
            if (at(3.3, dt)) {
              f[4].set('TalkLoudly', 4.25)
              say('talk')
              this.annoy(6)
            }
            if (at(6.55, dt)) {
              f[4].set('UsePhone', 9)
              this.flashTimer = 1.25
            }
            if (at(7.6, dt) || at(9.4, dt) || at(15.65, dt)) {
              const big = this.time > 15
              const a = f[big ? 3 : 0]
              a.set('ThrowPopcorn', 0.65)
              this.incoming(
                a,
                big ? 'bucket' : this.time > 9 ? 'handful' : 'popcorn',
                this.player.pos.clone().add(new V(big ? 0.68 : 0.16, this.time > 9 ? 1.53 : 1.22, 0)),
              )
            }
            if (at(11.55, dt)) {
              say('please')
              this.annoy(8)
              const person = this.audience.people.find((p) => p.row === 4)
              if (person) {
                person.mode = 'turn'
                person.time = 3
              }
            }
            if (at(14, dt)) {
              this.fx('laugh', f[0].pos)
              f[0].set('Laugh', 2)
            }
          },
        },
        argue: scene(
          'נא לשמור על השקט',
          13.64,
          'popcorn',
          () => {
            this.player.settle()
            this.glare = this.bulbTime = this.flashTimer = 0
            this.player.face(true)
            say('quiet')
            this.shots.clear()
          },
          (dt) => {
            if (at(3.02, dt)) {
              say('buy')
              this.foes[2].set('TalkLoudly', 3.4)
            }
            if (at(6.4, dt)) {
              this.fx('laugh', this.boss.pos)
              this.foes[1].set('Laugh', 1.45)
              this.foes[4].set('UsePhone', 2.2)
            }
            if (at(7.36, dt)) say('safari')
            if (at(11.14, dt)) {
              say('pop')
              this.boss.set('TauntPlayer', 3, 'bucket')
            }
          },
        ),
        popcorn: tutorial('התחמקו מהפופקורן!', 'cola', () => this.stats.dodged > 0),
        cola: tutorial('תפסו את כוס הקולה', 'battle', () => this.gotIt && this.returned),
        battle: {
          ...tutorial('החזירו להם את הקולה', 'intro', () => this.foes.slice(0, 7).every((f) => !f.hp)),
          enter: () => {
            this.beginRound()
            this.addDrop('medium', true)
            this.addDrop('small', true)
          },
        },
        intro: scene('ליאור קומבו XL', 4.25, 'boss', () => {
          this.shots.clear()
          this.held = undefined
          this.duration = 0
          this.glare = this.bulbTime = this.flashTimer = 0
          this.player.settle()
          this.boss.set('TauntPlayer', 4.3, 'bucket')
          say('combo')
        }),
        boss: {
          ...tutorial('הביסו את ליאור קומבו XL', 'finish', () => this.boss.hp === 0),
          enter: () => {
            this.beginRound()
            this.ai.phase = 1
            this.s.hero.hp = Math.max(65, this.s.hero.hp)
            this.addDrop('large', true)
          },
        },
        finish: scene(
          'כל המתפרעים נוטרלו',
          3.2,
          'usher',
          () => {
            this.shots.clear()
            this.held = undefined
            this.player.settle()
            this.duration = 0
            this.dialogue.clear()
            this.bucket = this.finisher
            if (this.finisher) {
              this.fx('splash', this.boss.pos)
              this.debris.burst(this.boss.center, true, save.settings.particles, true)
            }
            this.fx('clap', this.player.pos)
          },
          (dt) => {
            if (at(0.48, dt) && this.finisher) this.bucket = true
          },
        ),
        usher: scene(
          'הסדרן הגיע',
          12.2,
          'exit',
          () => {
            this.fx('door', this.usher)
            this.usherPath = [
              new V(entrance.x, entrance.y, entrance.lane),
              new V(-0.22, entrance.y, entrance.lane),
              new V(-0.22, 3.24, 13.44),
            ]
          },
          (dt) => {
            if (at(1.45, dt)) say('out')
            if (at(6.8, dt)) say('innocent')
            if (at(9.97, dt)) say('yes')
          },
        ),
        exit: {
          cinematic: true,
          objective: 'כולם החוצה',
          next: 'ending',
          enter: () => {
            this.bucket = false
            this.usherPath = walkOut(this.usher).slice(2)
            this.foes.forEach((f) => {
              f.way = walkOut(f.pos)
              f.set('FollowUsher', 0)
            })
          },
          tick: (dt) => {
            if (at(1.55, dt)) say('take')
            if (at(3.8, dt)) say('go')
          },
          complete: () => this.time > 6 && this.foes.every((f) => !f.way.length) && !this.usherPath.length,
        },
        ending: {
          objective: 'שקט, מתחיל הסרט!',
          cinematic: true,
          enter: () => {
            this.fx('clap', this.player.pos)
            this.player.face(false)
            this.player.settle()
            this.player.act('eat', 2.8)
            say('watch')
          },
          tick: (dt) => {
            if (at(2.75, dt)) this.movie.credits = 0
            if (at(5.2, dt)) say('really')
            if (this.time >= 8.1) this.win()
          },
        },
      },
      (id) => this.store(id),
      () => (s.ended = 'lost'),
    )
    this.phases.go('outside')
  }
  get phase() {
    return this.phases.current
  }
  get time() {
    return this.phases.time
  }
  get cinematic() {
    return !!this.phases.active.cinematic
  }
  get battle() {
    return ['popcorn', 'cola', 'battle', 'boss'].includes(this.phase)
  }
  get targets() {
    return this.foes.filter((f) => f.hp && (f === this.boss) === (this.phase === 'boss'))
  }
  get threat() {
    return this.shots.nearest
  }
  get cupInReach() {
    const n = this.threat
    return !!n && isCup(n.kind) && Math.abs(n.end.x - this.player.pos.x) < 1.08
  }
  get canCatch() {
    return !this.held && this.cupInReach && catchGrade(this.threat!.left, save.settings.catchScale) !== 'miss'
  }
  get nearby() {
    return this.drops.find((d) => d.pos.distanceTo(this.player.pos) < 1.56)
  }
  get rating() {
    return this.stats.kills === 8 && this.s.hero.hp >= 55 && !this.stats.civilians && this.stats.perfect > 0
      ? 3
      : this.s.hero.hp >= 24
        ? 2
        : 1
  }
  get objective() {
    if (this.held && this.battle) return 'החזירו להם את הקולה'
    if (this.phase === 'cola' && this.returned && !this.gotIt) return 'עכשיו תפסו את הכוס'
    return this.phases.active.objective
  }
  get outside() {
    return this.phase === 'outside' || this.phase === 'lobby'
  }
  get closing() {
    return ['finish', 'usher', 'exit', 'ending'].includes(this.phase)
  }
  beginRound() {
    this.shots.clear()
    this.ai.reset()
    this.player.settle()
    this.player.face(true)
    this.dialogue.clear()
    this.held = undefined
    this.flashTimer = 0
    this.keyboardTarget = undefined
    this.shake = 0
    this.glare = this.bulbTime = 0
    this.splat = 0
    this.s.hero.hp = Math.max(45, this.s.hero.hp)
  }
  store(phase: Id) {
    this.checkpoint = {
      phase,
      hp: this.s.hero.hp,
      col: this.player.col,
      stats: { ...this.stats },
      film: this.movie.time,
      irritation: this.audience.irritation,
      shush: this.audience.shush,
      health: this.foes.map((f) => f.hp),
      seats: this.foes.map((f) => f.pos.toArray()),
      drops: this.drops.map((d) => ({ x: d.pos.x, life: d.life, kind: d.kind, holder: d.holder })),
    }
  }
  restore(data: TheaterSave) {
    this.phases.current = data.phase
    this.phases.time = 0
    this.beginRound()
    this.checkpoint = data
    this.player.col = data.col
    this.player.pos.copy(seat(4, data.col))
    this.s.hero.hp = data.hp
    this.movie.time = data.film
    this.stats = { ...data.stats }
    this.audience.annoy(data.irritation)
    this.audience.shush = data.shush
    this.foes.forEach((f, i) => {
      f.hp = data.health[i]
      f.pos.fromArray(data.seats[i])
      if (!f.hp) {
        f.soaked = true
        f.set('Neutralized', 0)
      }
    })
    this.drops = data.drops.map((d) => ({
      ...d,
      pos: new V(d.x, this.player.pos.y + (d.holder ? 0.71 : 0.5), this.player.pos.z - 0.16),
    }))
    this.notice('חזרה לנקודת השמירה')
  }
  win() {
    if (this.s.ended) return
    this.stats.score +=
      this.s.level.reward + this.s.hero.hp * 10 + Math.round((100 - this.audience.irritation) * 6)
    this.s.stats.score = this.stats.score
    this.s.ended = 'win'
    this.fx('victory', this.player.pos)
  }
  skip() {
    if (['outside', 'lobby', 'settle'].includes(this.phase)) this.phases.go('watch')
    else if (['watch', 'noise', 'argue'].includes(this.phase)) this.phases.go('popcorn')
    else if (this.phase === 'intro') this.phases.go('boss')
    else if (this.closing) {
      this.foes.forEach((f) => {
        f.way = []
        f.pos.copy(walkOut(f.pos).at(-1)!)
        f.set('FollowUsher', 0)
      })
      this.usher.set(entrance.x, entrance.y, 26)
      this.usherPath = []
      this.movie.credits = 4
      this.win()
    }
    this.dialogue.clear()
  }
  notice(text: string, t = 1.6) {
    this.message = text
    this.duration = t
  }
  bark(pool: Key[]) {
    if (!this.cinematic && this.dialogue.cool <= 0) this.dialogue.random(pool)
  }
  annoy(n: number) {
    const before = this.audience.irritation
    this.audience.annoy(n)
    for (const [threshold, id] of [
      [25, 'a1'],
      [50, 'a4'],
      [75, 'a3'],
      [100, 'a7'],
    ] as const)
      if (before < threshold && this.audience.irritation >= threshold) {
        this.dialogue.afterLine(id)
        this.notice(threshold === 100 ? 'הסדרן בדרך!' : 'מד העצבים עלה ל־' + threshold + '%')
      }
  }
  addDrop(kind: Cup, holder = false) {
    if (this.drops.length >= 4) this.drops.shift()
    const x = this.player.pos.x + (this.drops.length % 2 ? -0.56 : 0.53)
    this.drops.push({
      kind,
      holder,
      life: holder ? 999 : 13,
      pos: new V(x, this.player.pos.y + (holder ? 0.71 : 0.5), this.player.pos.z - 0.16),
    })
  }
  incoming(f: CinemaEnemyAI, kind: Snack, goal: V, special = false) {
    const duration = special
      ? 1.44
      : isCup(kind)
        ? 1.18
        : kind === 'bucket'
          ? 1.37
          : kind === 'popcorn'
            ? 0.76
            : 0.93
    this.shots.launch(kind, f.center.add(new V(-0.15, 0.26, -0.24)), goal, duration, f.id, special)
    this.fx('whoosh', f.pos)
  }
  bonus(n: number) {
    this.chain++
    this.comboLife = 6
    this.stats.longest = Math.max(this.stats.longest, this.chain)
    this.stats.score += Math.round(n * Math.min(3, 1 + 0.15 * (this.chain - 1)))
  }
  // Reticle ray intersects the raked rows. Assist snaps only within a small angle.
  get aim() {
    const p = this.player,
      o = p.pos.clone().add(new V(0, 1.25, 0))
    const a = p.yaw + (p.rear ? 0 : Math.PI)
    const ray = new V(-Math.sin(a), Math.tan(p.pitch + 0.242), Math.cos(a))
    let target: CinemaEnemyAI | undefined,
      dist = 0.152
    for (const f of this.targets) {
      const d = f.center.sub(o).normalize().distanceTo(ray.clone().normalize())
      if (d < dist) {
        target = f
        dist = d
      }
    }
    const end = target ? target.center : o.clone().addScaledVector(ray, 11)
    const start = p.center.add(new V(-0.2, 0.27, 0.1))
    const time = 0.9 - M.clamp(p.charge, 0, 0.8) * 0.24
    const points = Array.from({ length: 28 }, (_, i) => pointOnArc(start, end, time, i / 27))
    let color = target ? 0x53ff9a : 0xffc641
    for (const q of points) {
      if (solid(q)) {
        color = 0xffc641
        break
      }
      if (this.civilian(q)) {
        color = 0xff3838
        break
      }
    }
    return { target, start, end, time, points, color }
  }
  civilian(pos: V) {
    return this.audience.people.find(
      (p) =>
        !p.left &&
        Math.abs(pos.x - p.pos.x) < 0.42 &&
        Math.abs(pos.z - p.pos.z) < 0.44 &&
        pos.y > p.pos.y + 0.5 &&
        pos.y < p.pos.y + (p.mode === 'duck' ? 0.87 : 1.58),
    )
  }
  control(dt: number, k: Input) {
    const p = this.player,
      n = this.threat
    p.update(dt, k, this.battle, (col) =>
      this.audience.people.some((a) => a.row === 4 && a.col === col && !a.left),
    )
    if (p.action === 'shift' && p.actionTime > 0.44) this.fx('fold', p.pos)
    if (!this.battle) {
      if (k.pressed('use') || k.pressed('kick')) {
        p.act(k.pressed('use') ? 'eat' : 'drink', 1.24)
        this.fx(p.action, p.pos)
      }
      return
    }
    if (k.dx || k.dy || !p.rear) this.keyboardTarget = undefined
    if (k.shortcut?.('KeyL') || k.touchEdges?.has('target')) {
      const choices = this.targets
      if (!p.rear) p.face(true)
      const previous = this.keyboardTarget ? choices.indexOf(this.keyboardTarget) : -1
      this.keyboardTarget = choices[(previous + 1) % choices.length]
    }
    if (this.keyboardTarget && !this.keyboardTarget.hp) this.keyboardTarget = this.targets[0]
    if (this.keyboardTarget) {
      const v = this.keyboardTarget.center.sub(p.pos)
      p.yaw = -Math.atan2(v.x, v.z)
      p.pitch = Math.atan2(v.y - 1.25, Math.hypot(v.x, v.z)) - 0.242
    }
    if (k.pressed('use') && n && isCup(n.kind) && this.canCatch) {
      const perfect = catchGrade(n.left, save.settings.catchScale) === 'perfect'
      this.held = { kind: n.kind, perfect, special: n.special }
      this.shots.remove(n)
      this.gotIt = true
      this.stats.caught++
      p.act('catch', 0.44)
      this.bonus(perfect ? 220 : 85)
      this.fx(perfect ? 'evade' : 'ice', p.pos)
      this.notice(perfect ? 'תפיסה מושלמת!' : 'תפסתם! כוונו והחזירו')
      if (perfect) {
        this.stats.perfect++
        this.slow = 0.26
      }
      this.bark(['p8', 'h5'])
    } else if (k.pressed('kick') && !this.held && this.nearby) {
      const d = this.nearby
      this.held = { kind: d.kind, perfect: false, special: false }
      this.drops.splice(this.drops.indexOf(d), 1)
      p.act('grab', 0.34)
      this.fx('ice', p.pos)
    }
    if (p.protect) this.splat = Math.max(0, this.splat - dt * 3.6)
    if (this.held) {
      if (k.pressed('light') || k.pressed('throw')) p.charge = 0
      if (p.charge >= 0) {
        p.charge += dt
        if (!k.held('light') && !k.held('throw')) {
          const a = this.aim
          this.shots.launch(this.held.kind, a.start, a.end, a.time, -1, this.held.special, this.held.perfect)
          this.held = undefined
          p.charge = -1
          p.act('throw', 0.49)
          this.fx('whoosh', p.pos)
        }
      }
    } else p.charge = -1
  }

  damage(f: CinemaEnemyAI, n: number, hit: Flight) {
    if (f === this.boss) {
      const gate = [0, 143, 66, 0][this.ai.phase]
      f.hp = Math.max(gate, f.hp - n)
      if (hit.special && this.ai.phase === 3) {
        this.finisher = true
        f.hp = 0
      }
      if (gate && f.hp === gate) {
        this.ai.reset()
        this.ai.phase++
        this.ai.wait = 2.4
        if (this.ai.phase === 2) {
          const to = seat(8, 1)
          f.way = [
            f.pos.clone().add(new V(0, 0, -0.67)),
            new V(0.22, f.pos.y, f.pos.z - 0.67),
            new V(0.22, to.y, to.z - 0.67),
            to.clone().add(new V(0, 0, -0.67)),
            to,
          ]
          f.set('MoveToAdjacentSeat', 0)
          this.notice('ליאור מחליף שורה!')
        } else {
          this.dialogue.say('last')
          f.set('TauntPlayer', 2, 'xl')
        }
        return
      }
    } else {
      // Keep the last thrower active until the player has learned to catch.
      const teaching = this.phase === 'cola' && !this.gotIt && this.targets.length === 1
      f.hp = Math.max(teaching ? 1 : 0, f.hp - n)
    }
    f.soaked = true
    if (!f.hp) {
      this.stats.kills++
      this.bonus(350)
      f.set('Neutralized', 0)
      f.way = []
      this.fx('ko', f.pos)
    } else f.set('ReactToHit', 0.57)
  }
  splash(f: Flight, pos: V, target?: CinemaEnemyAI) {
    const cup = isCup(f.kind)
    this.fx(cup ? 'splash' : f.kind === 'bucket' ? 'clack' : 'crunch', pos)
    this.debris.burst(pos, cup && !!save.settings.liquid, save.settings.particles, f.kind === 'bucket' || cup)
    if (isCup(f.kind)) {
      this.stats.liters += cupDamage[f.kind] / 70
      if (f.from < 0) {
        const power = cupDamage[f.kind] * (f.perfect ? 1.5 : 1)
        for (const enemy of this.targets) {
          if (enemy === target || pos.distanceTo(enemy.center) < 1.48) {
            this.damage(enemy, power * (enemy === target ? 1 : 0.46), f)
            this.stats.hits++
            this.returned = true
            this.bonus(135)
            this.bark(['p5', 'h5', 'h6'])
          }
        }
      }
    } else this.stats.popcorn += f.kind === 'bucket' ? 98 : 13
  }
  collide(f: Flight, pos: V, blocked: boolean) {
    const p = this.player
    if (this.phase === 'noise') {
      if (f.left > 0 && !blocked) return false
      this.splash(f, pos)
      p.reaction = 0.28
      return true
    }
    for (const a of this.audience.people)
      if (
        !a.left &&
        Math.abs(pos.z - a.pos.z) < 1.4 &&
        Math.abs(pos.x - a.pos.x) < 1.1 &&
        pos.y - a.pos.y < 1.95 &&
        pos.z !== a.pos.z &&
        Math.abs(pos.x - a.pos.x) > 0.41 &&
        !a.way.length
      ) {
        a.mode = 'duck'
        a.time = 0.78
      }
    const civilian = this.civilian(pos)
    if (civilian) {
      civilian.mode = 'turn'
      civilian.time = 2.6
      this.annoy(14)
      if (f.from < 0) {
        this.stats.civilians++
        this.stats.score -= 250
        this.chain = 0
        this.notice('פגעתם בצופה! ‎−250')
      }
      this.splash(f, pos)
      return true
    }
    if (f.from < 0) {
      const enemy = this.targets.find((e) => e.center.distanceTo(pos) < 0.57)
      if (enemy || blocked || f.left < -0.4) {
        this.splash(f, pos, enemy)
        return true
      }
      return false
    }
    if (f.age > 0.18) {
      const other = this.targets.find((e) => e.id !== f.from && e.center.distanceTo(pos) < 0.4)
      if (other) {
        other.set('TemporarilyStunned', 1.3)
        other.soaked = true
        this.bark(['p7', 'p5'])
        this.splash(f, pos)
        return true
      }
    }
    if (f.left <= 0.00001 && !f.missed) {
      const dx = Math.abs(p.center.x - f.end.x)
      const evade = p.immunity > 0 || dx > 0.44 || p.duck > 0.67 || (p.up > 0.93 && f.kind === 'bag')
      const cup = isCup(f.kind)
      if (evade) {
        f.missed = true
        if (p.immunity <= 0) {
          this.stats.dodged += cup ? 0 : 1
          const perfect = p.lastDodge < 0.155
          if (perfect) {
            this.stats.perfectDodge++
            this.slow = 0.17
            this.notice('התחמקות מושלמת!')
            this.fx('evade', p.pos)
          }
          this.bonus(perfect ? 140 : 30)
        }
        return false
      }
      p.immunity = 0.52
      p.reaction = 0.4
      this.shake = 0.18
      const dmg = Math.ceil(impact[f.kind] * (p.protect ? 0.3 : 1))
      if (!this.s.combat.invincible)
        this.s.hero.hp = Math.max(
          this.phase === 'cola' || this.phase === 'popcorn' ? 20 : 0,
          this.s.hero.hp - dmg,
        )
      this.splat = p.protect
        ? 0.12
        : cup
          ? 1.45
          : f.kind === 'bucket'
            ? 2.55
            : f.kind === 'handful'
              ? 0.66
              : 0.22
      if (cup) {
        p.sticky = 4
        this.addDrop(f.kind as Cup)
        p.wetCol = p.col === -1 ? -2 : p.col + 1
      }
      this.chain = 0
      this.annoy(2)
      this.splash(f, pos)
      // An earlier hit must not interrupt the next throw, phone shot or a boss windup.
      const source = this.foes[f.from]
      if (source.hp && (source.state === 'SeatedIdle' || source.state.startsWith('Throw'))) {
        source.set('Laugh', 0.68)
        this.fx('laugh', source.pos)
      }
      if (this.phase === 'cola' || this.phase === 'popcorn')
        this.notice(cup ? 'תפסו כשהטבעת ירוקה' : 'נטו הצידה לפני הפגיעה')
      return true
    }
    if (blocked || f.left < -0.31) {
      if (isCup(f.kind) && f.missed) {
        this.addDrop(f.kind)
        this.fx('ice', pos)
      } else this.splash(f, pos)
      return true
    }
    return false
  }
  tick(dt: number, k: Input) {
    if (this.s.ended) return
    if (k.pressed('skip') || (k.pressed('jump') && this.cinematic)) {
      if (!this.battle) {
        this.skip()
        return
      }
    }
    const early = this.outside || this.phase === 'settle'
    const timed = this.battle && this.threat
    if (this.slow > 0) {
      this.slow -= dt
      dt *= 0.32
    } else if (
      timed &&
      (this.phase === 'popcorn' || this.phase === 'cola' || this.threat!.special) &&
      this.threat!.left < 0.56
    )
      dt *= 0.52
    this.dialogue.tick(dt)
    this.clock += dt
    this.duration -= dt
    this.splat -= dt
    this.glare = Math.max(0, this.glare - dt)
    this.bulbTime = Math.max(0, this.bulbTime - dt)
    this.shake -= dt
    if ((this.comboLife -= dt) <= 0) this.chain = 0
    if (!early) {
      const old = this.movie.t
      this.movie.tick(dt)
      const t = this.movie.t
      if (this.movie.credits < 0) {
        for (const [time, id, x] of [
          [4.55, 'clack', -3],
          [7.72, 'whoosh', 4],
          [9.9, 'clack', 2],
          [10.85, 'clack', -4],
          [14.38, 'horn', -6],
          [18.5, 'whoosh', 5],
          [20.86, 'crash', 3],
        ] as const)
          if (old < time && time <= t) this.fx(id, new V(x, 4, -7))
        if (this.phase === 'noise' && this.time < 1.76 && this.time + dt >= 1.76)
          this.fx('whisper', this.foes[0].pos)
      }
      for (const [at, id] of filmEvents)
        if (t >= at && old < at && this.movie.credits < 0) this.fx('film-' + id, new V(0, 4, -7))
      if (this.movie.beat === 'flash' && [6.4, 12, 17.6, 21].some((a) => old < a && t >= a))
        this.fx('boom', new V(0, 4, -7))
      this.audience.update(
        dt,
        this.movie.time,
        this.movie.beat === 'comedy',
        this.phase === 'finish' || this.phase === 'ending',
      )
    }
    if (!this.cinematic) {
      this.stats.time += dt
      if (!this.player.rear && Math.abs(this.player.yaw) < 0.73) this.stats.watch += dt
      this.control(dt, k)
    }
    for (const f of this.foes) {
      if (this.phase === 'exit' && this.time < 0.28 + f.id * 0.51) continue
      f.update(dt)
    }
    if (this.audience.alert) this.alertTime += dt
    movePath(this.usher, this.usherPath, dt * (this.audience.alert ? 3.65 : 2.65))
    if (this.battle) {
      if (this.phase === 'battle' || this.phase === 'boss') {
        this.annoy(dt * 0.65)
        if (this.dialogue.cool <= 0)
          this.bark(
            Math.random() < 0.3
              ? ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8']
              : Math.random() < 0.5
                ? ['p1', 'p2', 'p3', 'p6', 'p9']
                : ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
          )
      }
      this.ai.tick(dt)
    }
    if (this.flashTimer > 0) {
      const f = this.foes[4],
        p = this.player
      if (!f.hp || f.state !== 'UsePhone') this.flashTimer = 0
      else if ((this.flashTimer -= dt) <= 0) {
        this.fx('shutter', f.pos)
        this.bulbTime = 0.27
        const to = f.center.sub(p.pos)
        const facing = p.rear && Math.abs(p.yaw + Math.atan2(to.x, to.z)) < 1.16
        if (facing && !p.protect && p.duck < 0.5) this.glare = flashDuration
        else if (this.battle) this.notice('התחמקתם מהפלאש!', 0.96)
      }
    }
    this.drops = this.drops.filter((d) => (d.life -= dt) > 0)
    this.shots.tick(dt, (f, pos, b) => this.collide(f, pos, b))
    this.debris.tick(dt)
    if (this.s.hero.hp <= 0) {
      this.s.ended = 'lost'
      return
    }
    this.phases.tick(dt)
  }
}
