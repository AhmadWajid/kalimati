// Run against a private copy of the official app's restored progress database.
// Only the learning document is used. Never read account, settings or backup records.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { activities, catalogue, initial, nextUp } from '../src/lib/study.ts'
import { mergeProgress, progressFormat } from '../src/lib/transfer.ts'

const [, , input, output] = process.argv
if (!input || !output) throw Error('Provide a progress database copy and a new JSON file path.')
if (resolve(output).startsWith(resolve('.') + '/'))
  throw Error('Choose a private output location outside the site.')
const query = `SELECT json_object('completed', json_extract(document,'$.completed'),
  'srs', json_extract(document,'$.srs'), 'stats', json_extract(document,'$.stats'))
  FROM ARB_ProgressDocument WHERE json_type(document,'$.completed')='array'`
const rows = execFileSync('sqlite3', ['-readonly', resolve(input), query], {
  encoding: 'utf8',
  maxBuffer: 8e6,
})
  .trim()
  .split('\n')
if (rows.length !== 1) throw Error('Expected exactly one learner. Select the correct profile first.')
const { completed, stats, srs } = JSON.parse(rows[0])
const c = catalogue(JSON.parse(readFileSync('public/course.json', 'utf8')))
const done = []
const allowed = new Set(c.units.flatMap((u) => activities(u).map((a) => a.lesson)))
const keys = new Set(completed)
let current
for (const u of c.units) {
  const steps = activities(u)
  const native = completed.filter((v) => v.startsWith(u.key + ':'))
  if (!native.length) continue
  if (u.alphabet.length) {
    // Letter shapes and sounds are grouped differently in the two curricula.
    if (!keys.has(u.key + ':review:1')) throw Error('Partial alphabet requires manual matching')
    done.push(...steps.map((s) => s.lesson))
    continue
  }
  const matched = steps.filter((step) => {
    const suffix =
      step.title === 'Grammar'
        ? 'grammar:1'
        : step.title === 'Unit review'
          ? 'review:1'
          : step.title.replace('New words ', 'words:').replace('Sentences ', 'sentences:')
    return keys.has(u.key + ':' + suffix)
  })
  if (native.length !== matched.length) throw Error('Unmatched activities in ' + u.key)
  done.push(...matched.map((r) => r.lesson))
  current = matched.length === steps.length ? c.units[c.units.indexOf(u) + 1] || u : u
}
if (!current || done.length !== keys.size)
  throw Error('Check the native and website activity counts before import.')
const dayKey = (n) => new Date(Number(n) * 86400000).toISOString().slice(0, 10)
const midnight = (n) => new Date(dayKey(n) + 'T00:00:00').getTime()
const days = Object.fromEntries(
  Object.entries(stats.xpByDay).map(([day, xp]) => [dayKey(day), { xp, studied: 0, correct: 0 }]),
)
if (Object.values(days).reduce((a, d) => a + d.xp, 0) !== stats.xp)
  throw Error('Daily XP totals do not match.')
const memory = {}
const counts = { words: 0, sentences: 0, letters: 0 }
const covered = c.units.filter((u) => completed.some((key) => key.startsWith(u.key + ':')))
for (const [ref, tuple] of Object.entries(srs)) {
  const [prefix, ...rest] = ref.split(':')
  const field = { w: 'words', s: 'sentences', letter: 'alphabet' }[prefix]
  if (!field || tuple.length !== 5) throw Error('Unrecognized review format')
  const matches = covered
    .flatMap((u) => u[field])
    .filter((w) => (prefix === 'letter' ? w.english : w.arabic) === rest.join(':'))
  if (matches.length !== 1) throw Error('Ambiguous or unmatched study card in ' + field)
  const [level, due, seen, misses, last] = tuple
  memory[matches[0].id] = {
    level,
    due: midnight(due),
    seen,
    misses,
    last: midnight(last),
    again: misses > 0 && level <= 1,
  }
  counts[prefix === 'letter' ? 'letters' : field]++
}
const ipad = {
  ...counts,
  lessons: stats.lessonsCompleted,
  perfect: stats.perfectLessons,
  badges: stats.achievements.length,
  bestStreak: stats.longestStreak,
  xp: stats.xp,
}
const transfer = JSON.stringify({
  format: progressFormat,
  source: 'ipad',
  progress: {
    done,
    memory,
    days,
    saved: [],
    current: current.key,
    bestSpeed: stats.lightningBest,
    ipad,
  },
})
const p = mergeProgress(c, initial, transfer, allowed)
const next = nextUp(current, p)
if (next.items.some((w) => memory[w.id]))
  throw Error('Check next activity for overlap with reviewed cards.')
writeFileSync(output, transfer, { flag: 'wx', mode: 0o600 })
console.log({
  ...ipad,
  activities: p.done.length,
  records: Object.keys(p.memory).length,
  resume: current.title + ' · ' + next.title,
})
