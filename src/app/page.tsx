'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import { BookOpen, Layers, ChartColumn, Flame, Settings, Brain, X } from 'lucide-react'
import { initial, streak, type Catalogue, type Round, type Item, type Progress } from '@/lib/study'
import {
  StoreContext,
  SettingsPanel,
  WordDetail,
  type Page,
  type LibraryOptions,
} from '@/components/shared'
import { Learn, UnitView } from '@/components/Learn'
import { Library } from '@/components/Library'
import { Practice, ProgressView } from '@/components/Practice'
import { storageKey as key } from '@/lib/transfer'
import { Credit } from '@/components/Credit'
import { useCloud } from '@/components/Cloud'
import { prepareVoice } from '@/lib/voicePack'
import { stopSpeech } from '@/lib/reader'
import { Session } from '@/components/Session'

const links = [
  ['learn', 'Learn', BookOpen],
  ['vocabulary', 'Vocabulary', Layers],
  ['practice', 'Practice', Brain],
  ['progress', 'Progress', ChartColumn],
] as const
export default function Home() {
  const [c, data] = useState<Catalogue>(),
    [p, set] = useState<Progress>(initial)
  const [storage, warn] = useState(false)
  const cloud = useCloud(c, data, p, set, storage)
  const [route, routeTo] = useState('learn'),
    [round, session] = useState<Round>()
  const [modal, show] = useState<Item | 'settings'>(),
    [message, msg] = useState('')
  const [path, id] = route.split('/'),
    page: Page = links.find((l) => l[0] === path)?.[0] || 'learn'
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toast = useCallback((s: string) => {
    clearTimeout(timer.current)
    msg(s)
    timer.current = setTimeout(() => msg(''), 4400)
  }, [])
  useEffect(() => {
    try {
      set({ ...initial, ...JSON.parse(localStorage.getItem(key) || '{}') })
    } catch {
      warn(true)
    }
    const change = () => {
      stopSpeech()
      routeTo(location.hash.slice(1) || 'learn')
      session(undefined)
      show(undefined)
      window.scrollTo(0, 0)
    }
    change()
    const back = () => {
      stopSpeech()
      session(undefined)
      show(undefined)
    }
    window.addEventListener('popstate', back)
    window.addEventListener('hashchange', change)
    window.speechSynthesis?.getVoices()
    void prepareVoice()
    return () => {
      stopSpeech()
      window.removeEventListener('popstate', back)
      window.removeEventListener('hashchange', change)
    }
  }, [])
  useEffect(() => {
    if (c && !storage)
      try {
        localStorage.setItem(key, JSON.stringify(p))
      } catch {
        warn(true)
      }
  }, [c, p, storage])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', p.dark)
  }, [p.dark])
  if (!c) return cloud.welcome
  const go = (path: string) => {
    location.hash = path
    window.scrollTo(0, 0)
  }
  const open = (unit: string) => {
    set((s) => ({ ...s, positionChanged: Date.now(), current: unit }))
    go('learn/' + unit)
  }
  function vocab(o: LibraryOptions = {}) {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(o)) if (v) q.set(k, String(v))
    go('vocabulary' + (q.size ? '/' + q : ''))
  }
  const start = (r: Round) => {
    // Keep the lesson under the activity so a phone's Back gesture returns to it.
    if (!history.state?.studyRound) history.pushState({ studyRound: true }, '', location.href)
    session(r)
    show(undefined)
  }
  const unit = page === 'learn' && c.byKey[id]
  const days = streak(p)
  return (
    <StoreContext
      value={{
        c,
        p,
        set,
        go,
        open,
        vocab,
        start,
        detail: show,
        cloud: cloud.panel,
        settings: () => show('settings'),
        toast,
      }}
    >
      <header inert={!!round}>
        <div className="bar wrap">
          <a href="#learn" className="brand">
            <img
              src={process.env.NEXT_PUBLIC_BASE_PATH + '/mark.svg'}
              alt=""
              width="34"
              height="36"
            />
            Kalimati
          </a>
          <nav>
            {links.map(([slug, label, Icon]) => (
              <a key={slug} href={'#' + slug} aria-current={page === slug ? 'page' : undefined}>
                <Icon size={18} />
                {label}
              </a>
            ))}
          </nav>
          <div className="tools row">
            <button className="streak row" title="View your streak" onClick={() => go('progress')}>
              <Flame size={19} fill="#ffad45" color="#f48a20" />
              {days}
              <span>day streak</span>
            </button>
            <button className="icon" title="Settings" onClick={() => show('settings')}>
              <Settings size={20} />
            </button>
            <button
              title="Profile settings"
              className={cloud.attention ? 'avatar attention' : 'avatar'}
              onClick={() => show('settings')}
            >
              {p.name[0]?.toUpperCase()}
            </button>
          </div>
        </div>
      </header>
      {storage && (
        <div role="alert" className="warning">
          Local storage is unavailable. Changes won’t be saved.
        </div>
      )}
      <main className="wrap" key={route} hidden={!!round}>
        {unit ? (
          <UnitView u={unit} />
        ) : page === 'learn' ? (
          <Learn />
        ) : page === 'vocabulary' ? (
          <Library params={new URLSearchParams(id)} />
        ) : page === 'practice' ? (
          <Practice />
        ) : (
          <ProgressView />
        )}
        <Credit />
      </main>
      {round && (
        <Session
          round={round}
          close={() => {
            session(undefined)
            if (history.state?.studyRound) history.back()
          }}
        />
      )}
      {modal === 'settings' ? (
        <SettingsPanel close={() => show(undefined)} />
      ) : (
        modal && <WordDetail item={modal} close={() => show(undefined)} />
      )}
      {message && (
        <div className="toast row" role="status">
          {message}
          <button aria-label="Dismiss" onClick={() => msg('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </StoreContext>
  )
}
