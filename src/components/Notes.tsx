import { ArrowLeft, ArrowRight, BookOpenText, Check } from 'lucide-react'
import type { Note } from '@/lib/study'
import { Arabic, Audio } from './shared'

export function Notes({
  notes,
  index,
  move,
  finish,
  read = false,
}: {
  notes: Note[]
  index: number
  move: (i: number) => void
  finish: () => void
  read?: boolean
}) {
  const note = notes[index]
  const last = index === notes.length - 1
  return (
    <section className="card notebook" aria-label="Unit notes">
      <div className="row spread note-top">
        <div className="row">
          <BookOpenText size={21} /> Unit notes {read && <Check size={17} aria-label="Completed" />}
        </div>
        <span>
          {index + 1} of {notes.length}
        </span>
      </div>
      <div className="note-steps">
        {notes.map((n, i) => (
          <button
            key={n.id}
            onClick={() => move(i)}
            aria-label={'Note ' + (i + 1) + ' · ' + n.title}
            title={n.title}
            aria-current={i === index ? 'step' : undefined}
            className={i <= index ? 'filled' : ''}
          />
        ))}
      </div>
      <div className="note-copy" key={note.id} aria-live="polite">
        <h2>{note.title}</h2>
        <p>{note.body}</p>
        {!!note.examples?.length && (
          <div className="examples">
            {note.examples.map((ex) => (
              <div key={ex.id} className="row example">
                <Audio text={ex.arabic} />
                <div className="grow">
                  <Arabic text={ex.arabic} />
                  <p>{ex.english}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="row spread note-actions">
        <button className="row text" disabled={!index} onClick={() => move(index - 1)}>
          <ArrowLeft size={16} /> Back
        </button>
        <button className="primary" onClick={() => (last ? finish() : move(index + 1))}>
          {last ? (read ? 'Go to activities' : 'Finish notes') : 'Next note'} <ArrowRight size={16} />
        </button>
      </div>
    </section>
  )
}
