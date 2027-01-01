import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Layers,
  PenLine,
  Play,
  Sparkles,
  Target,
  GraduationCap,
  CheckCircle2,
  Headphones,
  MessagesSquare,
  ListChecks,
} from 'lucide-react'
import { Notes } from './Notes'
import {
  credit,
  completeActivity,
  strip,
  activities,
  doneCount,
  nextUp,
  latestActivity,
  savedSpot,
  saveSpot,
  dateKey,
  dayOffset,
  sizeOf,
  type Unit,
} from '@/lib/study'
import { Arabic, Audio, Save, Select, useStudy } from './shared'

export function DailyGoal() {
  const { settings, p } = useStudy()
  const xp = p.days[dateKey()]?.xp || 0
  const offset = (new Date().getDay() + 6) % 7
  return (
    <section className="card daily">
      <div className="spread row">
        <h2>Daily goal</h2>
        <button className="icon" title="Edit daily goal" onClick={settings}>
          <PenLine size={16} />
        </button>
      </div>
      <div className="goal row">
        <div
          style={{
            background:
              'conic-gradient(var(--green) ' + (xp / p.goal) * 360 + 'deg,var(--muted) 0)',
          }}
          className="ring"
        >
          <span>
            <Target size={31} />
          </span>
        </div>
        <div>
          <strong>
            {xp} <small>/ {p.goal} XP</small>
          </strong>
          <p>{xp >= p.goal ? 'Daily goal reached!' : p.goal - xp + ' XP to go'}</p>
        </div>
      </div>
      <div className="week">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
          const date = dayOffset(i - offset),
            day = p.days[dateKey(date)]
          return (
            <div
              key={i}
              title={date.toLocaleDateString() + ' · ' + (day?.xp || 0) + ' XP'}
              className={(i === offset ? 'today ' : '') + (day ? 'active' : '')}
            >
              <span>{d}</span>
              <b>{day ? <Check size={14} /> : i === offset ? <i /> : null}</b>
            </div>
          )
        })}
      </div>
    </section>
  )
}
function WordOfDay() {
  const { c, detail } = useStudy()
  const d = new Date(),
    n = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
  const pool = c.words.filter((w) => w.arabic.length <= 13 && w.english.length < 24 && !w.isPhrase)
  const word = pool[n % pool.length]
  return (
    <section className="card daily wordday">
      <div className="spread row">
        <h2 className="row">
          <Sparkles size={19} />
          Word of the day
        </h2>
        <Save item={word} />
      </div>
      <button className="dailyword" onClick={() => detail(word)}>
        <Arabic text={word.arabic} />
        <span>{word.english}</span>
      </button>
      <div className="row centered">
        <Audio text={word.arabic} />
        <button className="text row" onClick={() => detail(word)}>
          View word <ArrowRight size={15} />
        </button>
      </div>
    </section>
  )
}
const stages = ['Arabic foundations', 'Building sentences', 'Advanced Arabic']
export function Learn() {
  const { p, c, start, open, vocab, set } = useStudy()
  const current = c.byKey[p.current] || c.units[0]
  const [stage, stageTo] = useState(current.stage),
    [section, sectionTo] = useState(current.section)
  const s = c.stages[stage - 1],
    g = s.sections[section]
  const selected = c.units.filter((u) => u.stage === stage && u.section === section)
  const u = selected.includes(current) ? current : selected[0]
  const begin = () => {
    const next = nextUp(u, p)
    if (next.notes) return open(u.key)
    set((x) => ({ ...x, positionChanged: Date.now(), current: u.key }))
    start(next)
  }
  return (
    <>
      <section className="hero">
        <div className="eyebrow row">
          <GraduationCap size={19} />
          Stage {stage}
          <i />
          {['Beginner', 'Intermediate', 'Advanced'][stage - 1]}
        </div>
        <h1>{stages[stage - 1]}</h1>
        <p>{s.subtitle}.</p>
        <div className="actions row">
          <button className="primary" onClick={begin}>
            {latestActivity(activities(u), p)
              ? 'Resume learning'
              : nextUp(u, p).notes
                ? 'Read lesson notes'
                : doneCount(u, p)
                  ? 'Continue learning'
                  : 'Start lesson'}
            <ArrowRight size={18} />
          </button>
          <button className="secondary" onClick={() => vocab({ stage })}>
            <Layers size={17} />
            Study vocabulary
          </button>
        </div>
      </section>
      <div className="columns">
        <div className="path">
          <div className="row spread">
            <h2 className="heading">Learning path</h2>
            <Select
              label="Course stage"
              value={stage}
              change={(v) => {
                stageTo(+v)
                sectionTo(+v === 1 ? 1 : 0)
              }}
            >
              {c.stages.map((st) => (
                <option key={st.number} value={st.number}>
                  Stage {st.number}
                </option>
              ))}
            </Select>
          </div>
          <div className="parts" aria-label="Lesson groups">
            {s.sections.map((part, i) => (
              <button
                key={i}
                aria-pressed={i === section}
                onClick={(e) => {
                  sectionTo(i)
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
              >
                {part.title === 'Letters & Sounds'
                  ? 'Alphabet'
                  : part.title.replace(/^Lessons /, i === section ? 'Lessons ' : '')}
              </button>
            ))}
          </div>
          <section className="card rows" aria-label={g.title}>
            {selected.map((unit, i) => {
              const [a, b] = unit.title.split(' · '),
                arabic = unit.words[0]?.arabic || unit.titleArabic
              const count = doneCount(unit, p),
                total = activities(unit).length,
                complete = count === total,
                active = unit === u && !complete
              return (
                <button className="unit" key={unit.key} onClick={() => open(unit.key)}>
                  <span className={'tile t' + (i % 6)}>
                    <Arabic
                      className={strip(arabic).length > 4 ? 'compact' : ''}
                      text={strip(arabic).length > 7 ? strip(arabic).slice(0, 1) : arabic}
                    />
                  </span>
                  <span className="grow">
                    <span className="mini row">
                      {b ? a : 'Unit ' + (i + 1)}
                      {active && (
                        <span className="badge">
                          {count || latestActivity(activities(unit), p) ? 'In progress' : 'Up next'}
                        </span>
                      )}
                    </span>
                    <strong>{b || a}</strong>
                    <span className="meta">
                      {unit.words.length
                        ? unit.words.length + ' words'
                        : unit.alphabet.length + ' letters'}
                      <i />
                      {unit.notes.length > 0 && (
                        <>
                          {unit.notes.length} notes
                          <i />
                        </>
                      )}
                      {total - Number(!!unit.notes.length)} activities
                    </span>
                  </span>
                  {complete ? (
                    <CheckCircle2 color="var(--green)" />
                  ) : active ? (
                    <span className="play">
                      <Play size={16} fill="currentColor" />
                    </span>
                  ) : (
                    <ChevronRight size={20} />
                  )}
                </button>
              )
            })}
          </section>
          <button
            className="secondary wide"
            onClick={() =>
              start({
                mode: 'grammar',
                title: g.title + ' · Quick test',
                drills: selected.flatMap((u) => u.drills.slice(0, 3)),
                items: [],
              })
            }
          >
            <ListChecks size={18} />
            Take a quick test
          </button>
        </div>
        <aside>
          <DailyGoal />
          <WordOfDay />
        </aside>
      </div>
    </>
  )
}
export function UnitView({ u }: { u: Unit }) {
  const { go, start, p, vocab, set, c, toast } = useStudy()
  const steps = activities(u)
  const reading = steps.find((r) => r.notes)
  const index = reading ? (savedSpot(p, reading)?.index ?? 0) : 0
  function move(i: number) {
    if (!reading) return
    const now = Date.now()
    set((s) => saveSpot(s, reading.lesson!, i ? { index: i, missed: [] } : undefined, now))
  }
  const tasks = steps.filter((r) => !r.notes)
  const read = !!reading && p.done.includes(reading.lesson!)
  const count = tasks.filter((r) => p.done.includes(r.lesson!)).length
  const inProgress = tasks.filter((r) => savedSpot(p, r))
  const paused = latestActivity(inProgress, p)
  const next = paused || tasks.find((r) => !p.done.includes(r.lesson!)) || tasks[0]
  const [number, name] = u.title.split(' · ')
  function finish() {
    if (reading && read) move(0)
    if (reading && !read) {
      const now = Date.now()
      set((s) =>
        s.done.includes(reading.lesson!)
          ? s
          : credit(completeActivity(c, s, reading.lesson!, now), 10),
      )
      toast('Notes complete · +10 XP')
    }
    document.getElementById('activities')?.scrollIntoView({ block: 'start' })
  }
  return (
    <div className="lesson-view">
      <div className="lesson-tools row spread">
        <button className="row text" onClick={() => go('learn')}>
          <ArrowLeft size={16} /> Learning path
        </button>
        {next && (
          <button className="secondary" onClick={() => start(next)}>
            <Play size={15} fill="currentColor" />
            {paused
              ? 'Resume practice'
              : count === tasks.length
                ? 'Review activities'
                : count
                  ? 'Continue practice'
                  : 'Start practice'}
          </button>
        )}
      </div>
      <div className="titleblock row spread">
        <div>
          <div className="eyebrow">
            Stage {u.stage} · {name ? number : 'Alphabet'}
          </div>
          <h1>{name || number}</h1>
          <p>{u.topic}</p>
        </div>
      </div>
      <div className="lesson-grid">
        {reading && (
          <div className="lesson-reader">
            <Notes
              notes={u.notes}
              index={index}
              read={read}
              move={(i) => {
                move(i)
                const el = document.querySelector('.lesson-reader')
                if (el && el.getBoundingClientRect().top < 65) el.scrollIntoView({ block: 'start' })
              }}
              finish={finish}
            />
            {u.notes.length > 1 && (
              <details className="note-index">
                <summary>All {u.notes.length} notes in this lesson</summary>
                {u.notes.map((n, i) => (
                  <button
                    className="row"
                    key={n.id}
                    aria-current={index === i ? 'step' : undefined}
                    onClick={() => {
                      move(i)
                      document.querySelector('.lesson-reader')?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    {i + 1}. {n.title}
                  </button>
                ))}
              </details>
            )}
          </div>
        )}
        <div id="activities">
          <div className="row spread activity-heading">
            <h2>Activities</h2>
            <p>
              {count} of {tasks.length} complete{paused && ' · ' + inProgress.length + ' active'}
            </p>
          </div>
          <section className="card rows">
            {tasks.map((r) => {
              const Icon =
                r.mode === 'grammar'
                  ? ListChecks
                  : r.mode === 'listen'
                    ? Headphones
                    : r.items[0]?.kind === 'sentence'
                      ? MessagesSquare
                      : BookOpen
              const done = p.done.includes(r.lesson!)
              const spot = savedSpot(p, r)
              return (
                <button
                  key={r.lesson}
                  onClick={() => start(r)}
                  className={'listrow' + (r === next && (!done || spot) ? ' upcoming' : '')}
                >
                  <span className="square">
                    {done ? <Check aria-label="Complete" /> : <Icon size={20} />}
                  </span>
                  <span className="grow">
                    <strong>{r.title}</strong>
                    {spot && (
                      <span className="activity-spot">
                        Resume · {spot.index + 1} of {sizeOf(r)}
                        <progress
                          max={sizeOf(r)}
                          value={spot.index + Number(spot.result !== undefined)}
                        />
                      </span>
                    )}
                    <span className="meta">
                      {r.drills
                        ? sizeOf(r) + ' questions'
                        : r.items.map((w) => w.english).join(' · ')}
                    </span>
                  </span>
                  {spot || (r === next && !done) ? (
                    <Play size={16} fill="currentColor" />
                  ) : (
                    <ChevronRight size={17} />
                  )}
                </button>
              )
            })}
          </section>
          {!!u.words.length && (
            <button
              className="secondary wide"
              onClick={() => vocab({ unit: u.key, stage: u.stage })}
            >
              <Layers size={17} />
              Study {u.words.length} words
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
