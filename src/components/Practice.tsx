import { useState } from 'react'
import {
  Brain,
  Headphones,
  PenLine,
  Timer,
  Layers,
  MessagesSquare,
  NotebookPen,
  ChevronRight,
  ArrowRight,
  BookOpen,
  Flame,
  Target,
  CheckCircle,
  ChartColumn,
} from 'lucide-react'
import { stats, shuffle, vocabularyPool, streak, activities, doneCount, type Mode } from '@/lib/study'
import { Arabic, Audio, Select, useStudy, fmt } from './shared'
import { Transfer } from './Transfer'
import { DailyGoal } from './Learn'
import { Configure, StudyThrough } from './Library'

export function Practice() {
  const { c, p, start, vocab, detail } = useStudy()
  const [stage, change] = useState(0),
    [mode, choose] = useState<Mode>()
  const units = c.units.filter((u) => !stage || u.stage === stage),
    words = vocabularyPool(c, p).filter((w) => !stage || w.stage === stage)
  const { due, weak, seen } = stats(words, p)
  const learn = words.filter((w) => !p.memory[w.id]),
    plan = [...due, ...learn, ...seen.filter((w) => !due.includes(w))].slice(0, 20)
  const modes = [
    [
      Brain,
      'Difficult words',
      weak.length + ' to revisit',
      () => start({ title: 'Difficult words', items: weak, mode: 'cards' }),
      !weak.length,
    ],
    [Headphones, 'Listening', 'Hear Arabic and pick the meaning', () => choose('listen')],
    [PenLine, 'Typed recall', 'Translate from memory', () => choose('write')],
    [
      Timer,
      'Speed round',
      '60 seconds · Best ' + p.bestSpeed,
      () =>
        start({
          title: 'Speed round',
          mode: 'quiz',
          items: shuffle(words).slice(0, 100),
          answerPool: words,
          timed: true,
        }),
      words.length < 2,
    ],
    [Layers, 'Flashcards', 'Choose a lesson or mix words', () => vocab({ stage })],
    [MessagesSquare, 'Sentences', 'Translate full sentences', () => vocab({ stage, sentences: true })],
    [
      NotebookPen,
      'Grammar blitz',
      '15 mixed questions',
      () =>
        start({
          title: 'Grammar blitz',
          mode: 'grammar',
          items: [],
          drills: shuffle(units.flatMap((u) => u.drills)).slice(0, 15),
        }),
    ],
    [BookOpen, 'Quick test', 'Multiple choice vocabulary', () => choose('quiz')],
  ] as const
  return (
    <div className="narrow">
      <div className="row spread titleblock">
        <h1>Practice</h1>
        <Select label="Stage" value={stage} change={(v) => change(+v)}>
          <option value={0}>All stages</option>
          {c.stages.map((s) => (
            <option key={s.number} value={s.number}>
              Stage {s.number}
            </option>
          ))}
        </Select>
      </div>
      <div className="limits row spread">
        <StudyThrough />
        <span>{fmt(words.length)} vocabulary entries</span>
      </div>
      <section className="card review row spread">
        <div>
          <h2>Smart review</h2>
          <p>
            {due.length} due · {plan.filter((w) => !p.memory[w.id]).length} new words
          </p>
        </div>
        <button
          className="primary"
          disabled={!plan.length}
          onClick={() => start({ mode: 'cards', items: plan, title: 'Smart review' })}
        >
          Review {plan.length} <ArrowRight size={17} />
        </button>
      </section>
      <div className="grid">
        {modes.map(([Icon, title, desc, action, disabled]) => (
          <button key={title} className="card listrow" disabled={disabled} onClick={action}>
            <span className="square">
              <Icon size={22} />
            </span>
            <span className="grow">
              <strong>{title}</strong>
              <span className="meta">{desc}</span>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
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
      {mode && (
        <Configure
          title="Practice"
          items={words}
          wordPool={words}
          initialMode={mode}
          close={() => choose(undefined)}
        />
      )}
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
