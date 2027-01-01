import { Credit } from './Credit'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Cloud, CloudCheck, Download, Upload, RefreshCw } from 'lucide-react'
import { activities, catalogue, type Catalogue, type Progress } from '@/lib/study'
import { backup, mergeProgress, storageKey } from '@/lib/transfer'
import { authorize, prepare, clientId, courseName, prefix, type DriveFile } from '@/lib/drive'

const ownerKey = storageKey + '.account'
const deviceKey = storageKey + '.device'
const cacheKey = storageKey + '.course'
const base = process.env.NEXT_PUBLIC_BASE_PATH || ''
const deviceFormat = 'arabichub-device-v1'
type Account = Awaited<ReturnType<typeof authorize>>
type Connection = Account & { name: string; file?: DriveFile; last: string }
function parseCourse(text: string) {
  const raw = JSON.parse(text)
  if (raw.schemaVersion !== 2) throw Error('Incompatible course')
  const c = catalogue(raw)
  if (!c.byKey.b1l01 || !c.words.length || !c.units.every((u) => u.notes && u.drills))
    throw Error('Incomplete course')
  return c
}
function combine(c: Catalogue, p: Progress, files: string[]) {
  const ids = new Set(c.units.flatMap((u) => activities(u).map((a) => a.lesson!)))
  return files.reduce((s, file) => mergeProgress(c, s, file, ids, true), p)
}
function explain(e: unknown) {
  return e instanceof Error && /^(Google |Reconnect |Choose |This |Open |Allow |Your )/.test(e.message)
    ? e.message
    : 'Sync paused. Check your connection and try again.'
}
export function useCloud(
  c: Catalogue | undefined,
  data: (c: Catalogue) => void,
  p: Progress,
  set: Dispatch<SetStateAction<Progress>>,
  storage: boolean,
) {
  const course = useRef('')
  const deviceInput = useRef<HTMLInputElement>(null)
  const [loaded, finish] = useState(false)
  const [ready, enable] = useState(false)
  const [account, identify] = useState<Account>()
  const [session, connect] = useState<Connection>()
  const [busy, wait] = useState('')
  const [issue, fail] = useState('')
  const [linked, remember] = useState(false)
  const [include, choose] = useState(false)
  const [sending, send] = useState(false)
  const latest = useRef(p)
  latest.current = p
  useEffect(() => {
    let live = true
    async function open() {
      try {
        const text = base ? localStorage.getItem(cacheKey) : await (await fetch('/course.json')).text()
        if (live && text) {
          const catalog = parseCourse(text)
          course.current = text
          data(catalog)
        }
      } catch {
        if (live) fail('Open a compatible course file to continue.')
      } finally {
        if (live) finish(true)
      }
    }
    try {
      remember(!!localStorage.getItem(ownerKey))
    } catch {}
    void open()
    if (clientId)
      prepare().then(
        () => live && enable(true),
        () => live && fail('Allow Google sign-in in your browser and reload to connect.'),
      )
    return () => {
      live = false
    }
  }, [data])
  function saveLocal(text: string, catalog: Catalogue, next: Progress) {
    if (latest.current !== p || (c && localStorage.getItem(storageKey) !== JSON.stringify(p)))
      throw Error('Your progress changed. Retry the sync.')
    if (base && !course.current) localStorage.setItem(cacheKey, text)
    if (c) localStorage.setItem(storageKey + '.beforeSync', JSON.stringify(p))
    localStorage.setItem(storageKey, JSON.stringify(next))
    course.current = text
    if (!c) data(catalog)
    set(next)
  }
  async function signIn() {
    wait('Waiting for Google…')
    fail('')
    try {
      const user = await authorize()
      const owner = localStorage.getItem(ownerKey)
      if (owner && owner !== user.sub)
        throw Error(
          'This browser already belongs to another learner. Use the original Google account or a separate browser profile.',
        )
      identify(user)
    } catch (e) {
      fail(explain(e))
    } finally {
      wait('')
    }
  }
  async function sync(user: Account) {
    wait('Checking Drive…')
    fail('')
    try {
      const { drive, sub } = user
      const owner = localStorage.getItem(ownerKey)
      if (owner && owner !== sub) throw Error('This browser already belongs to another learner.')
      const files = await drive.files()
      const library = files.find((f) => f.name === courseName)
      if (!library && !course.current)
        throw Error(
          'Open the site on your original device first and include the course when connecting. Or import your device file here.',
        )
      const text = course.current || (await drive.read(library!))
      const catalog = c || parseCourse(text)
      const snapshots = files.filter((f) => f.name.startsWith(prefix))
      const records = await Promise.all(snapshots.map((f) => drive.read(f)))
      const next = combine(catalog, p, records)
      const name = localStorage.getItem(deviceKey) || prefix + crypto.randomUUID() + '.json'
      const file = snapshots.find((f) => f.name === name)
      saveLocal(text, catalog, next)
      localStorage.setItem(deviceKey, name)
      localStorage.setItem(ownerKey, sub)
      remember(true)
      if (!library && include) await drive.save(courseName, text)
      identify(undefined)
      connect({ ...user, name, file, last: file ? records[snapshots.indexOf(file)] : '' })
    } catch (e) {
      fail(explain(e))
    } finally {
      wait('')
    }
  }
  useEffect(() => {
    if (!session) return
    const timer = setTimeout(
      () => {
        connect(undefined)
        fail('Reconnect Google to continue syncing. Your changes stay on this device.')
      },
      Math.max(0, session.drive.expires - Date.now() - 30000),
    )
    return () => clearTimeout(timer)
  }, [session])
  useEffect(() => {
    if (!session || busy || sending || issue || storage || session.last === backup(p)) return
    const timer = setTimeout(async () => {
      send(true)
      try {
        if (localStorage.getItem(ownerKey) !== session.sub)
          throw Error('Reconnect Google before syncing.')
        const text = backup(p)
        const file = await session.drive.save(session.name, text, session.file)
        connect((current) => (current === session ? { ...session, file, last: text } : current))
      } catch (e) {
        fail(explain(e))
      } finally {
        send(false)
      }
    }, 600)
    return () => clearTimeout(timer)
  }, [session, p, busy, sending, issue, storage])
  async function openFile(file?: File) {
    if (!file) return
    fail('')
    try {
      if (file.size > 9000000) throw Error()
      const raw = await file.text()
      const obj = JSON.parse(raw)
      const bundle = obj.format === deviceFormat
      const text = bundle ? JSON.stringify(obj.course) : raw
      const catalog = parseCourse(text)
      const next = bundle ? combine(catalog, p, [JSON.stringify(obj.transfer)]) : p
      saveLocal(text, catalog, next)
      identify(undefined)
    } catch {
      fail('Open a compatible Kalimati device or course file. Check that browser storage is available.')
    }
  }
  function download() {
    const file = JSON.stringify({
      format: deviceFormat,
      course: JSON.parse(course.current),
      transfer: JSON.parse(backup(p)),
    })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([file], { type: 'application/json' }))
    link.download = 'kalimati-device.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  }
  const pending = session && (sending || session.last !== backup(p))
  const status = !clientId
    ? 'Private device transfer'
    : busy ||
      (storage
        ? 'Storage unavailable'
        : issue
          ? 'Sync paused'
          : session
            ? pending
              ? 'Saving…'
              : 'Saved to Drive'
            : account
              ? 'Confirm account'
              : linked
                ? 'Reconnect Google'
                : 'Google Drive')
  const panel = (
    <section className="drive-panel" aria-label="Private backups">
      <div className="row spread">
        <strong className="row" role="status">
          {session && !pending ? <CloudCheck size={20} /> : <Cloud size={20} />}
          {status}
        </strong>
        {session && (
          <button
            disabled={!!busy || sending}
            onClick={() => {
              connect(undefined)
              fail('')
            }}
          >
            Disconnect
          </button>
        )}
      </div>
      {session ? (
        <>
          <p>
            {session.email} · Changes save automatically while connected. Sync to pick up changes from
            another device.
          </p>
          <button
            className="secondary"
            disabled={!!busy || sending || storage}
            onClick={() => sync(session)}
          >
            <RefreshCw size={16} />
            Sync now
          </button>
        </>
      ) : account ? (
        <>
          <p>
            Use <strong>{account.email}</strong> for this learner? Progress and preferences will merge
            with a private backup in Drive. A local copy stays in this browser.
          </p>
          {c && (
            <label className="row">
              <input type="checkbox" checked={include} onChange={(e) => choose(e.target.checked)} />
              Also save the lessons in my Drive so I can open them on another device.
            </label>
          )}
          <div className="row">
            <button className="primary" disabled={!!busy || storage} onClick={() => sync(account)}>
              Connect & sync
            </button>
            <button
              disabled={!!busy}
              onClick={() => {
                identify(undefined)
                fail('')
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : clientId ? (
        <>
          <p>
            {c
              ? 'Keep your reviews, lessons and vocabulary limit in sync across devices.'
              : 'Restore your private course and progress from Google Drive.'}
          </p>
          <button className="primary" disabled={!ready || !!busy || storage} onClick={signIn}>
            Continue with Google
          </button>
        </>
      ) : (
        <p>
          {c
            ? 'Progress saves in this browser. To move your lessons and progress to another device, download a private device file.'
            : 'On your original device, open Progress and choose Download private device file. Open that file here to continue.'}
        </p>
      )}
      {issue && <p role="alert">{issue}</p>}
      {c && (
        <button className="device-link row" onClick={download}>
          <Download size={16} />
          Download private device file
        </button>
      )}
    </section>
  )
  const welcome = !loaded ? (
    <main className="empty">Opening Kalimati…</main>
  ) : (
    <main className="welcome">
      <article className="card">
        <div className="brand">
          <img src={base + '/mark.svg'} alt="" width="34" height="36" />
          Kalimati
        </div>
        <div className="hero">
          <h1>Start studying</h1>
          <p>
            Bring your lessons
            <br />
            to this device.
          </p>
        </div>
        {panel}
        <button
          type="button"
          className="secondary open-device"
          disabled={!!busy}
          onClick={() => deviceInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (!busy) void openFile(e.dataTransfer.files[0])
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length && !busy) {
              e.preventDefault()
              void openFile(e.clipboardData.files[0])
            }
          }}
        >
          <Upload size={17} />
          Open a device or course file
        </button>
        <input
          ref={deviceInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void openFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <p>You can also drop a file onto the button. Files open locally in this browser.</p>
        <Credit />
      </article>
    </main>
  )
  return { panel, welcome, attention: !!issue || (!session && linked) }
}
