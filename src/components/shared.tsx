import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { Bookmark, ChevronDown, Volume2, X } from 'lucide-react'
import { strip, type Catalogue, type Item, type Progress, type Round } from '@/lib/study'

export type Page = 'learn' | 'vocabulary' | 'practice' | 'progress'
export type LibraryOptions = { unit?: string; stage?: number; filter?: string; sentences?: boolean }
type Store = {
  c: Catalogue
  p: Progress
  set: Dispatch<SetStateAction<Progress>>
  go: (page: Page) => void
  open: (key: string) => void
  vocab: (options?: LibraryOptions) => void
  start: (r: Round) => void
  detail: (item: Item) => void
  cloud: React.ReactNode
  settings: () => void
  toast: (s: string) => void
}
export const StoreContext = createContext<Store>(null!)
export const useStudy = () => useContext(StoreContext)
export const fmt = (n: number) => n.toLocaleString('en-US')
export function Arabic({ text, className = '' }: { text: string; className?: string }) {
  const { p } = useStudy()
  return (
    <bdi lang="ar" dir="rtl" className={className}>
      {p.vowels ? text : strip(text)}
    </bdi>
  )
}
export function speak(text: string, slow: boolean, toast: (s: string) => void) {
  const synth = window.speechSynthesis
  const failed = () => toast('Arabic speech is unavailable. Enable an Arabic voice on your device.')
  if (!synth) return failed()
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = synth.getVoices().find((v) => v.lang.startsWith('ar'))
  if (voice) utterance.voice = voice
  utterance.lang = voice?.lang || 'ar-SA'
  utterance.rate = slow ? 0.6 : 0.88
  utterance.onerror = (e) => {
    if (!['interrupted', 'canceled'].includes(e.error)) failed()
  }
  synth.speak(utterance)
}
export function Audio({ text, large = false }: { text: string; large?: boolean }) {
  const { p, toast } = useStudy()
  return (
    <button
      className={'icon audio ' + (large ? 'large' : '')}
      aria-label="Listen to pronunciation"
      title="Listen"
      onClick={() => speak(text, p.slow, toast)}
    >
      <Volume2 size={large ? 25 : 19} />
    </button>
  )
}
export function Save({ item }: { item: Item }) {
  const { p, set } = useStudy(),
    saved = p.saved.includes(item.id)
  return (
    <button
      className={'icon ' + (saved ? 'saved' : '')}
      title={saved ? 'Remove bookmark' : 'Save word'}
      aria-pressed={saved}
      onClick={() =>
        set((s) => ({
          ...s,
          bookmarkTimes: { ...s.bookmarkTimes, [item.id]: Date.now() },
          saved: saved ? s.saved.filter((id) => id !== item.id) : [...s.saved, item.id],
        }))
      }
    >
      <Bookmark fill={saved ? 'currentColor' : 'none'} size={19} />
    </button>
  )
}
export function Select({
  label,
  value,
  change,
  children,
}: {
  label: string
  value: string | number
  change: (s: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="select">
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function Modal({
  children,
  close,
  title,
}: {
  children: React.ReactNode
  close: () => void
  title: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Definition({ item }: { item: Item }) {
  const alternatives = item.alternativeEnglish?.filter((s) => s !== item.english)
  return (
    <div className="definition">
      {item.transliteration && <i>{item.transliteration}</i>}
      <h2>{item.english}</h2>
      {!!alternatives?.length && <p>{alternatives.join(' · ')}</p>}
      {item.note && <p className="note">{item.note}</p>}
      <div className="forms">
        {item.gender && <span>{item.gender === 'f' ? 'Feminine' : 'Masculine'}</span>}
        {Object.entries({ Plural: item.plural, Feminine: item.feminine, Past: item.past }).map(
          ([label, v]) =>
            v ? (
              <span key={label}>
                {label} <Arabic text={v} />
              </span>
            ) : null,
        )}
      </div>
    </div>
  )
}
export function WordDetail({ item, close }: { item: Item; close: () => void }) {
  const { c } = useStudy(),
    u = c.byKey[item.unit]
  const ex =
    item.kind === 'word' &&
    u.sentences.find((s) =>
      strip(s.arabic)
        .split(/[ .،؟!]/)
        .includes(strip(item.arabic)),
    )
  return (
    <Modal close={close} title={u.title}>
      <div className="center">
        <Arabic className="big" text={item.arabic} />
        <div className="row centered">
          <Audio text={item.speak || item.arabic} />
          <Save item={item} />
        </div>
        <Definition item={item} />
      </div>
      {ex && (
        <div className="sample">
          <div className="row spread">
            <Arabic text={ex.arabic} />
            <Audio text={ex.arabic} />
          </div>
          <p>{ex.english}</p>
        </div>
      )}
    </Modal>
  )
}
export function SettingsPanel({ close }: { close: () => void }) {
  const { p, set, cloud } = useStudy()
  const [name, setName] = useState(p.name)
  const toggles = [
    ['vowels', 'Show Arabic vowel marks'],
    ['autoAudio', 'Play Arabic automatically'],
    ['slow', 'Slower pronunciation'],
    ['dark', 'Dark mode'],
  ] as const
  return (
    <Modal title="Settings" close={close}>
      <label className="setting">
        Your name
        <input
          maxLength={35}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() =>
            set((s) => ({ ...s, preferencesChanged: Date.now(), name: name.trim() || s.name }))
          }
        />
      </label>
      <div className="setting">
        Daily goal
        <Select
          label="Daily goal"
          value={p.goal}
          change={(s) => set((v) => ({ ...v, preferencesChanged: Date.now(), goal: +s }))}
        >
          {[10, 20, 30, 50, 75, 100, 150, 200].map((v) => (
            <option value={v} key={v}>
              {v} XP
            </option>
          ))}
        </Select>
      </div>
      {toggles.map(([k, label]) => (
        <label key={k} className="setting">
          {label}
          <input
            type="checkbox"
            role="switch"
            checked={p[k]}
            onChange={() => set((s) => ({ ...s, preferencesChanged: Date.now(), [k]: !s[k] }))}
          />
        </label>
      ))}
      {cloud}
      <button className="primary wide" onClick={close}>
        Done
      </button>
    </Modal>
  )
}
