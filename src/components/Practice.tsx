import { useState } from 'react'
import {
  Brain,
  Clock3,
  Bookmark,
  Star,
  NotebookPen,
  ChevronRight,
  ArrowRight,
  BookOpen,
  Flame,
  Target,
  CheckCircle,
  ChartColumn,
} from 'lucide-react'
import {
  stats,
  practicePool,
  studyOrder,
  shuffle,
  vocabularyPool,
  streak,
  activities,
  doneCount,
  type Item,
} from '@/lib/study'
import { ResumeDeck, Arabic, Audio, Select, useStudy, fmt } from './shared'
import { Transfer } from './Transfer'
import { DailyGoal } from './Learn'
import { StudySetup, StudyThrough } from './StudySetup'

export function Practice() {
  const { c, p, start, detail } = useStudy()
  const [stage, change] = useState(0)
  const [deck, pick] = useState('All')
  const [sentences, switchTo] = useState(false)
  const units = c.units.filter((u) => !stage || u.stage === stage)
  const items = (sentences ? c.sentences : vocabularyPool(c, p)).filter(
    (w) => !stage || w.stage === stage,
  )
  const { due, weak, seen } = stats(items, p)
  const saved = new Set(p.saved)
  const choices: Record<string, Item[]> = {
    All: items,
    Studied: seen,
    Due: due,
    Difficult: weak,
    Saved: items.filter((w) => saved.has(w.id)),
  }
  const list = choices[deck]
  const drills = units.flatMap((u) => u.drills)
  const empty: Record<string, string> = {
    All: 'No words here yet. Change the stage or lesson limit.',
    Studied: 'Study some cards first, or choose All.',
    Due: 'You’re caught up. Try Studied to revisit earlier cards.',
    Difficult: 'No difficult items yet. Cards rated Hard or Again appear here.',
    Saved: 'Tap the bookmark in Vocabulary to add items here.',
  }
  const noun = sentences ? 'sentences' : 'words'
  return (
    <div className="study-page practice-page">
      <div className="page-heading">
        <div>
          <h1>Practice</h1>
          <p>Choose what to review and how to answer.</p>
        </div>
        <div className="segmented" role="group" aria-label="Practice material">
          {['Words', 'Sentences'].map((label, i) => (
            <button
              key={label}
              aria-pressed={sentences === !!i}
              onClick={() => {
                if (sentences === !!i) return
                switchTo(!!i)
                pick('All')
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ResumeDeck />
      {!sentences && <StudyThrough onChange={() => change(0)} />}
      <div className="practice-grid">
        <section className="card practice-deck">
          <div className="row spread">
            <h2>What to study</h2>
          </div>
          <Select label="Stage" value={stage} change={(v) => change(+v)}>
            <option value={0}>All stages</option>
            {c.stages.map((s) => (
              <option value={s.number} key={s.number}>
                Stage {s.number}
              </option>
            ))}
          </Select>
          <div className="deck-buttons" role="group" aria-label="Study group">
            {Object.entries(choices).map(([label, group], i) => {
              const Icon = [BookOpen, Brain, Clock3, Star, Bookmark][i]
              return (
                <button key={label} aria-pressed={label === deck} onClick={() => pick(label)}>
                  <Icon size={17} />
                  <span>
                    {label}
                    {label === 'All' ? ' ' + noun : ''}
                  </span>
                  <small>{fmt(group.length)}</small>
                </button>
              )
            })}
          </div>
        </section>
        <section className="card practice-format">
          <h2>How to answer</h2>
          <p>
            {fmt(list.length)} {noun} available · Typing is optional.
          </p>
          <StudySetup
            items={list}
            title={deck + ' ' + noun}
            pool={practicePool(deck, list, items, p)}
            empty={empty[deck]}
          />
        </section>
      </div>
      <h2 className="sectiontitle">Quick practice</h2>
      <div className="grid">
        <button
          className="card listrow"
          disabled={!items.length}
          onClick={() =>
            start({ mode: 'cards', title: 'Smart review', items: studyOrder(items, p).slice(0, 20) })
          }
        >
          <span className="square">
            <Brain size={22} />
          </span>
          <span className="grow">
            <strong>Smart review</strong>
            <span className="meta">{Math.min(items.length, 20)} flashcards · Due first</span>
          </span>
          <ChevronRight size={17} />
        </button>
        <button
          className="card listrow"
          disabled={!drills.length}
          onClick={() =>
            start({
              title: 'Grammar blitz',
              mode: 'grammar',
              items: [],
              drills: shuffle(drills).slice(0, 15),
            })
          }
        >
          <span className="square">
            <NotebookPen size={22} />
          </span>
          <span className="grow">
            <strong>Grammar blitz</strong>
            <span className="meta">
              {Math.min(15, drills.length)} multiple choice · {stage ? 'Stage ' + stage : 'All stages'}
            </span>
          </span>
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="sectiontitle row spread">
        <h2>Alphabet chart</h2>
        <button
          className="text row"
          onClick={() => start({ title: 'Arabic alphabet', mode: 'cards', items: c.alphabet })}
        >
          Study letters <ArrowRight size={15} />
        </button>
      </div>
      <div dir="rtl" className="letters">
        {c.alphabet.map((l) => (
          <div className="card center" key={l.id}>
            <button onClick={() => detail(l)}>
              <Arabic text={l.arabic} />
              <p>{l.english}</p>
            </button>
            <Audio text={l.speak!} />
          </div>
        ))}
      </div>
    </div>
  )
}
export function ProgressView() {
  const { p, c, vocab, cloud } = useStudy()
  const { seen, due, mastered, weak } = stats(c.words, p)
  const total = Object.values(p.days).reduce(
    (a, b) => ({ xp: a.xp + b.xp, studied: a.studied + b.studied, correct: a.correct + b.correct }),
    { xp: 0, studied: 0, correct: 0 },
  )
  return (
    <>
      <div className="titleblock row spread progress-head">
        <div>
          <h1>My progress</h1>
          <p>
            {p.name} · {fmt(total.xp)} XP earned
          </p>
        </div>
        <Transfer />
      </div>
      {cloud}
      <div className="columns">
        <div>
          <div className="grid metrics">
            {(
              [
                [Flame, 'Day streak', streak(p)],
                [CheckCircle, 'Activities completed', p.done.length],
                [ChartColumn, p.ipad ? 'Website reviews' : 'Cards reviewed', total.studied],
                [
                  Target,
                  p.ipad ? 'Website recall accuracy' : 'Recall accuracy',
                  total.studied ? Math.round((total.correct * 100) / total.studied) + '%' : '—',
                ],
              ] as const
            ).map(([Icon, label, value]) => (
              <div className="card metric" key={label}>
                <Icon size={20} />
                <h2>{value}</h2>
                <p>{label}</p>
              </div>
            ))}
          </div>
          {p.ipad && (
            <details className="card importSummary">
              <summary>iPad progress · {fmt(p.ipad.xp)} XP</summary>
              <p>
                {p.ipad.lessons} lessons · {p.ipad.perfect} perfect lessons · {p.ipad.badges} badges ·{' '}
                {p.ipad.bestStreak}-day best streak
              </p>
              <p>
                {p.ipad.words} words · {p.ipad.sentences} sentences · {p.ipad.letters} letters
              </p>
              <p>
                The activity total includes completed alphabet activities. Website review counts and
                accuracy cover practice on this site.
              </p>
            </details>
          )}
          <h2 className="sectiontitle">Course progress</h2>
          <div className="card rows">
            {c.stages.map((s) => {
              const units = c.units.filter((u) => u.stage === s.number),
                done = units.reduce((n, u) => n + doneCount(u, p), 0),
                count = units.reduce((n, u) => n + activities(u).length, 0)
              return (
                <div className="stage" key={s.number}>
                  <div className="row spread">
                    <strong>Stage {s.number}</strong>
                    <p>
                      {done} of {count} activities
                    </p>
                  </div>
                  <progress value={done} max={count} />
                </div>
              )
            })}
          </div>
        </div>
        <aside>
          <DailyGoal />
          <div className="card rows">
            {[
              ['Studied', seen.length],
              ['Due', due.length],
              ['Difficult', weak.length],
              ['Mastered', mastered.length],
              ['Saved', c.words.filter((w) => p.saved.includes(w.id)).length],
            ].map(([filter, n]) => (
              <button key={filter} className="listrow" onClick={() => vocab({ filter: String(filter) })}>
                <span className="grow">{filter} words</span>
                {n}
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </>
  )
}
