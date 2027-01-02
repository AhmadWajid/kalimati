import { cpSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

// Only ship built routes and explicitly listed public assets. A local checkout may also contain a private course.
const output = 'pages-dist'
rmSync(output, { recursive: true, force: true })
execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
  env: { ...process.env, PAGES_PATH: process.env.PAGES_PATH || '/kalimati' },
  stdio: 'inherit',
})
mkdirSync(output)
for (const name of readdirSync('out')) {
  if (
    /^(lessons\.json|reader|_next|404|_not-found|404\.html|index\.html|index\.txt|__next[\w.-]*\.txt|mark\.svg|medina\.webp|icon\.svg|privacy\.html)$/.test(
      name,
    )
  )
    cpSync('out/' + name, output + '/' + name, { recursive: true })
}
rmSync('out/course.json', { force: true })
