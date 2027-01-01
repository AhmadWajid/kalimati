import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useMemo,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { pauseDownload, selectVoice, startDownload, voiceState, watchVoice } from '@/lib/voicePack'
import { deviceVoice, speak, stopSpeech, subscribe, pendingText } from '@/lib/reader'
import { Play, Bookmark, ChevronDown, Volume2, X } from 'lucide-react'
import {
  restoreDeck,
  sizeOf,
  strip,
  type Catalogue,
  type Item,
  type Progress,
  type Round,
} from '@/lib/study'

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
export function Audio({ text, large = false }: { text: string; large?: boolean }) {
  const { p, toast } = useStudy()
  const loading = useSyncExternalStore(subscribe, () => pendingText() === text, () => false)
  return (
    <button
      className={'icon audio ' + (large ? 'large' : '')}
      aria-busy={loading}
      aria-label={loading ? 'Preparing pronunciation' : 'Listen to pronunciation'}
      title={loading ? 'Preparing Arabic audio…' : 'Listen'}
      onClick={() => speak(text, p.slow, toast)}
    >
      {loading ? '…' : <Volume2 size={large ? 25 : 19} />}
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
      <VoiceSetting />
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

function VoiceSetting() {
  const { status, active, system, percent } = useSyncExternalStore(watchVoice, voiceState, voiceState)
  const [name, setName] = useState('')
  useEffect(() => {
    const refresh = () => setName(deviceVoice()?.name || '')
    refresh()
    window.speechSynthesis?.addEventListener('voiceschanged', refresh)
    return () => window.speechSynthesis?.removeEventListener('voiceschanged', refresh)
  }, [])
  const details = {
    waiting: 'Fusha · 58 MB · Waiting for a faster connection',
    downloading: `Downloading Fusha · ${percent}% of 58 MB`,
    paused: 'Fusha · 58 MB · Paused',
    ready: active ? 'Male · Downloaded' : 'Fusha · Downloaded',
    failed: 'Fusha unavailable · Try again',
    unsupported: 'Fusha unavailable in this browser',
  }
  return (
    <div className="setting voice-setting">
      <div>
        <strong>{system ? 'Built-in · ' + (name || 'Unavailable') : 'Arabic voice · Fusha'}</strong>
        <small>{details[status]}</small>
        {name && status !== 'ready' && !system && (
          <button className="voice-choice" onClick={() => {
            stopSpeech()
            pauseDownload()
            selectVoice(false)
          }}>Use built-in {name} instead</button>
        )}
        {status === 'downloading' && <progress aria-label="Downloading Fusha" max={100} value={percent} />}
      </div>
      {status === 'ready' ? (
        <input type="checkbox" role="switch" aria-label="Use Fusha" checked={active} disabled={!name && active}
          onChange={() => { stopSpeech(); selectVoice(!active) }} />
      ) : status !== 'unsupported' && (
        <button className="secondary" onClick={status === 'downloading' ? pauseDownload : startDownload}>
          {status === 'downloading' ? 'Pause' : status === 'paused' ? 'Resume' : status === 'failed' ? 'Retry' : 'Download'}
        </button>
      )}
    </div>
  )
}

export function ResumeDeck() {
  const { p, c, start } = useStudy()
  const round = useMemo(() => restoreDeck(c, p.practice), [c, p.practice])
  if (!round || !p.practice) return null
  return (
    <button
      className="card listrow resume-deck"
      onClick={() => start({ ...round, resumePractice: true })}
    >
      <Play size={18} />
      <span className="grow">
        <strong>Resume · {round.title}</strong>
        <span className="meta">
          {p.practice.spot.index + 1} of {sizeOf(round)} · Saved on this device
        </span>
      </span>
    </button>
  )
}
