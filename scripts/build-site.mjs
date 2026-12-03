// Builds the GitHub Pages playground into site/dist: the page, its stylesheet and fonts, and one
// bundle with the renderer, ELK and the examples (examples/*.mmd, in the order below).
//
//   node scripts/build-site.mjs
import { build } from 'esbuild'
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const dist = new URL('site/dist/', root)
const ORDER = ['language', 'roles', 'ingest', 'search', 'web-app', 'release']

const examples = ORDER.map((name) => {
  const source = readFileSync(new URL(`examples/${name}.mmd`, root), 'utf8')
  const title = source.match(/accTitle\s*:\s*(.+)/)?.[1].trim() ?? name
  return { name, title, source }
})

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
await build({
  entryPoints: [new URL('site/app.js', root).pathname],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  outfile: new URL('app.js', dist).pathname,
  legalComments: 'linked',
  plugins: [{
    name: 'examples',
    setup(b) {
      b.onResolve({ filter: /^virtual:examples$/ }, () => ({ path: 'examples', namespace: 'virtual' }))
      b.onLoad({ filter: /.*/, namespace: 'virtual' }, () => ({ contents: `export default ${JSON.stringify(examples)}`, loader: 'js' }))
    },
  }],
})
for (const f of ['index.html', 'style.css', 'favicon.svg']) cpSync(new URL(`site/${f}`, root), new URL(f, dist))
cpSync(new URL('fonts/', root), new URL('fonts/', dist), { recursive: true })
console.log(dist.pathname)
