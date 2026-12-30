import { chalkOn, difference, MAYBE, nameOf, NAMES, type Color, type Name } from './color'
import type { Region, Wall } from './segment'

export interface Hold {
  regions: number[]
  sure: boolean
  area: number
  cx: number; cy: number
  outline: [number, number][]
}
export interface ColorGroup { name: Name; color: Color; holds: Hold[] }

const candidates = new WeakMap<Wall, Map<number, Color>>()
/** Regions that could be (part of) a hold, with the color each should be judged by. */
function holdsIn(wall: Wall): Map<number, Color> {
  let holds = candidates.get(wall)
  if (holds) return holds
  const near = touching(wall), panel = wall.w * wall.h * 0.06
  const paintedWall = (r: Region, n: Region) => n.area > panel && Math.hypot(r.a - n.a, r.b - n.b) < 0.045 && Math.abs(r.L - n.L) < 0.12
  holds = new Map()
  wall.regions.forEach((r, id) => {
    if (holdShaped(r, wall) && ![...near[id].keys()].some((n) => paintedWall(r, wall.regions[n]))) holds!.set(id, r)
  })
  // Chalk: a paler patch mostly enclosed by one hold belongs to that hold.
  wall.regions.forEach((r, id) => {
    const edge = [...near[id].values()].reduce((sum, n) => sum + n, 0)
    for (const [n, shared] of near[id]) {
      const hold = wall.regions[n]
      if (shared > edge * 0.5 && holds!.has(n) && r.area < hold.area * 1.2 && chalkOn(r, hold)) holds!.set(id, hold)
    }
  })
  candidates.set(wall, holds)
  return holds
}

function holdShaped(r: Region, wall: Wall): boolean {
  const bw = r.x1 - r.x0 + 1, bh = r.y1 - r.y0 + 1, all = wall.w * wall.h
  const long = Math.max(bw / bh, bh / bw)
  return r.area < all * 0.06 && r.area > all * 0.00018 && r.area / (bw * bh) > 0.22 && long < 6 &&
    !(r.area < all * 0.0012 && long > 2.6) // scraps of marking tape
}

const neighbours = new WeakMap<Wall, Map<number, number>[]>()
/** For each region, the regions it touches and the length of the shared border. */
function touching(wall: Wall): Map<number, number>[] {
  let near = neighbours.get(wall)
  if (near) return near
  const { labels, w } = wall
  near = wall.regions.map(() => new Map<number, number>())
  const add = (p: number, q: number) => near![p].set(q, (near![p].get(q) ?? 0) + 1)
  for (let i = 0; i < labels.length; i++) for (const j of [i % w < w - 1 ? i + 1 : i, i + w < labels.length ? i + w : i]) {
    if (labels[i] !== labels[j]) { add(labels[i], labels[j]); add(labels[j], labels[i]) }
  }
  neighbours.set(wall, near)
  return near
}

/** Joins picked regions into whole holds, bridging the thin cracks that shadows and edges leave. */
export function toHolds(wall: Wall, picked: Map<number, boolean>, keep?: Map<number, boolean>): Hold[] {
  const { w, h, labels } = wall
  if (!picked.size) return []
  const mask = new Uint8Array(labels.length)
  for (let i = 0; i < mask.length; i++) if (picked.has(labels[i])) mask[i] = 1
  const shape = close(mask, w, h, Math.max(1, Math.round(Math.max(w, h) / 320)))

  const part = new Int32Array(shape.length) // 0 is background
  const holds: Hold[] = [], stack: number[] = []
  for (let start = 0; start < shape.length; start++) {
    if (!shape[start] || part[start]) continue
    const id = holds.length + 1, ids = new Set<number>()
    let area = 0, sure = 0, cx = 0, cy = 0
    part[start] = id
    stack.push(start)
    while (stack.length) {
      const i = stack.pop()!, x = i % w
      if (mask[i]) {
        area++; cx += x; cy += (i - x) / w
        ids.add(labels[i])
        if (picked.get(labels[i])) sure++
      }
      for (const j of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, i >= w ? i - w : i, i + w < shape.length ? i + w : i]) {
        if (shape[j] && !part[j]) { part[j] = id; stack.push(j) }
      }
    }
    holds.push({ regions: [...ids], area, sure: sure >= area * 0.4, cx: cx / area, cy: cy / area, outline: trace(part, w, h, id, start) })
  }
  // Specks far smaller than the rest of the route are scraps of tape, unless somebody added them by hand.
  const middle = holds.map((o) => o.area).sort((p, q) => p - q)[holds.length >> 1]
  return holds.filter((o) => o.area > Math.min(middle / 8, w * h * 0.0006) || o.regions.some((id) => keep?.get(id)))
}

/** Morphological closing: grow by r pixels, then shrink by r. */
function close(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let from = mask
  for (const value of [1, 0]) for (const [step, along, across] of [[1, w, h], [w, h, w]]) {
    const to = from.slice()
    for (let line = 0; line < across; line++) {
      const base = step === 1 ? line * w : line
      let last = -Infinity
      const reach = (k: number) => { if (from[base + k * step] === value) last = k; return k - last <= r }
      for (let k = 0; k < along; k++) if (reach(k)) to[base + k * step] = value
      last = -Infinity
      for (let k = 0; k < along; k++) {
        const at = base + (along - 1 - k) * step
        if (from[at] === value) last = k
        if (k - last <= r) to[at] = value
      }
    }
    from = to
  }
  return from
}

/** The color a hold should be judged by. */
export const colorOf = (wall: Wall, id: number): Color => holdsIn(wall).get(id) ?? wall.regions[id]

export function findRoute(wall: Wall, seed: Color, looseness = 1): Map<number, boolean> {
  const picked = new Map<number, boolean>()
  for (const [id, color] of holdsIn(wall)) {
    const d = difference(seed, color) / looseness
    if (d <= MAYBE) picked.set(id, d <= 1)
  }
  return picked
}

/** The hold under a tap, or the nearest one within reach of a fingertip. */
export function regionAt(wall: Wall, x: number, y: number, reach: number): number | null {
  const { w, h, labels } = wall, holds = holdsIn(wall)
  let best: number | null = null, bestD = Infinity
  const R = Math.ceil(reach)
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const X = Math.round(x) + dx, Y = Math.round(y) + dy, d = Math.hypot(dx, dy)
    if (d > reach || d >= bestD || X < 0 || Y < 0 || X >= w || Y >= h) continue
    const id = labels[Y * w + X]
    if (holds.has(id)) { best = id; bestD = d }
  }
  return best
}

export function colorsOn(wall: Wall): ColorGroup[] {
  const found = new Map<Name, Region[]>()
  for (const [id, color] of holdsIn(wall)) {
    const r = wall.regions[id], name = nameOf(r)
    if (color !== r) continue // chalk
    if (name === 'Gray' || name === 'White') continue // usually bare wall and chalk
    found.set(name, [...(found.get(name) ?? []), r])
  }
  const size = (list: Region[]) => list.reduce((sum, r) => sum + r.area, 0)
  const claimed = new Set<number>()
  const groups: ColorGroup[] = []
  for (const [name, list] of [...found].sort((p, q) => size(q[1]) - size(p[1]))) {
    // The most typical region: smallest total difference to the others, weighted by size.
    const cost = (r: Region) => list.reduce((sum, o) => sum + Math.min(3, difference(r, o)) * Math.sqrt(o.area), 0)
    const { L, a, b } = list.reduce((p, q) => (cost(q) < cost(p) ? q : p))
    const holds = toHolds(wall, findRoute(wall, { L, a, b })).filter((hold) => hold.sure)
    // A second name for holds already listed (chalky green reading as teal) is noise.
    const fresh = holds.filter((hold) => !hold.regions.some((id) => claimed.has(id)))
    if (fresh.length < 1 || fresh.length < holds.length / 2) continue
    for (const hold of holds) for (const id of hold.regions) claimed.add(id)
    groups.push({ name, color: { L, a, b }, holds })
  }
  return groups.sort((p, q) => NAMES.indexOf(p.name) - NAMES.indexOf(q.name))
}

/** Walks the outside edge of one hold, then smooths the pixel steps. Holes are ignored. */
function trace(part: Int32Array, w: number, h: number, id: number, start: number): [number, number][] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && part[y * w + x] === id
  // Follow pixel corners clockwise with the hold on the right-hand side.
  const sx = start % w, sy = (start - sx) / w
  const path: [number, number][] = []
  let x = sx, y = sy, dx = 1, dy = 0
  do {
    path.push([x, y])
    x += dx; y += dy
    const cell = (ex: number, ey: number) => inside(x + (ex - 1) / 2, y + (ey - 1) / 2)
    if (cell(dx + dy, dy - dx)) [dx, dy] = [dy, -dx]
    else if (!cell(dx - dy, dy + dx)) [dx, dy] = [-dy, dx]
  } while ((x !== sx || y !== sy || dx !== 1 || dy !== 0) && path.length < part.length)
  const k = path.length > 60 ? 4 : 1
  return path.map((_, i) => {
    let mx = 0, my = 0
    for (let j = -k; j <= k; j++) { const p = path[(i + j + path.length) % path.length]; mx += p[0]; my += p[1] }
    return [mx / (2 * k + 1), my / (2 * k + 1)] as [number, number]
  }).filter((_, i) => i % 2 === 0)
}
