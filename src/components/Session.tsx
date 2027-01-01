import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, RotateCcw, X, CheckCircle2, Timer } from 'lucide-react'
import {
  activities,
  saveSpot,
  savedSpot,
  packDeck,
  latestActivity,
  type ActivitySpot,
  completeActivity,
  credit,
  isCorrect,
  schedule,
  shuffle,
  sizeOf,
  strip,
  type Rating,
  type Round,
  type Item,
} from '@/lib/study'
import { Notes } from './Notes'
import { speak, stopSpeech } from '@/lib/reader'
import { Arabic, Audio, Save, Definition, useStudy } from './shared'

const ratings = [
  ['again', 'Again'],
  ['hard', 'Hard'],
  ['good', 'Good'],
  ['easy', 'Easy'],
] as const
const answer = (w: Item, reverse = false) => (reverse ? w.arabic : w.english)
function choices(item: Item, pool: Item[], reverse: boolean, random: () => number) {
  const options = [answer(item, reverse)]
  for (const w of shuffle(pool, random)) {
    const text = answer(w, reverse)
    if (
      w.arabic === item.arabic ||
      w.english === item.english ||
      options.some((s) => strip(s) === strip(text))
    )
      continue
    if (!reverse && item.alternativeEnglish?.includes(text)) continue
    options.push(text)
    if (options.length === 4) break
  }
  return shuffle(options, random)
}

export function Session({ round, close }: { round: Round; close: () => void }) {
  const [running, run] = useState(round)
  const [sequence, increment] = useState(0)
  function restart(r: Round) {
    run(r)
    increment((n) => n + 1)
  }
  return (
    <div className="study">
      <OpenRound key={sequence} round={running} restart={restart} close={close} />
    </div>
  )
}

type RoundProps = { round: Round; close: () => void; restart: (r: Round) => void }
type Spot = ActivitySpot & { input?: string }

function OpenRound(props: RoundProps) {
  const { round, close } = props
  const { p, set } = useStudy()
  const [saved] = useState<Spot | undefined>(() =>
    round.resumePractice ? p.practice?.spot : savedSpot(p, round),
  )
  const [choice, choose] = useState<'resume' | 'reset'>()
  const asking = saved && !choice
  useEffect(() => {
    if (!asking) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [asking, close])
  if (!asking) return <RoundView {...props} saved={choice === 'resume' ? saved : undefined} />
  function reset() {
    const now = Date.now()
    set((s) =>
      round.lesson ? saveSpot(s, round.lesson, undefined, now) : { ...s, practice: undefined },
    )
    choose('reset')
  }
  return (
    <div className="session">
      <div className="row spread sessionbar">
        <button title="Exit session" className="icon" onClick={close}>
          <X />
        </button>
        <strong>{round.title}</strong>
        <span />
      </div>
      <section className="card studycard center">
        <div className="eyebrow">Saved progress</div>
        <h2>
          {round.mode === 'cards' ? 'Card' : round.notes ? 'Note' : 'Question'} {saved.index + 1} of{' '}
          {sizeOf(round)}
        </h2>
        <p>Starting over keeps your review history and earned XP.</p>
        <div className="row centered actions">
          <button className="secondary" onClick={reset}>
            <RotateCcw size={16} /> Start over
          </button>
          <button className="primary" onClick={() => choose('resume')}>
            Resume <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  )
}

function RoundView({ round, close, restart, saved }: RoundProps & { saved?: Spot }) {
  const { c, p, set, toast } = useStudy()
  const [index, advance] = useState(saved?.index ?? 0),
    [turned, flip] = useState(saved?.turned ?? false),
    [input, type] = useState(saved?.input ?? '')
  const [result, mark] = useState<boolean | undefined>(saved?.result),
    [missed, miss] = useState<number[]>(saved?.missed ?? []),
    [finished, finish] = useState(false)
  const [left, tick] = useState(60),
    [deadline] = useState(() => Date.now() + 60000)
  const { mode, items, reverse = false, timed, lesson } = round
  const count = sizeOf(round),
    item = items[index],
    note = round.notes?.[index],
    drill = round.drills?.[index]
  useEffect(() => {
    document.querySelector('.study')?.scrollTo(0, 0)
  }, [index, finished])
  const correct = drill ? drill.options[drill.answerIndex] : item ? answer(item, reverse) : ''
  // A saved seed restores choice order without storing lesson text in backups.
  const [seed] = useState(() => saved?.seed ?? Math.floor(Math.random() * 2 ** 32))
  const options = useMemo(() => {
    let state = (seed + index) >>> 0
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32
    if (drill) return shuffle(drill.options, random)
    if (!item || !['quiz', 'listen'].includes(mode)) return []
    if (round.answerPool) return choices(item, round.answerPool, reverse, random)
    const u = c.byKey[item.unit],
      pool = item.kind === 'letter' ? c.alphabet : item.kind === 'sentence' ? u.sentences : u.words
    return choices(
      item,
      pool.length >= 4 ? pool : item.kind === 'word' ? c.words : c.sentences,
      reverse,
      random,
    )
  }, [item, drill, mode, c, reverse, round.answerPool, seed, index])
  const selected =
    index === saved?.index && saved.choice !== undefined ? options[saved.choice] : input
  const deck = useMemo(
    () => (!lesson && !timed ? packDeck(round) : undefined),
    [round, lesson, timed],
  )
  function remember(spot: Spot) {
    const now = Date.now()
    if (lesson) set((s) => saveSpot(s, lesson, { ...spot, seed }, now))
    else if (deck) set((s) => ({ ...s, practice: { deck, spot: { ...spot, seed } } }))
  }
  const spoken = item?.speak || item?.arabic
  useEffect(() => {
    if (!finished && spoken && (mode === 'listen' || (p.autoAudio && (!reverse || turned))))
      speak(spoken, p.slow, toast)
    return stopSpeech
  }, [spoken, mode, finished, p.slow, p.autoAudio, reverse, reverse && turned, toast])
  useEffect(() => {
    if (!timed || finished) return
    const interval = setInterval(
      () => tick(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      250,
    )
    return () => clearInterval(interval)
  }, [timed, finished, deadline])
  const points = lesson
    ? mode === 'read' && p.done.includes(lesson)
      ? 0
      : 10
    : mode === 'read'
      ? 5
      : Math.max(1, Math.min(20, count))
  const [awarded, award] = useState(0)
  const earned = timed ? index - missed.length : finished ? awarded : points
  function end(score: number) {
    award(score)
    finish(true)
    const now = Date.now()
    set((s) => {
      const updated = {
        ...(lesson ? completeActivity(c, s, lesson, now) : s),
        ...(!lesson && !timed ? { practice: undefined } : {}),
        bestSpeed: timed ? Math.max(s.bestSpeed, score) : s.bestSpeed,
      }
      return score ? credit(updated, score) : updated
    })
  }
  useEffect(() => {
    if (timed && !left && !finished) end(earned)
  }, [left])
  function next(errors = missed) {
    flip(false)
    mark(undefined)
    type('')
    if (index + 1 >= count) end(timed ? count - missed.length : points)
    else remember({ index: index + 1, missed: errors })
    advance(index + 1)
    window.scrollTo(0, 0)
  }
  function record(rating: Rating, value = '') {
    const ok = rating !== 'again' && rating !== 'hard'
    const errors = ok ? missed : [...missed, index]
    if (!ok) miss(errors)
    set((s) => {
      const updated = credit(s, 0, 1, Number(ok))
      return item
        ? { ...updated, memory: { ...s.memory, [item.id]: schedule(s.memory[item.id], rating) } }
        : updated
    })
    if (timed) {
      if (index + 1 === count) end(count - missed.length - Number(!ok))
      advance(index + 1)
    } else {
      if (mode === 'cards') next(errors)
      else {
        mark(ok)
        remember({
          index,
          missed: errors,
          result: ok,
          ...(mode === 'write' ? { input: value } : { choice: options.indexOf(value) }),
        })
      }
    }
  }
  function check(value: string) {
    if (result !== undefined) return
    type(value)
    const ok = mode === 'write' ? isCorrect(item, value, reverse) : value === correct
    record(ok ? 'good' : 'again', value)
  }
  function proceed() {
    if (finished) return close()
    if (mode === 'read' || result !== undefined) next()
    else if (mode === 'cards') {
      flip(true)
      remember({ index, missed, turned: true })
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
      if (
        (e.target as HTMLElement).tagName === 'BUTTON' &&
        (e.key === 'Enter' || (note && e.key === ' ')) &&
        result === undefined
      )
        return
      if (e.key === 'Escape') {
        close()
        return
      }
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const k = Number(e.key) - 1
      if (['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        proceed()
      } else if (!finished && k >= 0 && k < 4) {
        if (turned) record(ratings[k][0])
        else if (options[k]) check(options[k])
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  const unit = lesson && c.byKey[lesson.split(':')[0]]
  const remaining = round.remaining || []
  const pending = unit ? activities(unit).filter((r) => !p.done.includes(r.lesson!)) : []
  const following = unit
    ? latestActivity(pending, p) || pending.find((r) => !r.notes) || pending[0]
    : remaining.length
      ? {
          ...round,
          items: remaining.slice(0, count),
          remaining: remaining.slice(count),
          resumePractice: false,
        }
      : undefined
  function retry() {
    const chosen = missed.length ? missed : Array.from({ length: count }, (_, i) => i)
    const take = <T,>(list: T[]) => (list.length ? chosen.map((i) => list[i]) : [])
    restart({
      ...round,
      timed: false,
      resumePractice: false,
      lesson: undefined,
      title: missed.length ? 'Review missed items' : round.title,
      items: take(items),
      drills: round.drills && take(round.drills),
    })
  }
  return (
    <div className="session">
      <div className="row spread sessionbar">
        <button title="Exit session" className="icon" onClick={close}>
          <X />
        </button>
        <strong>{mode === 'read' && unit ? unit.title : round.title}</strong>
        {note ? (
          <span />
        ) : timed ? (
          <span className="row">
            <Timer size={16} />
            {left}s
          </span>
        ) : (
          <span>
            {Math.min(count, index + 1)} / {count}
          </span>
        )}
      </div>
      {!note && (
        <progress max={count} value={finished ? count : index + Number(result !== undefined)} />
      )}
      {finished ? (
        <section className="card studycard center">
          <CheckCircle2 size={52} color="var(--green)" />
          <h1>{timed ? 'Time’s up!' : 'Session complete'}</h1>
          <p>
            {mode === 'read'
              ? count + ' notes reviewed'
              : index - missed.length + ' of ' + index + ' correct'}{' '}
            · +{earned} XP
          </p>
          {!!missed.length && (
            <button className="secondary" onClick={retry}>
              <RotateCcw size={17} />
              Review {missed.length} missed
            </button>
          )}
          <div className="row centered actions">
            <button className={following ? 'secondary' : 'primary'} onClick={close}>
              Done
            </button>
            {following && (
              <button className="primary" onClick={() => restart(following)}>
                {unit
                  ? mode === 'read'
                    ? 'Start ' + following.title.toLowerCase()
                    : 'Next activity'
                  : 'Next ' + following.items.length}{' '}
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {note ? (
            <Notes
              notes={round.notes!}
              index={index}
              move={(i) => {
                advance(i)
                remember({ index: i, missed })
              }}
              finish={next}
            />
          ) : (
            <section className="card studycard center">
              <div className="row spread">
                <div className="eyebrow">
                  {drill
                    ? 'Quick test'
                    : mode === 'listen'
                      ? 'What do you hear?'
                      : mode === 'write'
                        ? reverse
                          ? 'Write in Arabic'
                          : 'Write in English'
                        : reverse
                          ? 'How do you say this?'
                          : 'What does it mean?'}
                </div>
                {item && <Save item={item} />}
              </div>
              {drill ? (
                <h2 dir="auto">{drill.question}</h2>
              ) : (
                <>
                  {mode === 'listen' && result === undefined ? null : reverse ? (
                    <h1>{item.english}</h1>
                  ) : (
                    <Arabic
                      className={item.arabic.length > 24 ? 'long' : 'big'}
                      text={item.arabic}
                    />
                  )}
                  {(!reverse || turned || result !== undefined) && <Audio text={spoken} large />}
                </>
              )}
              {mode === 'cards' &&
                turned &&
                (reverse ? (
                  <div>
                    <Arabic className="long" text={item.arabic} />
                    <Definition item={item} />
                  </div>
                ) : (
                  <Definition item={item} />
                ))}
              {mode === 'write' && (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (result === undefined && input.trim()) check(input)
                    else if (result !== undefined) next()
                  }}
                >
                  <input
                    key={index}
                    autoFocus
                    aria-label="Your answer"
                    dir={reverse ? 'rtl' : 'ltr'}
                    placeholder={reverse ? 'بالعربية' : 'Your answer'}
                    value={input}
                    readOnly={result !== undefined}
                    onChange={(e) => {
                      type(e.target.value)
                      remember({ index, missed, input: e.target.value })
                    }}
                  />
                  {result === undefined && (
                    <button className="primary" disabled={!input.trim()}>
                      Check
                    </button>
                  )}
                </form>
              )}
              {!!options.length && (
                <div className="answers">
                  {options.map((o, i) => (
                    <button
                      dir={/^[\u0600-\u06ff]/.test(o) ? 'rtl' : 'ltr'}
                      key={i}
                      className={
                        result === undefined
                          ? ''
                          : o === correct
                            ? 'right'
                            : o === selected
                              ? 'wrong'
                              : ''
                      }
                      aria-disabled={result !== undefined}
                      onClick={() => check(o)}
                    >
                      <small>{i + 1}</small>
                      {mode !== 'grammar' && reverse ? <Arabic text={o} /> : o}
                    </button>
                  ))}
                </div>
              )}
              {result !== undefined && (
                <div role="status" className={'feedback ' + (result ? 'right' : 'wrong')}>
                  {result ? (
                    <>
                      <Check size={18} /> Correct
                    </>
                  ) : (
                    'Correct answer · ' + correct
                  )}
                  {drill?.hint && !result && <p>{drill.hint}</p>}
                </div>
              )}
            </section>
          )}
          {turned ? (
            <div className="ratings">
              {ratings.map(([value, label], i) => (
                <button
                  key={value}
                  className={i === 2 ? 'primary' : 'secondary'}
                  onClick={() => record(value)}
                >
                  {label}
                  <kbd>{i + 1}</kbd>
                </button>
              ))}
            </div>
          ) : (
            (mode === 'cards' || result !== undefined) && (
              <button className="primary wide" onClick={proceed}>
                {mode === 'cards' ? 'Show answer' : index === count - 1 ? 'Finish' : 'Continue'}{' '}
                <ArrowRight size={18} />
              </button>
            )
          )}
          {mode === 'cards' && (
            <p className="hint center">
              {turned ? 'Rate your recall with 1–4' : 'Press space to reveal the answer'}
            </p>
          )}
        </>
      )}
    </div>
  )
}
