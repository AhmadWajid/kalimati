import { useState } from 'react'
import {
  Search,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  BookOpen,
  Bookmark,
  RefreshCw,
} from 'lucide-react'
import {
  shuffle,
  matches,
  stats,
  vocabularyPool,
  studyOrder,
  isSingle,
  type Item,
  type Mode,
} from '@/lib/study'
import { Arabic, Audio, Save, Select, useStudy, fmt, Modal } from './shared'
export function StudyThrough({ onChange }: { onChange?: (value: string) => void }) {
  const { c, p, set } = useStudy()
  return (
    <div className="row through">
      <span>Study through</span>
      <Select
        label="Study through"
        value={p.vocabThrough}
        change={(v) => {
          set((s) => ({ ...s, preferencesChanged: Date.now(), vocabThrough: v }))
          onChange?.(v)
        }}
      >
        <option value="">No limit</option>
        <option value="studied">Studied words only</option>
        {c.stages.map((s) => (
          <optgroup label={'Stage ' + s.number} key={s.number}>
            {c.units
              .filter((u) => u.stage === s.number && u.words.length)
              .map((u) => (
                <option key={u.key} value={u.key}>
                  S{u.stage} · {u.title}
                </option>
              ))}
          </optgroup>
        ))}
      </Select>
    </div>
  )
}

export function Configure({
  items,
  close,
  title,
  initialMode = 'cards',
  wordPool,
  onThrough,
}: {
  items: Item[]
  close: () => void
  title: string
  initialMode?: Mode
  wordPool?: Item[]
  onThrough?: (v: string) => void
}) {
  const { start, p } = useStudy()
  const [mode, choose] = useState<Mode>(initialMode),
    [reverse, flip] = useState(false),
    [order, sort] = useState('smart'),
    [n, limit] = useState(10)
  const size = Math.min(n, items.length)
  const needChoices = (mode === 'listen' || mode === 'quiz') && wordPool && wordPool.length < 2
  function launch() {
    close()
    const deck = order === 'shuffle' ? shuffle(items) : order === 'smart' ? studyOrder(items, p) : items
    start({
      title,
      answerPool: wordPool,
      items: deck.slice(0, size),
      remaining: deck.slice(size),
      mode,
      reverse: mode === 'listen' ? false : reverse,
    })
  }
  return (
    <Modal title="Study session" close={close}>
      <p>
        {title} · {fmt(items.length)} available
      </p>
      {wordPool && (
        <div className="setting limit-setting">
          <StudyThrough onChange={onThrough} />
        </div>
      )}
      <div className="setting">
        Study mode
        <Select label="Study mode" value={mode} change={(v) => choose(v as Mode)}>
          <option value="cards">Flashcards</option>
          <option value="quiz">Multiple choice</option>
          <option value="listen">Listening</option>
          <option value="write">Typed recall</option>
        </Select>
      </div>
      {mode !== 'listen' && (
        <div className="setting">
          Direction
          <Select label="Direction" value={+reverse} change={(v) => flip(!!+v)}>
            <option value="0">Arabic to English</option>
            <option value="1">English to Arabic</option>
          </Select>
        </div>
      )}
      <div className="setting">
        Session length
        <Select label="Session length" value={size} change={(v) => limit(+v)}>
          {[5, 10, 20, 30, 50, 100]
            .filter((v) => v < items.length)
            .map((i) => (
              <option value={i} key={i}>
                {i}
              </option>
            ))}
          <option value={items.length}>All {fmt(items.length)}</option>
        </Select>
      </div>
      <div className="setting">
        Order
        <Select label="Order" value={order} change={sort}>
          <option value="smart">Due, then new</option>
          <option value="normal">Course order</option>
          <option value="shuffle">Shuffle</option>
        </Select>
      </div>
      {!size ? (
        <p role="status">No words match this limit. Choose a later lesson or change your filters.</p>
      ) : needChoices ? (
        <p role="status">Choose at least two words for this mode, or use flashcards or typed recall.</p>
      ) : null}
      <button className="primary wide" disabled={!size || !!needChoices} onClick={launch}>
        Start session <ArrowRight size={18} />
      </button>
    </Modal>
  )
}
export function Library({ params }: { params: URLSearchParams }) {
  const { c, p, detail } = useStudy()
  const [section, stageTo] = useState(Number(params.get('stage')) || 0),
    [unit, unitTo] = useState(params.get('unit') || '')
  const [filter, filterTo] = useState(params.get('filter') || 'All'),
    [query, search] = useState('')
  const [sentences, switchTo] = useState(params.has('sentences')),
    [page, toPage] = useState(0)
  const [config, configure] = useState(false),
    [singles, singleOnly] = useState(false)
  function changeThrough(value: string) {
    if (value && value !== 'studied') {
      unitTo('')
      if (section && c.byKey[value].stage !== section) stageTo(0)
    }
    toPage(0)
  }
  const list = sentences ? c.sentences : vocabularyPool(c, p)
  const scoped = list.filter(
    (w) =>
      (!section || section === w.stage) &&
      (!unit || unit === w.unit) &&
      (!singles || sentences || isSingle(w)),
  )
  const { seen, weak, due, mastered } = stats(scoped, p),
    saved = new Set(p.saved)
  const groups: Record<string, Item[]> = {
    All: scoped,
    Saved: scoped.filter((w) => saved.has(w.id)),
    New: scoped.filter((w) => !p.memory[w.id]),
    Due: due,
    Difficult: weak,
    Studied: seen,
    Mastered: mastered,
  }
  const items = (groups[filter] || scoped).filter((w) => matches(w, query))
  const title = sentences ? 'Sentences' : 'Vocabulary'
  const last = Math.max(0, Math.ceil(items.length / 30) - 1),
    index = Math.min(page, last)
  function reset() {
    search('')
    stageTo(0)
    unitTo('')
    filterTo('All')
    singleOnly(false)
    toPage(0)
  }
  return (
    <div className="library narrow">
      <div className="row spread titleblock">
        <div>
          <h1>{title}</h1>
          <p>
            {fmt(items.length)} {sentences ? 'sentence' : 'word'}
            {items.length !== 1 ? 's' : ''} ·{' '}
            {unit ? c.byKey[unit]?.title : section ? 'Stage ' + section : 'All stages'}
          </p>
        </div>
        <button className="primary" disabled={!items.length} onClick={() => configure(true)}>
          <Layers size={18} />
          Study {sentences ? 'sentences' : 'words'}
        </button>
      </div>
      <div className="row filters">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search"
            placeholder="Search Arabic or English"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              toPage(0)
            }}
          />
        </label>
        <Select
          label="Stage"
          value={section}
          change={(v) => {
            stageTo(+v)
            unitTo('')
            toPage(0)
          }}
        >
          <option value={0}>All stages</option>
          {c.stages.map((s) => (
            <option key={s.number} value={s.number}>
              Stage {s.number}
            </option>
          ))}
        </Select>
        <Select
          label="Lesson"
          value={unit}
          change={(v) => {
            unitTo(v)
            toPage(0)
          }}
        >
          <option value="">All lessons</option>
          {c.units
            .filter((u) => (!section || u.stage === section) && u.words.length)
            .map((u) => (
              <option key={u.key} value={u.key}>
                {section ? '' : 'S' + u.stage + ' · '}
                {u.title}
              </option>
            ))}
        </Select>
      </div>
      {!sentences && (
        <div className="limits row spread">
          <StudyThrough onChange={changeThrough} />
          <span>
            {p.vocabThrough === 'studied'
              ? 'Only words you’ve already reviewed.'
              : p.vocabThrough
                ? 'Includes this lesson and earlier lessons.'
                : 'Choose the last lesson you’ve learned.'}
          </span>
        </div>
      )}
      <div className="parts">
        {Object.keys(groups).map((k) => (
          <button
            key={k}
            onClick={() => {
              filterTo(k)
              toPage(0)
            }}
            aria-pressed={filter === k}
          >
            {k === 'Saved' && <Bookmark size={14} />}
            {k}
            {k !== 'All' && k !== 'New' ? ' ' + fmt(groups[k].length) : ''}
          </button>
        ))}
      </div>
      <div className="row spread smalltools">
        {!sentences ? (
          <label className="row">
            <input
              type="checkbox"
              checked={singles}
              onChange={() => {
                singleOnly(!singles)
                toPage(0)
              }}
            />
            Single words only
          </label>
        ) : (
          <span />
        )}
        <button
          className="row text"
          onClick={() => {
            switchTo(!sentences)
            filterTo('All')
            toPage(0)
            search('')
          }}
        >
          <BookOpen size={16} />
          {sentences ? 'Browse words' : 'Browse sentences'}
        </button>
      </div>
      <div className="card rows">
        {items.slice(index * 30, index * 30 + 30).map((w) => (
          <div className="wordrow" key={w.id}>
            <Audio text={w.arabic} />
            <button onClick={() => detail(w)} className="wordinfo">
              <Arabic text={w.arabic} />
              <span>
                {w.english}
                <small>
                  Stage {w.stage} · {c.byKey[w.unit].title.split(' · ')[0]}
                </small>
              </span>
            </button>
            {p.memory[w.id] && (
              <span className="badge">
                {p.memory[w.id].again
                  ? 'Difficult'
                  : p.memory[w.id].level >= 5
                    ? 'Mastered'
                    : 'Learning'}
              </span>
            )}
            <Save item={w} />
          </div>
        ))}
        {!items.length && (
          <div className="empty">
            <h2>No matches</h2>
            <p>
              {filter === 'Saved'
                ? 'Bookmark a word to study it here.'
                : filter === 'Due'
                  ? 'No reviews due in this selection.'
                  : filter === 'Difficult'
                    ? 'No difficult items left in this selection.'
                    : 'Try another search or group.'}
            </p>
            <button className="secondary" onClick={reset}>
              <RefreshCw size={16} />
              Clear filters
            </button>
          </div>
        )}
      </div>
      {last > 0 && (
        <div className="row centered pager">
          <button
            className="icon"
            disabled={!index}
            aria-label="Previous page"
            onClick={() => {
              toPage(index - 1)
              window.scrollTo(0, 0)
            }}
          >
            <ChevronLeft />
          </button>
          {index + 1} / {last + 1}
          <button
            className="icon"
            aria-label="Next page"
            disabled={index === last}
            onClick={() => {
              toPage(index + 1)
              window.scrollTo(0, 0)
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {config && (
        <Configure
          items={items}
          wordPool={sentences ? undefined : filter === 'Studied' ? seen : scoped}
          onThrough={changeThrough}
          title={unit ? c.byKey[unit].title : title + ' · ' + filter}
          close={() => configure(false)}
        />
      )}
    </div>
  )
}
