import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  activities,
  saveSpot,
  savedSpot,
  packDeck,
  restoreDeck,
  completeActivity,
  practicePool,
  catalogue,
  initial,
  isCorrect,
  isSingle,
  matches,
  nextUp,
  schedule,
  sizeOf,
  studyOrder,
  vocabularyPool,
  credit,
  dateKey,
  dayOffset,
  streak,
} from '../src/lib/study.ts'
const c = catalogue(JSON.parse(readFileSync('public/course.json', 'utf8')))
test('the three stages import with complete, unique study items', () => {
  assert.deepEqual(
    c.stages.map((s) => c.words.filter((w) => w.stage === s.number).length),
    [490, 760, 2067],
  )
  assert.equal(c.sentences.length, 3325)
  assert.equal(c.alphabet.length, 38)
  const all = [...c.words, ...c.sentences, ...c.alphabet]
  assert.equal(new Set(all.map((w) => w.id)).size, all.length)
  assert.equal(c.words.filter(isSingle).length, 3036)
  assert.ok(c.words.filter(isSingle).every((w) => !w.arabic.includes(' ')))
})
test('all units have nonempty activities covering each lesson and valid quiz answers', () => {
  const keys = new Set()
  assert.equal(c.units.length, 154)
  for (const u of c.units) {
    const steps = activities(u)
    assert.ok(steps.length > 0)
    for (const r of steps) {
      assert.ok(sizeOf(r) > 0)
      assert.ok(!keys.has(r.lesson))
      keys.add(r.lesson)
      for (const d of r.drills || []) assert.ok(d.options[d.answerIndex])
    }
    assert.deepEqual(
      steps.filter((r) => r.mode === 'cards').flatMap((r) => r.items),
      [...u.words, ...u.alphabet, ...u.sentences],
    )
  }
})
test('search and typing handle harakat, punctuation and alternate meanings', () => {
  const w = c.words.find((w) => w.english === 'a house')
  assert.ok(matches(w, 'بيت'))
  assert.ok(matches(w, 'Home'))
  assert.ok(isCorrect(w, 'a home.', false))
  assert.ok(isCorrect(w, 'بيت', true))
  assert.ok(!isCorrect(w, 'باب', true))
  assert.ok(!isCorrect(w, '', true))
})
test('due items precede new ones, then future reviews, without changing course order', () => {
  const [a, b, d] = c.words
  const now = 1000000
  const forgotten = schedule(undefined, 'again', now - 600000)
  const known = schedule(undefined, 'good', now)
  const list = [a, b, d]
  assert.deepEqual(
    studyOrder(list, { ...initial, memory: { [a.id]: known, [d.id]: forgotten } }, now),
    [d, b, a],
  )
  assert.deepEqual(list, [a, b, d])
  assert.equal(forgotten.again, true)
  assert.equal(schedule(forgotten, 'easy', now).again, false)
  assert.ok(schedule(known, 'good', now).due > known.due)
})
test('completion advances the selected unit and credits each active day once', () => {
  const u = c.byKey.b1l01
  assert.equal(activities(u).length, 10)
  const p = credit(
    {
      ...initial,
      done: [nextUp(u, initial).lesson, 'b1l01:0'],
      days: { [dateKey(dayOffset(-1))]: { xp: 10, studied: 5, correct: 5 } },
    },
    10,
  )
  assert.equal(nextUp(u, p).title, 'New words 2')
  assert.equal(streak(credit(p, 5)), 2)
  assert.equal(credit(p, 5).days[dateKey()].xp, 15)
})

test('vocabulary cutoff is inclusive and follows the order of split lessons across stages', () => {
  const through = (vocabThrough) => vocabularyPool(c, { ...initial, vocabThrough })
  assert.equal(through('').length, 3317)
  assert.deepEqual(through('b1l02'), [...c.byKey.b1l01.words, ...c.byKey.b1l02.words])
  assert.equal(through('b1l03').length, 65)
  assert.equal(through('b1l03s').length, 83)
  assert.equal(through('b2l01').length, 490 + c.byKey.b2l01.words.length)
  assert.deepEqual(through('unknown'), [])
  for (const u of c.units.filter((u) => u.words.length)) {
    const list = through(u.key)
    assert.deepEqual(list, c.words.slice(0, c.words.indexOf(u.words.at(-1)) + 1))
  }
})
test('studied only excludes new words, including after review sorting', () => {
  const p = { ...initial, vocabThrough: 'studied' }
  assert.deepEqual(vocabularyPool(c, p), [])
  const [a, b] = [c.words[4], c.words[2000]]
  p.memory = { [a.id]: schedule(undefined, 'good'), [b.id]: schedule(undefined, 'again') }
  const allowed = vocabularyPool(c, p)
  assert.deepEqual(allowed, [a, b])
  assert.deepEqual(studyOrder(allowed, p), [b, a])
})

import { backup, mergeProgress } from '../src/lib/transfer.ts'
const validActivities = new Set(c.units.flatMap((u) => activities(u).map((r) => r.lesson)))
test('merging retains local reviews, newer card states, preferences and bookmarks across repeated imports', () => {
  const [a, b] = c.words
  const local = {
    ...initial,
    done: ['b1l01:0'],
    saved: [a.id],
    memory: { [a.id]: schedule(null, 'good', 30000) },
    vocabThrough: 'studied',
    days: { '2026-12-30': { xp: 5, studied: 3, correct: 2 } },
  }
  const incoming = {
    ...initial,
    current: 'b1l02',
    done: ['b1l01:0', 'b1l01:1'],
    saved: [b.id],
    memory: { [a.id]: schedule(null, 'again', 15000), [b.id]: schedule(null, 'easy', 20000) },
    days: { '2026-12-30': { xp: 90, studied: 0, correct: 0 } },
  }
  const out = mergeProgress(c, local, backup(incoming), validActivities)
  assert.deepEqual(out.memory[a.id], local.memory[a.id])
  assert.deepEqual(out.memory[b.id], incoming.memory[b.id])
  assert.deepEqual(out.days['2026-12-30'], { xp: 90, studied: 3, correct: 2 })
  assert.equal(out.current, 'b1l02')
  assert.equal(out.vocabThrough, 'studied')
  assert.deepEqual(out.saved, [a.id, b.id])
  assert.deepEqual(out.done, incoming.done)
  assert.deepEqual(mergeProgress(c, out, backup(incoming), validActivities), out)
})
test('invalid course records cannot overwrite a profile', () => {
  const before = backup(initial)
  for (const change of [
    { current: 'missing' },
    { done: ['fake'] },
    { memory: { invalid: {} } },
    { days: { '2026-12-31': { xp: -1, studied: 3, correct: 4 } } },
  ])
    assert.throws(() =>
      mergeProgress(c, initial, backup({ ...initial, ...change }), validActivities),
    )
  assert.equal(backup(initial), before)
})
test('ten-sentence units resume on the sixth sentence after the first group', () => {
  const u = c.byKey.b1l07
  const steps = activities(u)
  const next = nextUp(u, { ...initial, done: steps.slice(0, 4).map((a) => a.lesson) })
  assert.equal(next.title, 'Sentences 2')
  assert.deepEqual(next.items, u.sentences.slice(5))
})

test('lesson notes surface first while existing lesson and alphabet IDs remain stable', () => {
  for (const u of c.units) {
    const notes = nextUp(u, initial)
    assert.equal(notes.mode, 'read')
    assert.deepEqual(notes.notes, u.notes)
    const p = completeActivity(c, initial, notes.lesson, 100)
    assert.equal(nextUp(u, p).lesson, u.key + ':0')
    assert.equal(completeActivity(c, p, notes.lesson, 200), p)
  }
  assert.equal(nextUp(c.byKey.b1l01, initial).lesson, 'b1l01:3')
  assert.equal(
    nextUp(c.byKey.b1l01, { ...initial, done: ['b1l01:0', 'b1l01:3'] }).title,
    'New words 2',
  )
})
test('finishing notes last advances the completed lesson once', () => {
  const u = c.byKey.b1l06
  const [notes, ...tasks] = activities(u)
  const p = completeActivity(
    c,
    { ...initial, current: u.key, done: tasks.map((r) => r.lesson) },
    notes.lesson,
    300,
  )
  assert.equal(p.current, 'b1l07')
  assert.equal(p.positionChanged, 300)
  assert.equal(completeActivity(c, p, notes.lesson, 301), p)
})
test('review distractors respect both learned words and the inclusive lesson boundary', () => {
  const [a, b, ...rest] = c.byKey.b1l01.words
  const later = c.byKey.b1l02.words[0]
  const p = {
    ...initial,
    vocabThrough: 'b1l01',
    memory: Object.fromEntries([a, b, later].map((w) => [w.id, schedule(undefined, 'good')])),
  }
  const scope = vocabularyPool(c, p)
  for (const group of ['Due', 'Difficult', 'Mastered', 'Studied']) {
    assert.deepEqual(practicePool(group, [a], scope, p), [a, b])
  }
  assert.deepEqual(practicePool('All', [a], scope, p), [a, b, ...rest])
})

test('lesson checkpoints resume independently and clear on restart or completion', () => {
  const unit = c.byKey.b1l08
  const rounds = activities(unit)
  const a = rounds.find((r) => r.title === 'New words 2')
  const b = rounds.find((r) => r.title === 'Sentences 2')
  const one = saveSpot(initial, a.lesson, { index: 1, missed: [] }, 100)
  const two = saveSpot(one, b.lesson, { index: 2, missed: [1], turned: true }, 200)
  assert.equal(nextUp(unit, two).lesson, b.lesson)
  assert.equal(two.current, unit.key)
  assert.deepEqual(two.done, [])
  const reset = saveSpot(two, b.lesson, undefined, 300)
  assert.equal(nextUp(unit, reset).lesson, a.lesson)
  const finished = completeActivity(c, reset, a.lesson, 400)
  assert.deepEqual(finished.done, [a.lesson])
  for (const sync of [true, false]) {
    const merged = mergeProgress(c, finished, backup(two), validActivities, sync)
    assert.equal(savedSpot(merged, a), undefined)
    assert.equal(savedSpot(merged, b), undefined)
    const restored = mergeProgress(c, initial, backup(two), validActivities, sync)
    assert.equal(savedSpot(restored, b).turned, true)
    assert.equal(savedSpot(restored, a).index, 1)
  }
})

test('a restored review retains feedback and rejects invalid item references', () => {
  const r = activities(c.byKey.b1l08).find((r) => r.drills)
  const spot = { index: 3, missed: [0, 3], result: false, choice: 2, seed: 424242 }
  const p = saveSpot(initial, r.lesson, spot, 100)
  const restored = mergeProgress(c, initial, backup(p), validActivities, true)
  assert.equal(savedSpot(restored, r).result, false)
  assert.equal(savedSpot(restored, r).choice, 2)
  assert.deepEqual(restored.days, initial.days)
  const bad = saveSpot(p, r.lesson, { ...spot, missed: [4] }, 105)
  assert.throws(() => mergeProgress(c, initial, backup(bad), validActivities))
  assert.equal(savedSpot(saveSpot(p, r.lesson, { ...spot, index: 100 }, 110), r), undefined)
})

test('local practice restores the original deck, answer pool and remaining cards', () => {
  const items = [c.words[8], c.words[3], c.words[5]]
  const deck = packDeck({
    title: 'Practice',
    mode: 'quiz',
    items,
    remaining: [c.words[6]],
    answerPool: c.words.slice(0, 10),
  })
  const practice = { deck, spot: { index: 1, missed: [] } }
  assert.deepEqual(packDeck(restoreDeck(c, practice)), deck)
  assert.equal(JSON.parse(backup({ ...initial, practice })).progress.practice, undefined)
  assert.equal(
    restoreDeck(c, { ...practice, deck: { ...deck, items: ['missing', 'bad'] } }),
    undefined,
  )
})
