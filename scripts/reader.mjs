import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Keep the native module worker and its relative imports intact on static hosts.
const dir = 'public/reader'
for (const path of ['voices/nipponjo', 'voices/kareem/web/kareem-g2p.js', 'LICENSES/CC-BY-NC-4.0.txt', 'LICENSE', 'LICENSES/GPL-3.0.txt', 'NOTICE.md'])
  cpSync('node_modules/nutuq/' + path, dir + '/' + path, { recursive: true })
for (const path of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  cpSync('node_modules/onnxruntime-web/dist/' + path, dir + '/' + path)

cpSync('scripts/pronunciation.mjs', dir + '/pronunciation.mjs')
cpSync('scripts/fusha-worker.js', dir + '/fusha-worker.js')
cpSync('scripts/reader-notices.txt', dir + '/reader-notices.txt')
const diacritizer = 'https://huggingface.co/nutuq-tts/piper-ar_JO-kareem-medium-ONNX'
const diacRevision = '2a5a4c3510b5edd25398d22250571b3af393be27'
const hashes = {
  'nipponjo_config.json': '69089bedd079228a4689d376411df2e3b32be785080d4a276ad7ace0899bce91',
  'mixer128_dur_fp16.onnx': 'aecc6bc92394cab537cccd86db2688f5eddff72f8c78dc0f363a2572339e795d',
  'vocos22_fp16.onnx': '931b8949ad700fdc3e710b4b1d11345626c424db36008eea7291a6a4cb5decf8',
  'tashkeel/hint_id_map.json': '80931db53b1f1031609a66f23b64a1c37d79ae4a8a4c785023728636a7fa93e5',
  'tashkeel/input_id_map.json': '727a49aa3c7e939dc06f32b27c2e06c4c4bbef596dce4bf51276261ca736c3c3',
  'tashkeel/model.onnx': '52c40d42ca094ff9ff07a091d0a1eafd7baa5cf2388e60a9cc89bacd8e5e955f',
  'tashkeel/target_id_map.json': '6da34024bfd4c0ff54f7598bb74d5a00405144d746afe72c141fceeaba21ed30',
}
mkdirSync(dir + '/model/tashkeel', { recursive: true })
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
await Promise.all(Object.entries(hashes).map(async ([name, hash]) => {
  const file = dir + '/model/' + name
  if (existsSync(file) && digest(readFileSync(file)) === hash) return
  const source = name.startsWith('tashkeel/')
    ? diacritizer + '/resolve/' + diacRevision
    : 'https://huggingface.co/nutuq-tts/tts-arabic-nipponjo-ONNX/resolve/84b5327a4d0b91f88f724d708a7c42c5cb6464c7'
  const res = await fetch(source + '/onnx/' + name)
  if (!res.ok) throw Error(name + ' download failed (' + res.status + ')')
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (digest(bytes) !== hash) throw Error('Unexpected model file ' + name)
  writeFileSync(file, bytes)
}))
