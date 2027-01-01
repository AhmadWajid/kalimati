import test from 'node:test'
import assert from 'node:assert/strict'
import { NipponjoEngine } from 'nutuq/voices/nipponjo/web/nipponjo-engine.js'
import { limited } from '../src/lib/voicePack.ts'
import { pronunciation } from '../scripts/pronunciation.mjs'

const engine = new NipponjoEngine()
function sounds(text) {
  const { tokens, unknownTokens } = engine.prepare(pronunciation(text))
  assert.deepEqual(unknownTokens, [])
  return tokens.filter(t => t !== '_+_' && t !== '_eos_').join(' ')
}

test('Fusha preserves short vowels, case endings, shadda and punctuation', () => {
  assert.deepEqual(['بَ', 'بِ', 'بُ'].map(sounds), ['b a', 'b i', 'b u'])
  assert.deepEqual(['كَتَبَ', 'كُتِبَ', 'كُتُبٌ'].map(sounds), ['k a t a b a', 'k u t i b a', 'k u t u b u n'])
  assert.equal(sounds('عَلَّمَ'), 'E a l _dbl_ a m a')
  assert.equal(sounds('عَلَّمَ'), sounds('عَلَّمَ'))
  assert.equal(sounds('مَرْحَبًا، كَيْفَ حَالُكَ؟'), 'm a r H a b a n , k a y f a H aa l u k a ?')
  assert.equal(sounds('كِتَاباً'), sounds('كِتَابًا'))
})

test('formal consonants, article assimilation and long vowels', () => {
  assert.equal(sounds('الْقَمَرُ'), '< a l q a m a r u')
  assert.equal(sounds('الشَّمْسُ'), '< a $ _dbl_ a m s u')
  assert.equal(sounds('اللَّهُ'), '< a l _dbl_ aa h u')
  assert.equal(sounds('جَمِيلٌ'), 'j a m ii l u n')
  assert.equal(sounds('ثَوْبٌ'), '^ a w b u n')
  assert.equal(sounds('ذَهَبَ'), '* a h a b a')
})

test('skip automatic voice download on reported mobile, slow and metered connections', () => {
  for (const type of ['slow-2g', '2g', '3g']) assert.ok(limited({ effectiveType: type }))
  assert.ok(limited({ type: 'cellular', effectiveType: '4g' }))
  assert.ok(limited({ saveData: true }))
  assert.equal(limited({ type: 'wifi', effectiveType: '4g' }), false)
  assert.equal(limited(), false)
})
