const root = (process.env.NEXT_PUBLIC_BASE_PATH || '') + '/reader/'
const cacheName = 'kalimati-fusha-v1'
const files = [
  'model/mixer128_dur_fp16.onnx',
  'model/tashkeel/input_id_map.json',
  'model/tashkeel/target_id_map.json',
  'model/tashkeel/hint_id_map.json',
  'model/tashkeel/model.onnx',
  'ort-wasm-simd-threaded.wasm',
  'model/vocos22_fp16.onnx',
]

type Status = 'waiting' | 'downloading' | 'ready' | 'paused' | 'failed' | 'unsupported'
const initial = { status: 'waiting' as Status, active: false, system: false, percent: 0 }
let state = initial
let controller: AbortController | undefined
let started = false
const listeners = new Set<() => void>()
export function watchVoice(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const voiceState = () => state
export const enabled = () => state.active
function update(changes: Partial<typeof state>) {
  state = { ...state, ...changes }
  listeners.forEach(fn => fn())
}

type Network = { type?: string; effectiveType?: string; saveData?: boolean }
export function limited(network?: Network) {
  return !!network && (network.saveData || network.type === 'cellular' ||
    ['slow-2g', '2g', '3g'].includes(network.effectiveType || ''))
}

export async function prepareVoice() {
  if (started) return
  started = true
  try {
    if (!window.caches || !window.Worker || !window.AudioContext) {
      update({ status: 'unsupported' })
      return
    }
    const saved = localStorage.getItem(cacheName)
    const ready = await installed()
    if (state !== initial) return
    if (ready) update({ status: 'ready', active: saved !== 'off', system: saved === 'off', percent: 100 })
    else if (saved === 'paused' || saved === 'off') update({ status: 'paused', system: saved === 'off' })
    else {
      const network = (navigator as Navigator & { connection?: Network & EventTarget }).connection
      const check = () => {
        if (state.status !== 'waiting' || limited(network)) return
        network?.removeEventListener('change', check)
        void startDownload()
      }
      network?.addEventListener('change', check)
      check()
    }
  } catch {
    update({ status: 'unsupported' })
  }
}

export async function startDownload() {
  if (controller) return
  const current = controller = new AbortController()
  update({ status: 'downloading', percent: 0 })
  try {
    await download(current.signal, percent => {
      if (!current.signal.aborted && percent !== state.percent) update({ percent })
    })
    if (!current.signal.aborted) {
      update({ status: 'ready', percent: 100 })
      selectVoice(true)
    }
  } catch {
    if (!current.signal.aborted) update({ status: 'failed', active: false })
  } finally {
    if (controller === current) controller = undefined
  }
}

export function pauseDownload() {
  controller?.abort()
  controller = undefined
  update({ status: 'paused' })
  try { localStorage.setItem(cacheName, state.system ? 'off' : 'paused') } catch { /* Session only */ }
}

async function installed() {
  if (!window.caches) return false
  const cache = await caches.open(cacheName)
  const keys = new Set((await cache.keys()).map(r => r.url))
  return files.every(file => keys.has(location.origin + root + file))
}

async function download(signal: AbortSignal, progress: (percent: number) => void) {
  const cache = await caches.open(cacheName)
  let bytes = 0
  for (const file of files) {
    signal.throwIfAborted()
    const url = root + file
    const hit = await cache.match(url)
    if (hit) {
      bytes += Number(hit.headers.get('Content-Length')) || 0
      continue
    }
    const response = await fetch(url, { signal })
    if (!response.ok || !response.body) throw Error('Voice download failed')
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength
        progress(Math.min(99, Math.floor(bytes / 584_000)))
        controller.enqueue(chunk)
      },
    }))
    await cache.put(url, new Response(body, { headers: response.headers }))
  }
  signal.throwIfAborted()
}

type Clip = { audio: Float32Array; sampleRate: number }
let worker: Worker | undefined
let rejectPending: ((error: Error) => void) | undefined
export function selectVoice(active: boolean) {
  update({ active, system: !active })
  try { localStorage.setItem(cacheName, active ? 'on' : 'off') } catch { /* Session only */ }
  if (!active) {
    rejectPending?.(new Error('Voice disabled'))
    worker?.terminate()
    worker = undefined
  }
}

// The reader serializes requests, including initialization.
function call<T>(instance: Worker, data: object) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('Voice timed out')), 20000)
    function finish() {
      clearTimeout(timer)
      rejectPending = undefined
    }
    function fail(error: Error) {
      finish()
      instance.terminate()
      worker = undefined
      if (state.active) update({ status: 'failed', active: false })
      reject(error)
    }
    rejectPending = fail
    instance.onerror = () => fail(new Error('Voice failed'))
    instance.onmessage = ({ data }) => {
      if (data.error) return fail(new Error(data.error))
      finish()
      resolve(data)
    }
    instance.postMessage(data)
  })
}

export async function synthesize(text: string, slow: boolean) {
  if (!worker) {
    worker = new Worker(root + 'fusha-worker.js', { type: 'module' })
    await call(worker, { cacheName })
  }
  return call<Clip>(worker, {
    text,
    options: {
      speed: slow ? 0.72 : 0.94,
      tashkeel: !/[ً-ْٰ]/u.test(text),
      sentenceGap: slow ? 0.42 : 0.26,
    },
  })
}
