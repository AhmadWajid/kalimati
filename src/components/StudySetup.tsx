import { useState } from 'react'
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Headphones,
  Keyboard,
  Layers,
  ListChecks,
  Timer,
} from 'lucide-react'
import { shuffle, studyOrder, type Item, type Mode } from '@/lib/study'
import { fmt, Modal, Select, useStudy } from './shared'

const formats = [
  ['quiz', 'Multiple choice', 'Tap the answer', ListChecks],
  ['cards', 'Flashcards', 'Flip and rate', Layers],
  ['listen', 'Listening', 'Listen and tap', Headphones],
  ['write', 'Typing', 'Write the answer', Keyboard],
] as const

export function StudyThrough({ onChange }: { onChange?: (value: string) => void }) {
  const { p, c, set } = useStudy()
  const current = c.byKey[p.current]
  function change(v: string) {
    set((s) => ({ ...s, preferencesChanged: Date.now(), vocabThrough: v }))
    onChange?.(v)
  }
  return (
    <div className="scope-box">
      <div className="row scope-label">
        <BookOpenCheck size={22} />
        <div>
          <strong>Study through</strong>
          <p>
            {p.vocabThrough === 'studied'
              ? 'Only words you’ve reviewed.'
              : p.vocabThrough
                ? 'This lesson and all earlier lessons.'
                : 'Set the last lesson you know to avoid new words.'}
          </p>
        </div>
      </div>
      <div className="scope-control">
        {current?.words.length > 0 && p.vocabThrough !== current.key && (
          <button className="text use-current" onClick={() => change(current.key)}>
            Use {current.title.split(' · ')[0]}
          </button>
        )}
        <Select label="Study through" value={p.vocabThrough} change={change}>
          <option value="">All lessons</option>
          <option value="studied">Studied words only</option>
          {c.stages.map((s) => (
            <optgroup label={'Stage ' + s.number} key={s.number}>
              {c.units
                .filter((u) => u.stage === s.number && u.words.length)
                .map((u) => (
                  <option value={u.key} key={u.key}>
                    S{u.stage} · {u.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </div>
    </div>
  )
}

type SetupProps = {
  items: Item[]
  pool: Item[]
  title: string
  initialMode?: Mode
  close?: () => void
  empty?: string
}
export function StudySetup({ items, pool, title, initialMode = 'quiz', close, empty }: SetupProps) {
  const { start, p } = useStudy()
  const [mode, choose] = useState<Mode>(initialMode)
  const [reverse, flip] = useState(false)
  const [order, sort] = useState('smart')
  const [length, limit] = useState(10)
  const [speed, time] = useState(false)
  const timed = mode === 'quiz' && speed
  const size = timed
    ? Math.min(100, items.length)
    : length
      ? Math.min(length, items.length)
      : items.length
  const warning = !size
    ? empty || 'No matches. Adjust the lesson limit or filters.'
    : (mode === 'listen' || mode === 'quiz') && pool.length < 2
      ? 'Include at least two items for answer choices, or try flashcards.'
      : ''
  function launch() {
    if (warning) return
    const deck =
      timed || order === 'shuffle' ? shuffle(items) : order === 'smart' ? studyOrder(items, p) : items
    close?.()
    start({
      title: timed ? 'Speed round' : title,
      answerPool: pool,
      items: deck.slice(0, size),
      remaining: timed ? [] : deck.slice(size),
      mode,
      reverse: mode === 'listen' ? false : reverse,
      timed,
    })
  }
  return (
    <div className="builder">
      <div className="format-grid" role="group" aria-label="Answer format">
        {formats.map(([value, name, description, Icon]) => (
          <button key={value} aria-pressed={mode === value} onClick={() => choose(value)}>
            <Icon size={21} />
            <span>
              <strong>{name}</strong>
              <small>{description}</small>
            </span>
            {mode === value && <Check className="format-check" size={16} />}
          </button>
        ))}
      </div>
      {mode === 'quiz' && (
        <label className="speed-control row">
          <input type="checkbox" checked={speed} onChange={(e) => time(e.target.checked)} />
          <Timer size={16} />
          60-second speed round {p.bestSpeed > 0 && <small>Best {p.bestSpeed}</small>}
        </label>
      )}
      <div className="setup-fields">
        {mode !== 'listen' && (
          <div>
            Direction
            <Select label="Direction" value={+reverse} change={(v) => flip(!!+v)}>
              <option value="0">Arabic → English</option>
              <option value="1">English → Arabic</option>
            </Select>
          </div>
        )}
        {!timed && (
          <>
            <div>
              Session length
              <Select
                label="Session length"
                value={length >= items.length ? 0 : length}
                change={(v) => limit(+v)}
              >
                {[5, 10, 20, 30, 50, 100]
                  .filter((n) => n < items.length)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n} {mode === 'cards' ? 'cards' : 'questions'}
                    </option>
                  ))}
                <option value="0">All {fmt(items.length)}</option>
              </Select>
            </div>
            <div>
              Order
              <Select label="Order" value={order} change={sort}>
                <option value="smart">Due first</option>
                <option value="normal">Course order</option>
                <option value="shuffle">Shuffle</option>
              </Select>
            </div>
          </>
        )}
      </div>
      {warning && (
        <p role="status" className="setup-warning">
          {warning}
        </p>
      )}
      <div className="start-wrap">
        <button className="primary wide" disabled={!!warning} onClick={launch}>
          {timed ? 'Start speed round' : mode === 'cards' ? 'Start flashcards' : 'Start test'}
          {size > 0 && !timed
            ? ' · ' +
              fmt(size) +
              (mode === 'cards'
                ? size === 1
                  ? ' card'
                  : ' cards'
                : size === 1
                  ? ' question'
                  : ' questions')
            : ''}
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  )
}

export function Configure(props: SetupProps & { close: () => void }) {
  return (
    <Modal title="How do you want to study?" close={props.close}>
      <p>
        {props.title} · {fmt(props.items.length)} available
      </p>
      <StudySetup {...props} />
    </Modal>
  )
}
