// Copied next to the native modules by reader.mjs. Large assets are cache-only
// so clearing browser storage can never trigger an unexpected mobile download.
import { pronunciation } from './pronunciation.mjs'
import * as ort from './ort.wasm.min.mjs'
import { NipponjoEngine, joinSentences } from './voices/nipponjo/web/nipponjo-engine.js'
import { Tashkeel } from './voices/kareem/web/kareem-g2p.js'

const base = new URL('.', import.meta.url).href
const engine = new NipponjoEngine(ort)
let tashkeel

async function load(cacheName) {
  const cache = await caches.open(cacheName)
  const read = async url => {
    const res = await cache.match(url)
    if (!res) throw Error('Voice download missing')
    return res.arrayBuffer()
  }
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = await read(base + 'ort-wasm-simd-threaded.wasm')
  tashkeel = await Tashkeel.create(ort, base + 'model/tashkeel/', read)
  await engine.load({ baseUrl: base + 'model/', precision: 'fp16', fetchModel: read })
}

async function readArabic(text, options) {
  if (options.tashkeel) text = await tashkeel.diacritize(text, { lettersOnly: true })
  const parts = []
  for (const sentence of engine.split(pronunciation(text))) {
    // Speaker 1 is the synthetic male MSA speaker in the four-speaker model.
    parts.push(await engine.synthesize(sentence, { speed: options.speed, speaker: 1 }))
  }
  if (!parts.length) throw Error('No Arabic speech')
  return joinSentences(parts, engine.cfg.sample_rate, options.sentenceGap)
}

self.onmessage = async ({ data }) => {
  try {
    if (data.cacheName) {
      await load(data.cacheName)
      self.postMessage({ ready: true })
    } else {
      const { audio } = await readArabic(data.text, data.options)
      self.postMessage({ audio, sampleRate: engine.cfg.sample_rate }, [audio.buffer])
    }
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
