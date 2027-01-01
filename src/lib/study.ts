export type Pair = { arabic: string; english: string }
export type Word = Pair & {
  id: string
  alternativeEnglish?: string[]
  transliteration?: string
  note?: string
  plural?: string
  feminine?: string
  gender?: string
  past?: string
  isPhrase?: boolean
}
export type Letter = {
  id: string
  character: string
  name: string
  nameArabic: string
  sound: string
  tip?: string
  exampleArabic?: string
  exampleEnglish?: string
  demo?: string
  forms?: string[]
}
export type Note = { id: string; title: string; body: string; examples?: (Pair & { id: string })[] }
export type Drill = {
  id: string
  question: string
  english: string
  options: string[]
  answerIndex: number
  hint?: string
}
export type RawUnit = {
  key: string
  title: string
  topic: string
  titleArabic: string
  words?: Word[]
  sentences?: Word[]
  letters?: Letter[]
  drills: Drill[]
  notes: Note[]
}
export type Section = { title: string; units: RawUnit[] }
export type Stage = { number: number; subtitle: string; sections: Section[] }
export type Course = { stages: Stage[] }
export type Item = Word & {
  unit: string
  stage: number
  kind: 'word' | 'sentence' | 'letter'
  speak?: string
}
export type Unit = Omit<RawUnit, 'words' | 'sentences'> & {
  stage: number
  section: number
  words: Item[]
  sentences: Item[]
  alphabet: Item[]
}
export function catalogue(course: Course) {
  const units: Unit[] = course.stages.flatMap((s) =>
    s.sections.flatMap((g, section) =>
      g.units.map((u) => {
        const base = { unit: u.key, stage: s.number }
        const alphabet: Item[] = (u.letters || []).map((l) => ({
          ...base,
          kind: 'letter',
          id: l.id,
          arabic: l.demo || l.character,
          english: l.name,
          speak: l.demo || l.nameArabic,
          note: [l.sound, l.tip, l.exampleArabic && l.exampleArabic + ' · ' + l.exampleEnglish]
            .filter(Boolean)
            .join(' '),
        }))
        return {
          ...u,
          stage: s.number,
          section,
          alphabet,
          words: (u.words || []).map((w) => ({ ...base, ...w, kind: 'word' as const })),
          sentences: (u.sentences || []).map((w) => ({ ...base, ...w, kind: 'sentence' as const })),
        }
      }),
    ),
  )
  return {
    stages: course.stages,
    units,
    byKey: Object.fromEntries(units.map((u) => [u.key, u])) as Record<string, Unit>,
    words: units.flatMap((u) => u.words),
    sentences: units.flatMap((u) => u.sentences),
    alphabet: units.flatMap((u) => u.alphabet),
  }
}
export type Catalogue = ReturnType<typeof catalogue>
export type Memory = {
  level: number
  due: number
  misses: number
  seen: number
  last: number
  again: boolean
}
export type Totals = { xp: number; studied: number; correct: number }
export type Daily = Totals & { parts?: Record<string, Totals> }
export type ActivitySpot = {
  index: number
  missed: number[]
  turned?: boolean
  result?: boolean
  choice?: number
  seed?: number
}
export type Progress = {
  // Retain reset timestamps so older backups cannot reopen finished activities.
  activities?: Record<string, { at: number; spot?: ActivitySpot }>

  practice?: {
    deck: ReturnType<typeof packDeck>
    spot: ActivitySpot & { input?: string }
  }
  bookmarkTimes?: Record<string, number>
  preferencesChanged?: number
  positionChanged?: number
  name: string
  goal: number
  dark: boolean
  vowels: boolean
  autoAudio: boolean
  slow: boolean
  memory: Record<string, Memory>
  saved: string[]
  done: string[]
  current: string
  vocabThrough: string
  days: Record<string, Daily>
  bestSpeed: number
  ipad?: {
    lessons: number
    perfect: number
    badges: number
    words: number
    sentences: number
    letters: number
    xp: number
    bestStreak: number
  }
}
export const initial: Progress = {
  name: 'Learner',
  goal: 50,
  dark: false,
  vowels: true,
  autoAudio: false,
  slow: false,
  memory: {},
  saved: [],
  done: [],
  current: 'b1l01',
  vocabThrough: '',
  days: {},
  bestSpeed: 0,
}
export const dateKey = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
export function dayOffset(n: number) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d
}
export function streak(p: Progress) {
  let n = 0,
    offset = p.days[dateKey()] ? 0 : -1
  while (p.days[dateKey(dayOffset(offset - n))]) n++
  return n
}
// Each tab owns one counter per day. Replaying Drive snapshots takes the max
// for each counter, so independent offline sessions add up without duplicates.
const sessionId = crypto.randomUUID()
export function credit(p: Progress, xp: number, count = 0, correct = 0) {
  const day = dateKey()
  const zero = { xp: 0, studied: 0, correct: 0 }
  const prev = p.days[day] || zero
  const parts: Record<string, Totals> = prev.parts || { base: prev }
  const mine = parts[sessionId] || zero
  const add = (n: Totals) => ({
    xp: n.xp + xp,
    studied: n.studied + count,
    correct: n.correct + correct,
  })
  return {
    ...p,
    days: {
      ...p.days,
      [day]: { ...add(prev), parts: { ...parts, [sessionId]: add(mine) } },
    },
  }
}
export type Rating = 'again' | 'hard' | 'good' | 'easy'
export function schedule(m: Memory | undefined, rating: Rating, now = Date.now()): Memory {
  const old = m?.level || 0
  const level =
    rating === 'again'
      ? 0
      : rating === 'hard'
        ? Math.max(1, old - 1)
        : Math.min(7, old + (rating === 'easy' ? 2 : 1))
  const minutes =
    rating === 'hard' ? 30 : [5, 1440, 4320, 10080, 20160, 43200, 86400, 172800][level]
  return {
    level,
    due: now + minutes * 60000,
    last: now,
    seen: (m?.seen || 0) + 1,
    misses: (m?.misses || 0) + Number(rating === 'again'),
    again: rating === 'again' || rating === 'hard',
  }
}
export const strip = (s: string) => s.replace(/[\u0640\u064b-\u065f\u0670]/g, '')
export const normalize = (s: string) =>
  strip(s)
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[.,!?؟،؛’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
export function matches(item: Item, query: string) {
  const key = normalize(query)
  return (
    !key ||
    [item.arabic, item.english, item.transliteration, ...(item.alternativeEnglish || [])].some(
      (v) => v && normalize(v).includes(key),
    )
  )
}
export function isCorrect(item: Item, value: string, reverse: boolean) {
  const key = normalize(value)
  return (
    !!key &&
    (reverse
      ? normalize(item.arabic) === key
      : [item.english, ...(item.alternativeEnglish || [])].some((s) => normalize(s) === key))
  )
}
export function shuffle<T>(list: T[], random = Math.random) {
  const copy = list.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
// Match curriculum order, including lesson subdivisions and repeated lesson numbers.
export function vocabularyPool(c: Catalogue, p: Progress) {
  if (!p.vocabThrough) return c.words
  if (p.vocabThrough === 'studied') return c.words.filter((w) => p.memory[w.id]?.seen > 0)
  const last = c.units.findIndex((u) => u.key === p.vocabThrough)
  return c.units.slice(0, last + 1).flatMap((u) => u.words)
}

export function studyOrder(items: Item[], p: Progress, now = Date.now()) {
  const priority = (item: Item) => {
    const m = p.memory[item.id]
    return !m ? 0 : m.due - now
  }
  return items.slice().sort((a, b) => priority(a) - priority(b))
}
export const isSingle = (w: Item) => !w.isPhrase && !/\s/.test(w.arabic.trim())
export type Mode = 'cards' | 'quiz' | 'listen' | 'write' | 'grammar' | 'read'
export type Round = {
  title: string
  mode: Mode
  items: Item[]
  drills?: Drill[]
  notes?: Note[]
  reverse?: boolean
  timed?: boolean
  lesson?: string
  remaining?: Item[]
  answerPool?: Item[]
  resumePractice?: boolean
}
// A shuffled practice deck needs its original order even after studyOrder changes.
export function packDeck(r: Round) {
  return {
    title: r.title,
    mode: r.mode,
    reverse: r.reverse,
    items: r.items.map((w) => w.id),
    remaining: r.remaining?.map((w) => w.id),
    answerPool: r.answerPool?.map((w) => w.id),
    drills: r.drills?.map((d) => d.id),
  }
}

export function restoreDeck(c: Catalogue, saved: Progress['practice']): Round | undefined {
  if (!saved) return
  const { deck, spot } = saved
  const items = new Map([...c.words, ...c.sentences, ...c.alphabet].map((w) => [w.id, w]))
  const drills = new Map(c.units.flatMap((u) => u.drills).map((d) => [d.id, d]))
  const get = (id: string) => items.get(id)!
  const round = {
    ...deck,
    items: deck.items.map(get),
    remaining: deck.remaining?.map(get),
    answerPool: deck.answerPool?.map(get),
    drills: deck.drills?.map((id) => drills.get(id)!),
  }
  if (
    round.items.some((w) => !w) ||
    round.remaining?.some((w) => !w) ||
    round.answerPool?.some((w) => !w) ||
    round.drills?.some((d) => !d) ||
    spot.index >= sizeOf(round)
  )
    return
  return round
}

export function activities(u: Unit): Round[] {
  const rounds: Round[] = []
  const add = (r: Round) => rounds.push({ ...r, lesson: u.key + ':' + rounds.length })
  const list = u.words.length ? u.words : u.alphabet,
    step = u.words.length ? 5 : 2
  function grammar() {
    if (u.notes.length) add({ title: 'Grammar', mode: 'read', notes: u.notes, items: [] })
  }
  for (let i = 0; i < list.length; i += step) {
    add({
      title: (u.words.length ? 'New words ' : 'New letters ') + (1 + i / step),
      mode: 'cards',
      items: list.slice(i, i + step),
    })
    if (u.words.length && i / step + 1 === Math.ceil(list.length / step / 2)) grammar()
  }
  if (!u.words.length) {
    add({ title: 'Letter sounds', mode: 'listen', items: list })
    grammar()
  }
  // Match the iPad's two five-sentence groups instead of leaving a four-card tail.
  const sentenceStep = u.sentences.length === 10 ? 5 : 6
  for (let i = 0; i < u.sentences.length; i += sentenceStep)
    add({
      title: 'Sentences ' + (i / sentenceStep + 1),
      mode: 'cards',
      items: u.sentences.slice(i, i + sentenceStep),
    })
  if (u.drills.length) add({ title: 'Unit review', mode: 'grammar', drills: u.drills, items: [] })
  // Assign the historical IDs first so moving notes cannot relabel existing progress.
  return rounds.sort((a, b) => Number(!!b.notes) - Number(!!a.notes))
}
export const sizeOf = (r: Round) => r.notes?.length || r.drills?.length || r.items.length
export function saveSpot(
  p: Progress,
  key: string,
  spot: ActivitySpot | undefined,
  at: number,
): Progress {
  const previous = p.activities?.[key]
  if (!spot && !previous?.spot) return p
  return {
    ...p,
    ...(spot ? { current: key.split(':')[0], positionChanged: at } : {}),
    activities: { ...p.activities, [key]: { at: Math.max(at, (previous?.at || 0) + 1), spot } },
  }
}

export function savedSpot(p: Progress, round: Round) {
  const spot = round.lesson && p.activities?.[round.lesson]?.spot
  return spot && spot.index < sizeOf(round) ? spot : undefined
}

export function latestActivity(steps: Round[], p: Progress) {
  let latest: Round | undefined
  let time = 0
  for (const step of steps) {
    const at = step.lesson ? p.activities?.[step.lesson]?.at : undefined
    if (at && at > time && savedSpot(p, step)) {
      latest = step
      time = at
    }
  }
  return latest
}

export function nextUp(u: Unit, p: Progress) {
  const steps = activities(u)
  return latestActivity(steps, p) || steps.find((r) => !p.done.includes(r.lesson!)) || steps[0]
}
export const doneCount = (u: Unit, p: Progress) =>
  activities(u).filter((r) => p.done.includes(r.lesson!)).length
export function stats(words: Item[], p: Progress) {
  const seen = words.filter((w) => p.memory[w.id])
  return {
    seen,
    due: seen.filter((w) => p.memory[w.id].due <= Date.now()),
    weak: seen.filter((w) => p.memory[w.id].again),
    mastered: seen.filter((w) => p.memory[w.id].level >= 5),
  }
}

export function completeActivity(c: Catalogue, p: Progress, lesson: string, now: number) {
  p = saveSpot(p, lesson, undefined, now)
  if (p.done.includes(lesson)) return p
  const done = [...p.done, lesson]
  const id = lesson.split(':')[0]
  const i = c.units.findIndex((u) => u.key === id)
  if (i < 0) return p
  if (!activities(c.units[i]).every((r) => done.includes(r.lesson!))) return { ...p, done }
  return { ...p, done, current: c.units[i + 1]?.key || id, positionChanged: now }
}

// A tiny review deck can borrow distractors, but only from within its study limit.
export function practicePool(group: string, selected: Item[], scoped: Item[], p: Progress) {
  const reviewed = ['Studied', 'Difficult', 'Due', 'Mastered'].includes(group)
  if ((reviewed || group === 'Saved') && selected.length >= 2) return selected
  return reviewed ? scoped.filter((w) => p.memory[w.id]) : scoped
}
