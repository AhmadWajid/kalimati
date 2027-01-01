import type { Catalogue, Memory, Progress, Totals, Daily } from './study'

export const storageKey = 'arabichub.study.v1'
export const progressFormat = 'arabichub-study-transfer-v1'

export function backup(p: Progress) {
  const { practice, ...progress } = p
  return JSON.stringify({ format: progressFormat, source: 'website', progress })
}

function count(n: unknown, max = 1e9) {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > max)
    throw Error('Invalid progress value')
  return n
}

function record(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid progress data')
  return data as Record<string, unknown>
}

function ids(data: unknown, allowed: Set<string>) {
  if (!Array.isArray(data) || data.some((v) => typeof v !== 'string' || !allowed.has(v)))
    throw Error('Unknown course entry')
  return data as string[]
}

function totals(value: unknown): Totals {
  const d = record(value)
  const studied = count(d.studied)
  return { xp: count(d.xp), studied, correct: count(d.correct, studied) }
}
function highest(a: Totals | undefined, b: Totals) {
  return {
    xp: Math.max(a?.xp || 0, b.xp),
    studied: Math.max(a?.studied || 0, b.studied),
    correct: Math.max(a?.correct || 0, b.correct),
  }
}
function sum(parts: Record<string, Totals>) {
  return Object.values(parts).reduce(
    (a, b) => ({ xp: a.xp + b.xp, studied: a.studied + b.studied, correct: a.correct + b.correct }),
    { xp: 0, studied: 0, correct: 0 },
  )
}
function mergeDay(prev: Daily | undefined, value: unknown, sync: boolean): Daily {
  const d = totals(value)
  const rawParts = record(value).parts
  if (!rawParts) {
    const max = highest(prev, d)
    if (!prev?.parts) return max
    const base = prev.parts.base
    return {
      ...max,
      parts: {
        ...prev.parts,
        base: {
          xp: base.xp + max.xp - prev.xp,
          studied: base.studied + max.studied - prev.studied,
          correct: base.correct + max.correct - prev.correct,
        },
      },
    }
  }
  const parts: Record<string, Totals> = {}
  for (const [id, v] of Object.entries(record(rawParts))) {
    if (id !== 'base' && !/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid counter')
    parts[id] = totals(v)
  }
  if (!parts.base || JSON.stringify(sum(parts)) !== JSON.stringify(d))
    throw Error('Inconsistent totals')
  if (!prev) return { ...d, parts }
  if (!sync) return mergeDay(prev, d, false)
  for (const [id, v] of Object.entries(prev.parts || { base: prev }))
    parts[id] = highest(parts[id], v)
  return { ...sum(parts), parts }
}

export function mergeProgress(
  c: Catalogue,
  current: Progress,
  text: string,
  activityIds: Set<string>,
  sync = false,
): Progress {
  const file = record(JSON.parse(text))
  if (file.format !== progressFormat || !['website', 'ipad'].includes(String(file.source)))
    throw Error('Unsupported file')
  const raw = record(file.progress)
  const knownItems = new Set([...c.words, ...c.sentences, ...c.alphabet].map((w) => w.id))
  const done = [...new Set([...current.done, ...ids(raw.done, activityIds)])]
  const saved = [...new Set([...current.saved, ...ids(raw.saved, knownItems)])]
  const memory = { ...current.memory }
  for (const [id, value] of Object.entries(record(raw.memory))) {
    const m = record(value)
    if (!knownItems.has(id) || typeof m.again !== 'boolean') throw Error('Invalid review')
    const card: Memory = {
      seen: count(m.seen),
      misses: count(m.misses),
      level: count(m.level, 7),
      last: count(m.last, 8640000000000000),
      due: count(m.due, 8640000000000000),
      again: m.again,
    }
    if (!memory[id] || memory[id].last < card.last) memory[id] = card
  }
  const days = { ...current.days }
  for (const [day, value] of Object.entries(record(raw.days))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)))
      throw Error('Invalid day')
    days[day] = mergeDay(days[day], value, sync)
  }
  const resume = c.units.findIndex((u) => u.key === raw.current)
  if (resume < 0) throw Error('Unknown lesson')
  const currentIndex = c.units.findIndex((u) => u.key === current.current)
  let ipad = current.ipad
  if (raw.ipad) {
    const x = record(raw.ipad)
    if (!ipad || count(x.xp) >= ipad.xp)
      ipad = {
        lessons: count(x.lessons),
        perfect: count(x.perfect),
        badges: count(x.badges),
        words: count(x.words),
        sentences: count(x.sentences),
        letters: count(x.letters),
        xp: count(x.xp),
        bestStreak: count(x.bestStreak),
      }
  }
  const changes: Partial<Progress> = {}
  if (raw.activities) {
    const activities = { ...current.activities }
    for (const [key, value] of Object.entries(record(raw.activities))) {
      if (!activityIds.has(key)) throw Error('Unknown activity')
      const entry = record(value)
      const at = count(entry.at, 8640000000000000)
      if (at <= (activities[key]?.at ?? 0)) continue
      if (!entry.spot) {
        activities[key] = { at }
        continue
      }
      const b = record(entry.spot)
      const index = count(b.index, 10000)
      if (
        !Array.isArray(b.missed) ||
        b.missed.length > index + 1 ||
        (b.turned !== undefined && typeof b.turned !== 'boolean') ||
        (b.result !== undefined && typeof b.result !== 'boolean')
      )
        throw Error('Invalid activity position')
      activities[key] = {
        at,
        spot: {
          index,
          missed: b.missed.map((i) => count(i, index)),
          turned: b.turned,
          result: b.result,
          choice: b.choice === undefined ? undefined : count(b.choice, 100),
          seed: b.seed === undefined ? undefined : count(b.seed, 0xffffffff),
        },
      }
    }
    changes.activities = activities
  }
  if (sync) {
    const times = { ...current.bookmarkTimes }
    const bookmarks = new Set(saved)
    const remoteSaved = new Set(raw.saved as string[])
    const otherTimes = record(raw.bookmarkTimes ?? {})
    for (const id of new Set([...Object.keys(times), ...Object.keys(otherTimes)])) {
      if (!knownItems.has(id)) throw Error('Unknown bookmark')
      const local = times[id] || 0
      const remote = count(otherTimes[id] ?? 0, 8640000000000000)
      if (remote > local ? !remoteSaved.has(id) : !current.saved.includes(id)) bookmarks.delete(id)
      times[id] = Math.max(remote, local)
    }
    changes.bookmarkTimes = times
    changes.saved = [...bookmarks]
    const prefs = count(raw.preferencesChanged ?? 0, 8640000000000000)
    if (
      prefs > (current.preferencesChanged ?? 0) ||
      (!current.preferencesChanged &&
        current.name === 'Learner' &&
        !Object.keys(current.days).length)
    ) {
      if (
        typeof raw.name !== 'string' ||
        !raw.name.trim() ||
        raw.name.length > 35 ||
        typeof raw.vocabThrough !== 'string' ||
        (raw.vocabThrough &&
          raw.vocabThrough !== 'studied' &&
          !c.units.some((u) => u.key === raw.vocabThrough))
      )
        throw Error('Invalid settings')
      changes.name = raw.name
      changes.goal = count(raw.goal, 200)
      if (!changes.goal) throw Error('Invalid goal')
      changes.vocabThrough = raw.vocabThrough
      changes.preferencesChanged = prefs
      for (const k of ['vowels', 'slow', 'autoAudio', 'dark'] as const) {
        if (typeof raw[k] !== 'boolean') throw Error('Invalid setting')
        changes[k] = raw[k]
      }
    }
    const position = count(raw.positionChanged ?? 0, 8640000000000000)
    if (position || current.positionChanged) {
      changes.positionChanged = Math.max(position, current.positionChanged || 0)
      changes.current =
        position > (current.positionChanged || 0) ? c.units[resume].key : current.current
    }
  }
  return {
    ...current,
    done,
    saved,
    memory,
    days,
    ipad,
    current: c.units[Math.max(currentIndex, resume)].key,
    bestSpeed: Math.max(current.bestSpeed, count(raw.bestSpeed)),
    ...changes,
  }
}
