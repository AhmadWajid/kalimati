import { useState } from 'react'
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Layers,
  SlidersHorizontal,
  RefreshCw,
  X,
  Clock3,
  Star,
  BookOpen,
} from 'lucide-react'
import { matches, practicePool, stats, vocabularyPool, isSingle, type Item } from '@/lib/study'
import { ResumeDeck, Arabic, Audio, Save, Select, useStudy, fmt } from './shared'
import { Configure, StudyThrough } from './StudySetup'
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
  const [filters, toggleFilters] = useState(false)
  function changeThrough(value: string) {
    if (value) {
      unitTo('')
      stageTo(0)
      if (value === 'studied' && filter === 'New') filterTo('All')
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
  const results = scoped.filter((w) => matches(w, query))
  const { seen, weak, due, mastered } = stats(results, p),
    saved = new Set(p.saved)
  const groups: Record<string, Item[]> = {
    All: results,
    Saved: results.filter((w) => saved.has(w.id)),
    New: results.filter((w) => !p.memory[w.id]),
    Due: due,
    Difficult: weak,
    Studied: seen,
    Mastered: mastered,
  }
  const items = Object.hasOwn(groups, filter) ? groups[filter] : results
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
  const later =
    !!unit &&
    !sentences &&
    p.vocabThrough &&
    p.vocabThrough !== 'studied' &&
    c.units.findIndex((u) => u.key === unit) > c.units.findIndex((u) => u.key === p.vocabThrough)
  const quick = ['All', 'Saved', 'Due', 'Difficult']
  const active = !!(section || unit || (!sentences && singles) || !quick.includes(filter))
  function selectFilter(label: string) {
    filterTo(label)
    toPage(0)
  }
  const available = new Set(list.map((w) => w.unit))
  const noun = sentences ? 'sentence' : 'word'
  return (
    <div className="library study-page">
      <div className="page-heading">
        <div>
          <h1>Vocabulary</h1>
          <p>Find a {noun}, save it, or study your selection.</p>
        </div>
        <div className="segmented" role="group" aria-label="Vocabulary type">
          {['Words', 'Sentences'].map((label, i) => (
            <button
              key={label}
              aria-pressed={!!i === sentences}
              onClick={() => {
                if (!!i === sentences) return
                switchTo(!!i)
                selectFilter('All')
                search('')
                singleOnly(false)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ResumeDeck />
      {!sentences && <StudyThrough onChange={changeThrough} />}
      <div className="browse-tools">
        <label className="search">
          <Search size={19} />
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
        <button
          className="secondary filters-toggle"
          aria-expanded={filters}
          onClick={() => toggleFilters(!filters)}
        >
          <SlidersHorizontal size={16} />
          Filters {active ? '•' : ''}
        </button>
        <button
          className="primary launch-vocab"
          disabled={!items.length}
          onClick={() => configure(true)}
        >
          <Layers size={17} />
          Study {noun}s
        </button>
      </div>
      {filters && (
        <section className="card filter-sheet">
          <div className="setup-fields">
            <div>
              Stage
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
            </div>
            <div>
              One lesson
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
                  .filter(
                    (u) => (!section || u.stage === section) && (available.has(u.key) || u.key === unit),
                  )
                  .map((u) => (
                    <option key={u.key} value={u.key}>
                      {section ? '' : 'S' + u.stage + ' · '}
                      {u.title}
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              Progress
              <Select label="Progress filter" value={filter} change={selectFilter}>
                {Object.keys(groups).map((k) => (
                  <option value={k} key={k}>
                    {k} ({fmt(groups[k].length)})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="row spread">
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
            <button className="text" onClick={reset}>
              Clear filters
            </button>
          </div>
        </section>
      )}
      <div className="collection-strip" role="group" aria-label="Collections">
        {quick.map((label, i) => {
          const Icon = [BookOpen, Bookmark, Clock3, Star][i]
          return (
            <button key={label} aria-pressed={filter === label} onClick={() => selectFilter(label)}>
              <Icon size={16} />
              {label} <span>{fmt(groups[label].length)}</span>
            </button>
          )
        })}
      </div>
      {active && !filters && (
        <div className="row active-filters">
          {section > 0 && !unit && <span>Stage {section}</span>}
          {unit && <span>{c.byKey[unit]?.title}</span>}
          {!quick.includes(filter) && <span>{filter}</span>}
          {singles && !sentences && <span>Single words</span>}
          <button className="text row" onClick={reset}>
            <X size={14} />
            Clear filters
          </button>
        </div>
      )}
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
            <h2>
              {later
                ? 'Beyond your lesson limit'
                : filter === 'Saved'
                  ? 'No saved ' + noun + 's here'
                  : 'No matches'}
            </h2>
            <p>
              {later
                ? 'Choose a later lesson under Study through to include this one.'
                : !list.length
                  ? 'Choose a lesson to include new words.'
                  : filter === 'Saved'
                    ? 'Tap the bookmark beside a ' + noun + ' to study it here.'
                    : filter === 'Due'
                      ? 'No reviews due in this selection.'
                      : filter === 'Difficult'
                        ? 'No difficult items left in this selection.'
                        : 'Try another search or group.'}
            </p>
            {!!list.length && (
              <button className="secondary" onClick={reset}>
                <RefreshCw size={16} />
                Clear filters
              </button>
            )}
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
          pool={practicePool(filter, items, scoped, p)}
          initialMode="cards"
          title={unit && c.byKey[unit] ? c.byKey[unit].title : title + ' · ' + filter}
          close={() => configure(false)}
        />
      )}
    </div>
  )
}
