import './style.css'
import { difference, MAYBE, nameOf, type Color } from './color'
import { colorOf, colorsOn, findRoute, regionAt, toHolds, type ColorGroup, type Hold } from './route'
import type { Wall } from './segment'
import { tape } from './tape'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view'), ctx = canvas.getContext('2d')!
const stage = canvas.parentElement!
const loose = $<HTMLInputElement>('loose')
const matches = (n: number) => `${n} ${n === 1 ? 'match' : 'matches'}`

const WORK = 1000 // longest side analysed, in pixels
const SHOW = 2000 // longest side kept for display and saving

let photo: HTMLCanvasElement, dim: HTMLCanvasElement
let wall: Wall | null = null
let groups: ColorGroup[] = []
let seed: Color | null = null
const edits = new Map<number, boolean>() // regions added (true) or removed (false) by hand
let holds: Hold[] = []
let labels = false
let compared: Hold | null = null
let cursor: { x: number; y: number } | null = null // keyboard crosshair, in wall pixels
let view = { x: 0, y: 0, k: 1 } // wall pixels to screen pixels
let zoomed = false

const tool = () => document.querySelector<HTMLInputElement>('input[name=tool]:checked')!.value as 'pick' | 'check' | 'fix'

// ---- Loading a photo ----

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
let job = 0

function draw2d(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  paint(c.getContext('2d', { willReadFrequently: true })!)
  return c
}

async function load(source: Blob, first = false) {
  const id = ++job
  $('busy').hidden = false
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  } catch {
    if (id === job) { $('busy').hidden = true; say('Can’t open that file', 'Try a JPEG or PNG, or take a screenshot of the photo and use that.') }
    return
  }
  if (id !== job) return bitmap.close()
  const fit = (max: number) => { const s = Math.min(1, max / Math.max(bitmap.width, bitmap.height)); return [Math.max(1, Math.round(bitmap.width * s)), Math.max(1, Math.round(bitmap.height * s))] as const }
  const [W, H] = fit(SHOW), [w, h] = fit(WORK)
  const big = draw2d(W, H, (c) => { c.imageSmoothingQuality = 'high'; c.drawImage(bitmap, 0, 0, W, H) })
  const px = draw2d(w, h, (c) => { c.imageSmoothingQuality = 'high'; c.drawImage(bitmap, 0, 0, w, h) }).getContext('2d')!.getImageData(0, 0, w, h).data
  bitmap.close()

  const done = await new Promise<Wall | null>((resolve) => {
    const finish = (value: Wall | null) => { worker.removeEventListener('message', hear); worker.removeEventListener('error', fail); resolve(value) }
    const hear = (e: MessageEvent) => { if (e.data.id === id) finish(e.data.wall) }
    const fail = () => finish(null)
    worker.addEventListener('message', hear)
    worker.addEventListener('error', fail)
    worker.postMessage({ id, px, w, h }, [px.buffer])
  })
  if (id !== job) return
  $('busy').hidden = true
  if (!done) return say('Couldn’t read that photo', 'Try again, or use a smaller picture.')

  photo = big
  dim = grayscale(big)
  wall = done
  groups = colorsOn(wall)
  stage.style.setProperty('--ratio', String(h / w))
  edits.clear(); compared = null; cursor = null; seed = null; holds = []
  loose.value = '1'
  document.querySelector<HTMLInputElement>('input[value=pick]')!.checked = true
  fitView()
  showColors()
  const start = first ? groups.find((g) => g.name === 'Red') : null
  if (start) {
    pick(start.color)
    say(start.name, `Example wall, ${matches(start.holds.length)}. Tap any other hold to see its route.`)
  }
  else if (groups.length) { refresh(); say('Tap your first hold', 'Or choose a color. If somebody is on the wall, their clothes may match too.') }
  else { refresh(); say('No holds found', 'Tap a hold to try anyway, or use a sharper, brighter photo taken straight on.') }
}

/** Dark, colorless copy of the photo. Done by hand because Safari has no canvas filters. */
function grayscale(src: HTMLCanvasElement) {
  return draw2d(src.width, src.height, (c) => {
    c.drawImage(src, 0, 0)
    const image = c.getImageData(0, 0, src.width, src.height), d = image.data
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.38
    c.putImageData(image, 0, 0)
  })
}

// ---- Choosing holds ----

function pick(color: Color) {
  seed = color
  edits.clear()
  compared = null
  refresh()
}

function refresh() {
  if (!wall) return
  const picked = seed ? findRoute(wall, seed, +loose.value) : new Map<number, boolean>()
  for (const [id, add] of edits) if (add) picked.set(id, true); else picked.delete(id)
  holds = toHolds(wall, picked, edits)
  if (seed) {
    const sure = holds.filter((o) => o.sure).length, maybe = holds.length - sure
    say(nameOf(seed), matches(sure) + (maybe ? `, and ${maybe} close ${maybe === 1 ? 'call' : 'calls'} (dashed)` : ''))
  }
  const name = seed && nameOf(seed)
  $('tape').style.backgroundImage = name ? tape(name) : ''
  for (const b of $('colors').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.name === name))
  $<HTMLButtonElement>('save').disabled = !seed
  hint()
  paint()
}

function hint() {
  $('hint').textContent = {
    pick: 'Lights up every hold of the same color.',
    check: seed ? `Tells you if a hold matches the ${nameOf(seed).toLowerCase()} route.` : 'Pick a route first, then tap a hold to compare it.',
    fix: seed ? 'Tap a hold to add it to the route or take it off.' : 'Pick a route first, then tap holds to add or remove them.',
  }[tool()]
}

function say(title: string, detail: string) {
  $('name').textContent = title
  $('count').textContent = detail
}

function tapAt(x: number, y: number) {
  if (!wall) return
  scrollTo(0, 0) // on phones, the answer may have scrolled under the wall
  const id = regionAt(wall, x, y, 22 / view.k)
  if (id === null) return say('No hold there', 'Zoom in and tap the middle of a hold.')
  const color = colorOf(wall, id)
  if (tool() === 'pick' || !seed) return pick(color)
  if (tool() === 'fix') {
    const hold = holds.find((o) => o.regions.includes(id))
    if (hold) for (const r of hold.regions) edits.set(r, false)
    else {
      // Putting back a hold that was removed restores all of its pieces.
      const whole = toHolds(wall, findRoute(wall, seed, +loose.value)).find((o) => o.regions.includes(id))
      if (whole) for (const r of whole.regions) edits.delete(r)
      else edits.set(id, true)
    }
    return refresh()
  }
  compared = toHolds(wall, new Map([[id, true]]))[0]
  const d = difference(seed, color) / +loose.value, name = nameOf(color), route = nameOf(seed).toLowerCase()
  if (d <= 1) say('Same color', `${name}. It matches your ${route} route.`)
  else if (d <= MAYBE) say('Close call', `Looks ${name.toLowerCase()}. Check it up close before you trust it.`)
  else say('Different', name.toLowerCase() === route ? `A different shade of ${route}. Not on your route.` : `${name}. Not on your ${route} route.`)
  paint()
}

function showColors() {
  $('colors').replaceChildren(...groups.map((g) => {
    const b = document.createElement('button'), swatch = document.createElement('i'), n = document.createElement('b')
    b.dataset.name = g.name
    b.setAttribute('aria-pressed', 'false')
    swatch.style.backgroundImage = tape(g.name)
    n.textContent = String(g.holds.length)
    n.setAttribute('aria-label', matches(g.holds.length))
    b.append(swatch, g.name, n)
    b.onclick = () => pick(g.color)
    return b
  }))
}

// ---- Drawing ----

const path = (o: Hold) => { const p = new Path2D(); o.outline.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p }

/** Draws the marked wall. The context must already be scaled so that one unit is one wall pixel times 1/k. */
function render(c: CanvasRenderingContext2D, k: number) {
  if (!wall) return
  const { w, h } = wall
  c.imageSmoothingQuality = 'high'
  c.drawImage(seed ? dim : photo, 0, 0, w, h)
  if (seed) {
    const lit = new Path2D()
    for (const o of holds) lit.addPath(path(o))
    c.save(); c.clip(lit); c.drawImage(photo, 0, 0, w, h); c.restore()
    c.lineJoin = 'round'
    for (const o of holds) {
      const p = path(o), fine = Math.min(1, Math.max(0.5, (Math.sqrt(o.area) * k) / 30)) / k // thinner on small holds
      c.setLineDash([]); c.lineWidth = 6 * fine; c.strokeStyle = '#000'; c.stroke(p)
      c.setLineDash(o.sure ? [] : [6 * fine, 5 * fine]); c.lineWidth = 3 * fine; c.strokeStyle = '#fff'; c.stroke(p)
    }
    c.setLineDash([])
  }
  if (labels) {
    c.font = `700 ${13 / k}px Atkinson, sans-serif`
    c.textAlign = 'center'; c.textBaseline = 'middle'
    const done = new Set<number>()
    const placed: number[][] = [] // labels that would overlap wait until there is room, by zooming in
    for (const g of groups) for (const o of g.holds) {
      if (o.area < w * h * 0.0006 || o.regions.some((id) => done.has(id))) continue
      for (const id of o.regions) done.add(id)
      const tw = c.measureText(g.name).width + 8 / k, th = 18 / k
      if (placed.some(([x, y, pw]) => Math.abs(x - o.cx) < (pw + tw) / 2 && Math.abs(y - o.cy) < th)) continue
      placed.push([o.cx, o.cy, tw])
      c.fillStyle = '#000'; c.fillRect(o.cx - tw / 2, o.cy - th / 2, tw, th)
      c.fillStyle = '#fff'; c.fillText(g.name, o.cx, o.cy + 1 / k)
    }
  }
}

let queued = false
function paint() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    const r = devicePixelRatio || 1
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!wall) return
    ctx.setTransform(r * view.k, 0, 0, r * view.k, r * view.x, r * view.y)
    render(ctx, view.k)
    if (compared) { ctx.lineWidth = 5 / view.k; ctx.strokeStyle = '#000'; ctx.stroke(path(compared)); ctx.lineWidth = 3 / view.k; ctx.strokeStyle = '#ffd21f'; ctx.stroke(path(compared)) }
    if (cursor && document.activeElement === canvas) {
      const s = 14 / view.k
      const cross = new Path2D(`M${cursor.x - s} ${cursor.y}h${2 * s}M${cursor.x} ${cursor.y - s}v${2 * s}`)
      ctx.lineWidth = 6 / view.k; ctx.strokeStyle = '#000'; ctx.stroke(cross)
      ctx.lineWidth = 3 / view.k; ctx.strokeStyle = '#ffd21f'; ctx.stroke(cross)
    }
  })
}

// ---- Pan and zoom ----

const box = () => ({ w: stage.clientWidth, h: stage.clientHeight })
const fitScale = () => { const b = box(); return Math.min(b.w / wall!.w, b.h / wall!.h) }

function fitView() {
  const b = box(), k = fitScale()
  zoomed = false
  view = { k, x: (b.w - wall!.w * k) / 2, y: (b.h - wall!.h * k) / 2 }
}

function settle() {
  const b = box(), W = wall!.w * view.k, H = wall!.h * view.k
  const hold = (at: number, size: number, room: number) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, at)))
  view.x = hold(view.x, W, b.w)
  view.y = hold(view.y, H, b.h)
}

function zoom(by: number, x = box().w / 2, y = box().h / 2) {
  if (!wall) return
  const min = fitScale(), k = Math.min(min * 10, Math.max(min, view.k * by))
  view.x = x - ((x - view.x) * k) / view.k
  view.y = y - ((y - view.y) * k) / view.k
  view.k = k
  zoomed = k > min * 1.01
  settle()
  paint()
}

const fingers = new Map<number, { x: number; y: number }>()
let moved = 0
const spot = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
canvas.onpointerdown = (e) => {
  if (e.button) return
  canvas.setPointerCapture(e.pointerId)
  if (!fingers.size) moved = 0
  fingers.set(e.pointerId, spot(e))
}
canvas.onpointermove = (e) => {
  const was = fingers.get(e.pointerId)
  if (!was || !wall) return
  const now = spot(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1]
  moved += Math.hypot(now.x - was.x, now.y - was.y)
  fingers.set(e.pointerId, now)
  if (other) {
    moved = 99
    const mid = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }
    view.x += (now.x - was.x) / 2; view.y += (now.y - was.y) / 2
    zoom(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)), mid.x, mid.y)
  } else if (moved > 8) {
    view.x += now.x - was.x; view.y += now.y - was.y
    settle(); paint()
  }
}
canvas.onpointerup = (e) => {
  const at = fingers.get(e.pointerId)
  fingers.delete(e.pointerId)
  if (!at || moved > 8) return
  cursor = null
  tapAt((at.x - view.x) / view.k, (at.y - view.y) / view.k)
}
canvas.onpointercancel = (e) => fingers.delete(e.pointerId)
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), p.x, p.y) }, { passive: false })
canvas.onkeydown = (e) => {
  if (!wall || e.metaKey || e.ctrlKey || e.altKey) return
  const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  const b = box()
  cursor ??= { x: (b.w / 2 - view.x) / view.k, y: (b.h / 2 - view.y) / view.k }
  if (go) {
    const step = (e.shiftKey ? 40 : 10) / view.k
    cursor.x = Math.min(wall.w - 1, Math.max(0, cursor.x + go[0] * step))
    cursor.y = Math.min(wall.h - 1, Math.max(0, cursor.y + go[1] * step))
    const sx = cursor.x * view.k + view.x, sy = cursor.y * view.k + view.y
    view.x += sx < 20 ? 20 - sx : sx > b.w - 20 ? b.w - 20 - sx : 0
    view.y += sy < 20 ? 20 - sy : sy > b.h - 20 ? b.h - 20 - sy : 0
    settle()
  } else if (e.key === 'Enter' || e.key === ' ') tapAt(cursor.x, cursor.y)
  else if (e.key === '+' || e.key === '=') zoom(1.4, cursor.x * view.k + view.x, cursor.y * view.k + view.y)
  else if (e.key === '-') zoom(1 / 1.4, cursor.x * view.k + view.x, cursor.y * view.k + view.y)
  else return
  e.preventDefault()
  paint()
}
canvas.onfocus = canvas.onblur = paint
$('in').onclick = () => zoom(1.5)
$('out').onclick = () => zoom(1 / 1.5)

new ResizeObserver(() => {
  const r = devicePixelRatio || 1, b = box()
  canvas.width = Math.round(b.w * r); canvas.height = Math.round(b.h * r)
  if (wall) { if (zoomed) settle(); else fitView() }
  paint()
}).observe(stage)

// ---- Controls ----

loose.oninput = () => { compared = null; refresh() }
$('tools').onchange = () => { compared = null; refresh() }
$('labels').onclick = (e) => {
  labels = !labels
  ;(e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(labels))
  paint()
}
$('save').onclick = async () => {
  if (!wall || !seed) return
  const s = photo.width / wall.w, bar = Math.round(photo.width * 0.05), name = nameOf(seed)
  const out = draw2d(photo.width, photo.height + bar, (c) => {
    c.save(); c.scale(s, s); render(c, Math.min(wall!.w, wall!.h) / 420); c.restore()
    c.fillStyle = '#f4f0e6'; c.fillRect(0, photo.height, photo.width, bar)
    c.fillStyle = '#1b1a17'; c.textBaseline = 'middle'; c.font = `700 ${bar * 0.5}px Atkinson, sans-serif`
    c.fillText(`${name} route`, bar * 0.4, photo.height + bar / 2)
    c.textAlign = 'right'; c.fillText(location.host, photo.width - bar * 0.4, photo.height + bar / 2)
  })
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.9))
  if (!blob) return say('Couldn’t save', 'Take a screenshot instead.')
  const file = new File([blob], `${name.toLowerCase()}-route.jpg`, { type: 'image/jpeg' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }) } catch (err) { if ((err as Error).name === 'AbortError') return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = file.name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

const input = $<HTMLInputElement>('file')
input.onchange = () => { if (input.files?.[0]) load(input.files[0]); input.value = '' }
addEventListener('paste', (e) => { const f = e.clipboardData?.files[0]; if (f) load(f) })
addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('drop') })
addEventListener('dragleave', (e) => { if (!e.relatedTarget) stage.classList.remove('drop') })
addEventListener('drop', (e) => { e.preventDefault(); stage.classList.remove('drop'); const f = e.dataTransfer?.files[0]; if (f) load(f) })

document.fonts.ready.then(paint)
fetch('/wall.jpg').then((r) => { if (!r.ok) throw 0; return r.blob() }).then((b) => { if (!job) load(b, true) })
  .catch(() => say('Use your own photo', 'The example didn’t load, but everything else works.'))
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', async () => {
  await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  // The first visit loads before the service worker takes over, so hand it what was already fetched.
  const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(`${location.origin}/assets/`))
  await (await caches.open('huehold-1')).addAll([...new Set(urls)])
})
