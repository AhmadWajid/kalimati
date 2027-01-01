import { useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import { activities, dateKey, type Progress } from '@/lib/study'
import { backup, mergeProgress, storageKey } from '@/lib/transfer'
import { fmt, Modal, useStudy } from './shared'

function totals(p: Progress) {
  return Object.values(p.days).reduce((n, d) => n + d.xp, 0)
}

export function Transfer() {
  const { c, p, set, toast } = useStudy()
  const input = useRef<HTMLInputElement>(null)
  const [preview, show] = useState<Progress>()
  const [error, fail] = useState('')
  const [source, remember] = useState('')
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([backup(p)], { type: 'application/json' }))
    a.download = 'arabichub-progress-' + dateKey() + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function select(file?: File) {
    if (!file) return
    fail('')
    try {
      if (file.size > 5000000) throw Error('Too large')
      const text = await file.text()
      const allowed = new Set(c.units.flatMap((u) => activities(u).map((a) => a.lesson!)))
      show(mergeProgress(c, p, text, allowed))
      remember(JSON.stringify(p))
    } catch {
      fail('Choose a compatible ArabicHub study JSON file. Nothing was changed.')
    }
  }
  function apply() {
    if (!preview) return
    try {
      if (localStorage.getItem(storageKey) !== source) {
        fail('Progress changed. Refresh the page and select the file again.')
        return
      }
      localStorage.setItem(storageKey + '.beforeImport', source)
      localStorage.setItem(storageKey, JSON.stringify(preview))
      set(preview)
      toast('Progress merged and saved on this device.')
    } catch {
      fail('The backup could not be saved. Your current progress has been kept.')
    } finally {
      show(undefined)
    }
  }
  return (
    <div className="transfer">
      <div className="row">
        <button className="secondary" onClick={download}>
          <ArrowDownToLine size={16} />
          Export
        </button>
        <button className="secondary" onClick={() => input.current?.click()}>
          <ArrowUpFromLine size={16} />
          Import
        </button>
        <input
          hidden
          type="file"
          aria-label="Import progress file"
          ref={input}
          accept=".json,application/json"
          onChange={(e) => {
            select(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <Modal title="Merge progress" close={() => show(undefined)}>
          <p>
            Files are read on this device. A copy of your current progress will be saved in this browser
            before merging.
          </p>
          {[
            ['XP', totals(p), totals(preview)],
            ['Completed activities', p.done.length, preview.done.length],
            [
              'Studied words',
              c.words.filter((w) => p.memory[w.id]).length,
              c.words.filter((w) => preview.memory[w.id]).length,
            ],
            ['Bookmarks', p.saved.length, preview.saved.length],
          ].map(([label, a, b]) => (
            <div className="setting" key={label}>
              {label}
              <strong>
                {fmt(+a)} → {fmt(+b)}
              </strong>
            </div>
          ))}
          <p>
            Resume at {c.byKey[preview.current].title}. The latest review for each card is kept.
            Overlapping daily totals use the higher count.
          </p>
          <button className="primary wide" onClick={apply}>
            Merge progress
          </button>
        </Modal>
      )}
    </div>
  )
}
