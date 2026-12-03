// The playground: the same renderer the build uses, run in the page. Pick a palette, edit any
// color, change the elements, edit the source; the preview and the gallery redraw.
import { render, createTheme, palettes, tiles, DiagramError } from '../src/index.js'
import examples from 'virtual:examples'

const $ = (s) => document.querySelector(s)
const KEYS = Object.keys(palettes.lime.light)
const SLIDERS = [
  ['node', 'radius', 'Tile radius', 0, 24, 1],
  ['node', 'padX', 'Tile padding', 8, 28, 1],
  ['node', 'icon', 'Icon size', 14, 26, 1],
  ['node', 'bars', 'Store lines', 0, 5, 1],
  ['edge', 'width', 'Line width', 1, 5, 0.25],
  ['edge', 'bend', 'Bend radius', 0, 24, 1],
  ['edge', 'arrow', 'Arrow size', 3, 10, 0.5],
  ['layout', 'frameRadius', 'Frame radius', 0, 24, 1],
  ['layout', 'layers', 'Spacing', 28, 80, 2],
]
const clone = (o) => JSON.parse(JSON.stringify(o))
const state = {
  paletteName: 'lime',
  palette: clone(palettes.lime),
  mode: 'light',
  geo: { node: { ...tiles.node }, edge: { ...tiles.edge }, layout: { ...tiles.layout } },
  icons: true,
  caption: true,
  example: 0,
  sources: examples.map((e) => e.source),
  view: 'both',
}

function theme() {
  return createTheme({
    palette: state.palette,
    node: state.geo.node,
    edge: { ...state.geo.edge, dash: $('#opt-dash').value },
    layout: state.geo.layout,
    caption: state.caption,
    darkSelector: '.pv-dark',
  })
}
const strip = (src) => (state.icons ? src : src.replace(/^\s*%%\s*icons?\s.*$/gm, ''))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function figure(r, t, suffix = '') {
  const svg = suffix ? r.svg.replaceAll(r.id, r.id + suffix) : r.svg
  const cap = t.caption && r.desc ? `<figcaption>${esc(r.desc).replace(/`([^`]+)`/g, '<code>$1</code>')}</figcaption>` : ''
  return `<figure class="bd-figure">${svg}${cap}</figure>`
}

// The page wears the palette: its light colors, or its dark ones when the system is dark.
const dark = matchMedia('(prefers-color-scheme: dark)')
function paint() {
  const p = state.palette, root = document.documentElement
  const page = dark.matches ? p.dark : p.light
  root.classList.toggle('dark', dark.matches)
  for (const k of KEYS) {
    root.style.setProperty(`--${k}`, page[k])
    root.style.setProperty(`--pl-${k}`, p.light[k])
    root.style.setProperty(`--pd-${k}`, p.dark[k])
  }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', page.bg)
}

let lastGood = ''
function draw() {
  const t = theme()
  paint()
  try {
    const r = render(strip(state.sources[state.example]), t)
    const panels = []
    if (state.view !== 'dark') panels.push(`<div class="panel l"><span class="tag">light</span>${figure(r, t)}</div>`)
    if (state.view !== 'light') panels.push(`<div class="panel d pv-dark"><span class="tag">dark</span>${figure(r, t, 'd')}</div>`)
    $('#preview').innerHTML = lastGood = panels.join('')
    $('#preview').className = `preview ${state.view === 'both' ? 'both' : ''}`
    $('#error').hidden = true
  } catch (err) {
    if (!(err instanceof DiagramError)) console.error(err)
    $('#error').textContent = err.message
    $('#error').hidden = false
    if (!lastGood) $('#preview').innerHTML = ''
  }
  drawGallery(t)
}

function drawGallery(t) {
  $('#grid').classList.toggle('pv-dark', dark.matches)
  $('#grid').innerHTML = examples.map((e, i) => {
    let body
    try { body = figure(render(strip(state.sources[i]), t), t, 'g') } catch (err) { body = `<p class="error">${esc(err.message)}</p>` }
    return `<article class="cell"><h3>${esc(e.title)}</h3>${body}</article>`
  }).join('')
}

function chips() {
  $('#palettes').innerHTML = Object.values(palettes).map((p) => `
    <button class="chip" role="radio" aria-checked="${p.name === state.paletteName}" data-p="${p.name}">
      <span class="sw">${['accent', 'tile', 'text', 'result'].map((k) => `<i style="background:${p.light[k]}"></i>`).join('')}</span>${p.label}
    </button>`).join('')
}
function colors() {
  $('#colors').innerHTML = KEYS.map((k) => `<label><input type="color" data-k="${k}" value="${state.palette[state.mode][k]}">${k}</label>`).join('')
}
function sliders() {
  $('#sliders').innerHTML = SLIDERS.map(([g, k, label, min, max, step]) =>
    `<label>${label}<output id="o-${g}-${k}">${state.geo[g][k]}</output><input type="range" data-g="${g}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${state.geo[g][k]}"></label>`).join('')
}
function tabs() {
  $('#examples').innerHTML = examples.map((e, i) => `<button role="tab" aria-selected="${i === state.example}" data-i="${i}">${esc(e.title)}</button>`).join('')
  $('#source').value = state.sources[state.example]
}

let timer
const soon = () => { clearTimeout(timer); timer = setTimeout(draw, 120) }

$('#palettes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]'); if (!b) return
  state.paletteName = b.dataset.p
  state.palette = clone(palettes[b.dataset.p])
  chips(); colors(); draw()
})
$('#colors').addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return
  state.palette[state.mode][k] = e.target.value
  state.paletteName = ''
  chips(); soon()
})
document.querySelector('.modes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]'); if (!b) return
  state.mode = b.dataset.mode
  for (const x of document.querySelectorAll('.modes button')) x.setAttribute('aria-selected', x === b)
  colors()
})
$('#sliders').addEventListener('input', (e) => {
  const { g, k } = e.target.dataset; if (!g) return
  state.geo[g][k] = +e.target.value
  $(`#o-${g}-${k}`).textContent = e.target.value
  soon()
})
$('#opt-icons').addEventListener('change', (e) => { state.icons = e.target.checked; draw() })
$('#opt-caption').addEventListener('change', (e) => { state.caption = e.target.checked; draw() })
$('#opt-dash').addEventListener('change', draw)
$('#examples').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return
  state.example = +b.dataset.i
  lastGood = ''
  tabs(); draw()
})
document.querySelector('.view').addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]'); if (!b) return
  state.view = b.dataset.view
  for (const x of document.querySelectorAll('.view button')) x.setAttribute('aria-pressed', x === b)
  draw()
})
$('#source').addEventListener('input', (e) => { state.sources[state.example] = e.target.value; soon() })
$('#reset').addEventListener('click', () => {
  state.paletteName = 'lime'; state.palette = clone(palettes.lime)
  state.geo = { node: { ...tiles.node }, edge: { ...tiles.edge }, layout: { ...tiles.layout } }
  state.icons = state.caption = true
  $('#opt-icons').checked = $('#opt-caption').checked = true
  $('#opt-dash').value = tiles.edge.dash
  state.sources = examples.map((e) => e.source)
  chips(); colors(); sliders(); tabs(); draw()
})

async function copy(button, text) {
  const was = button.textContent
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied' } catch { button.textContent = 'Copy failed' }
  setTimeout(() => { button.textContent = was }, 1400)
}
$('#copy-svg').addEventListener('click', (e) => {
  try { copy(e.currentTarget, render(strip(state.sources[state.example]), theme()).svg) } catch (err) { $('#error').textContent = err.message; $('#error').hidden = false }
})
$('#copy-theme').addEventListener('click', (e) => {
  const changed = (g) => Object.fromEntries(Object.entries(state.geo[g]).filter(([k, v]) => tiles[g][k] !== v))
  const opts = {}
  opts.palette = state.paletteName || { name: 'custom', light: state.palette.light, dark: state.palette.dark }
  for (const g of ['node', 'edge', 'layout']) if (Object.keys(changed(g)).length) opts[g] = changed(g)
  if ($('#opt-dash').value !== tiles.edge.dash) opts.edge = { ...opts.edge, dash: $('#opt-dash').value }
  if (!state.caption) opts.caption = false
  const code = `import { createTheme } from 'brand-diagrams'\n\nexport const theme = createTheme(${JSON.stringify(opts, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")})\n`
  copy(e.currentTarget, code)
})
dark.addEventListener('change', draw)

chips(); colors(); sliders(); tabs(); draw()
