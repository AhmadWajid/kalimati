import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const path =
  process.env.ARABIC_COURSE ||
  '/Applications/Runner.app/WrappedBundle/Frameworks/App.framework/flutter_assets/assets/content/course.json'
const dest = 'public/course.json'
const file = existsSync(path) ? path : existsSync(dest) ? dest : 'public/lessons.json'
if (!existsSync(file))
  throw Error('Set ARABIC_COURSE to your local course.json or place it in public/course.json.')
const source = readFileSync(file, 'utf8')
const course = JSON.parse(source)
if (course.schemaVersion !== 2 || !course.stages?.length)
  throw Error('Expected an ArabicHub version 2 course file.')
if (file !== dest && (!existsSync(dest) || source !== readFileSync(dest, 'utf8')))
  writeFileSync(dest, source)
console.log('Local course ready · ' + course.stages.length + ' stages')
