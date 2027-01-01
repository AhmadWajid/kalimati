import { enabled, synthesize, voiceState, watchVoice } from './voicePack'
type Notify = (message: string) => void
const listeners = new Set<() => void>()
let pending = ''
export const pendingText = () => pending
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function setPending(text: string) {
  pending = text
  listeners.forEach(listener => listener())
}

let context: AudioContext | undefined
let source: AudioBufferSourceNode | undefined
let request = 0
let cancelWait: (() => void) | undefined
let queue = Promise.resolve()
const clips = new Map<string, AudioBuffer>()

export function stopSpeech() {
  request++
  cancelWait?.()
  cancelWait = undefined
  source?.stop()
  source = undefined
  if (pending) setPending('')
  if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending)
    window.speechSynthesis.cancel()
}

export function deviceVoice() {
  const synth = window.speechSynthesis
  const arabic = synth?.getVoices().filter(v => v.localService && /^ar(-|$)/i.test(v.lang))
  return arabic?.find(v => /majed|maged|tarik|hamdan|naayf/i.test(v.name))
    ?? arabic?.find(v => v.lang === 'ar-SA') ?? arabic?.[0]
}
function fallback(text: string, slow: boolean, toast: Notify) {
  const local = deviceVoice()
  if (!local) return toast('No built-in Arabic voice. Check the Fusha download in Settings.')
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = local
  utterance.lang = local.lang
  utterance.rate = slow ? 0.62 : 0.88
  utterance.onerror = e => {
    if (!['interrupted', 'canceled'].includes(e.error)) toast('Tap Listen to retry Arabic audio.')
  }
  window.speechSynthesis.speak(utterance)
}

export function speak(text: string, slow: boolean, toast: Notify) {
  stopSpeech()
  const id = request
  const input = text.trim()
  if (!input) return
  if (!enabled()) {
    const { system, status } = voiceState()
    if (system) return fallback(input, slow, toast)
    if (status !== 'downloading') return toast('Open Settings to download the Fusha voice.')
    // Honor the latest tap once the formal voice is installed.
    setPending(text)
    context ??= new AudioContext()
    void context.resume().catch(() => {})
    toast('Downloading the Fusha voice. Audio will start when ready.')
    cancelWait = watchVoice(() => {
      const { active, status } = voiceState()
      if (active) speak(text, slow, toast)
      else if (status !== 'downloading' && status !== 'ready') stopSpeech()
    })
    return
  }
  setPending(text)
  const key = JSON.stringify([input, slow])
  async function play() {
    // Resume inside the click, before any network requests (required on mobile).
    const ctx = context ??= new AudioContext()
    if (ctx.state !== 'running') await ctx.resume()
    if (id !== request) return
    let clip = clips.get(key)
    if (!clip) {
      const task = queue.then(() => id === request ? synthesize(input, slow) : undefined)
      queue = task.then(() => {}, () => {})
      const result = await task
      if (!result || id !== request) return
      const { audio, sampleRate } = result
      if (!audio.some(n => Math.abs(n) > 0.001)) throw Error('Silent audio')
      clip = ctx.createBuffer(1, audio.length, sampleRate)
      clip.getChannelData(0).set(audio)
      if (clips.size >= 24) clips.delete(clips.keys().next().value!)
      clips.set(key, clip)
    }
    source = ctx.createBufferSource()
    source.buffer = clip
    source.connect(ctx.destination)
    source.start()
  }

  void play().catch(() => {
    if (id === request) toast('Fusha audio unavailable. Check the voice in Settings.')
  }).finally(() => {
    if (id === request) setPending('')
  })
}
