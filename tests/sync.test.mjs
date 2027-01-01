import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, schedule } from '../src/lib/study.ts'
import { backup, mergeProgress } from '../src/lib/transfer.ts'
import { Drive, courseName } from '../src/lib/drive.ts'

const c = {
  units: [{ key: 'b1l01' }, { key: 'b1l02' }],
  words: [{ id: 'w1' }, { id: 'w2' }],
  sentences: [],
  alphabet: [],
}
const merge = (a, b) => mergeProgress(c, a, backup(b), new Set(['b1l01:0']), true)
const day = '2026-11-11'
function session(n, id) {
  const base = { xp: 30, studied: 3, correct: 2 }
  return {
    ...initial,
    days: {
      [day]: {
        xp: 30 + n,
        studied: 4,
        correct: 3,
        parts: { base, [id]: { xp: n, studied: 1, correct: 1 } },
      },
    },
  }
}
test('independent sessions add to shared daily totals exactly once, even on repeated pulls', () => {
  const a = session(5, crypto.randomUUID()),
    b = session(8, crypto.randomUUID())
  const both = merge(a, b)
  assert.equal(both.days[day].xp, 43)
  assert.equal(both.days[day].studied, 5)
  assert.deepEqual(merge(both, a), both)
  assert.deepEqual(merge(both, b), both)
  assert.deepEqual(merge(b, a).days, both.days)
})
test('Drive restores preferences and respects bookmark removals and intentional lesson changes', () => {
  const older = {
    ...initial,
    name: 'Test',
    goal: 75,
    preferencesChanged: 100,
    vocabThrough: 'studied',
    current: 'b1l02',
    saved: ['w1'],
    bookmarkTimes: { w1: 100 },
    done: ['b1l01:0'],
    memory: { w1: schedule(null, 'easy', 50) },
  }
  const restored = merge(initial, older)
  assert.equal(restored.name, 'Test')
  assert.equal(restored.vocabThrough, 'studied')
  const newer = {
    ...restored,
    saved: [],
    bookmarkTimes: { w1: 200 },
    current: 'b1l01',
    positionChanged: 200,
    memory: { w1: schedule(null, 'again', 200) },
  }
  for (const result of [merge(newer, older), merge(older, newer)]) {
    assert.deepEqual(result.saved, [])
    assert.equal(result.current, 'b1l01')
    assert.equal(result.memory.w1.last, 200)
    assert.deepEqual(result.done, older.done)
  }
})
test('inconsistent counters and unknown references fail validation before a merge', () => {
  const bad = session(10, crypto.randomUUID())
  bad.days[day].xp = 11
  assert.throws(() => merge(initial, bad))
  assert.throws(() => merge(initial, { ...initial, vocabThrough: 'bad' }))
  assert.throws(() => merge(initial, { ...initial, bookmarkTimes: { fake: 1 } }))
})
test('Drive requests stay in app storage, support pagination, update by id and handle expiration', async (t) => {
  const drive = new Drive('test', Date.now() + 60000)
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.headers.get('Authorization'), 'Bearer test')
    calls.push({ url, init })
    if (calls.length === 1) return Response.json({ files: [], nextPageToken: 'more' })
    if (calls.length === 2) return Response.json({ files: [{ name: courseName, id: 'a' }] })
    if (calls.length === 5) return new Response(null, { status: 401 })
    return Response.json({ name: courseName, id: 'a' })
  })
  const [f] = await drive.files()
  assert.match(calls[0].url, /spaces=appDataFolder/)
  assert.match(calls[1].url, /pageToken=more/)
  await drive.save(courseName, '{}')
  assert.match(calls[2].init.body, /"parents":\["appDataFolder"\]/)
  await drive.save(courseName, '{}', f)
  assert.equal(calls[3].init.method, 'PATCH')
  assert.match(calls[3].url, /files\/a\?uploadType=media/)
  await assert.rejects(drive.read(f), /Reconnect/)
})
