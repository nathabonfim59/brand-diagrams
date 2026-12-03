import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { render, figure, createTheme, palettes, colorKeys, tiles, DiagramError, brandDiagrams, themeCss, themeClass } from '../src/index.js'

const examples = new URL('../examples/', import.meta.url)
const read = (f) => readFileSync(new URL(f, examples), 'utf8')
const small = `flowchart LR
  accTitle: Two steps
  accDescr: A goes to B.
  %% icon a=check
  a["first<br>sub"]:::ext --> b[(second)]`

test('every example renders in every palette, the same bytes twice', () => {
  for (const f of readdirSync(examples).filter((f) => f.endsWith('.mmd'))) {
    for (const p of Object.keys(palettes)) {
      const t = createTheme({ palette: p })
      const a = render(read(f), t), b = render(read(f), createTheme({ palette: p }))
      assert.equal(a.svg, b.svg, `${f} in ${p} is not deterministic`)
      assert.match(a.svg, /^<svg [^>]*role="img"/)
      assert.ok(a.width <= t.layout.maxWidth + 32, `${f} is ${a.width} wide`)
    }
  }
})

test('title and description become <title>, <desc> and the caption', () => {
  const r = render(small, tiles)
  assert.match(r.svg, /<title id="bd-[0-9a-f]{8}-t">Two steps<\/title><desc id="bd-[0-9a-f]{8}-d">A goes to B\.<\/desc>/)
  assert.match(figure(small, tiles), /<figcaption id="bd-[0-9a-f]{8}-c">A goes to B\.<\/figcaption>/)
  assert.doesNotMatch(figure(small, createTheme({ caption: false })), /figcaption/)
})

test('missing accessibility lines fail, unless not required', () => {
  const bare = 'flowchart LR\n  a --> b'
  assert.throws(() => render(bare, tiles), (e) => e instanceof DiagramError && /accTitle/.test(e.message))
  assert.throws(() => render('flowchart LR\n accTitle: x\n a --> b', tiles), /accDescr/)
  assert.doesNotThrow(() => render(bare, tiles, { requireDescription: false }))
})

test('roles, icons and stores are drawn from the theme', () => {
  const r = render(small, tiles)
  assert.match(r.svg, /<g class="ext">/)
  assert.match(r.svg, /<g class="store">.*<line class="b"/)
  assert.match(r.svg, /<g class="i" transform=/)
  assert.throws(() => render(small.replace('a=check', 'a=nope'), tiles), /no icon nope/)
  assert.throws(() => render(small.replace(':::ext', ':::odd'), tiles), /unknown role odd/)
  assert.throws(() => render(small.replace('a=check', 'z=check'), tiles), /names z, which is not a node/)
})

test('text is escaped', () => {
  const r = render(small.replace('first', 'a <b> & "c"'), tiles)
  assert.match(r.svg, /a &lt;b&gt; &amp; &quot;c&quot;/)
})

test('a long chain snakes into rows that fit the column', () => {
  const r = render(read('release.mmd'), tiles)
  assert.ok(r.width <= tiles.layout.maxWidth, `release is ${r.width} wide`)
  assert.ok(r.height > 150, 'release should take more than one row')
})

test('palettes define every color for both modes; createTheme rejects gaps', () => {
  for (const p of Object.values(palettes)) for (const m of ['light', 'dark']) assert.deepEqual(Object.keys(p[m]).sort(), [...colorKeys].sort())
  assert.throws(() => createTheme({ palette: 'nope' }), /no palette nope/)
  assert.throws(() => createTheme({ palette: { name: 'x', light: {}, dark: {} } }), /lacks/)
  assert.equal(createTheme({ node: { radius: 2 } }).node.padX, tiles.node.padX)
})

test('the markdown-it plugin renders mermaid fences and leaves others', () => {
  const md = new MarkdownIt().use(brandDiagrams, { theme: tiles })
  const html = md.render('```mermaid\n' + small + '\n```\n\n```js\nx\n```\n')
  assert.match(html, /<figure class="bd-figure"/)
  assert.match(html, /<pre><code class="language-js">x/)
  assert.throws(() => md.render('```mermaid\nflowchart LR\n a --> b\n```\n', { relativePath: 'p.md' }), /diagram at p\.md:1: missing accTitle/)
})

test('external styles: no <style> in the SVG, one stylesheet per theme scoped by its class', () => {
  const inline = render(small, tiles), ext = render(small, tiles, { styles: 'external' })
  assert.match(inline.svg, /<style>/)
  assert.doesNotMatch(ext.svg, /<style>/)
  const cls = themeClass(tiles)
  assert.match(ext.svg, new RegExp(`class="bd ${cls} bd-[0-9a-f]{8}"`))
  assert.ok(themeCss(tiles).startsWith(`.${cls}{--bg:`))
  assert.match(themeCss(tiles), new RegExp(`\\.dark \\.${cls}\\{--bg:`))
  assert.notEqual(themeClass(createTheme({ palette: 'tide' })), cls)
  const md = new MarkdownIt().use(brandDiagrams, { theme: tiles, styles: 'external' })
  assert.doesNotMatch(md.render('```mermaid\n' + small + '\n```\n'), /<style>/)
})
