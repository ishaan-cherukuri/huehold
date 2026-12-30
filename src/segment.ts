// Splits a wall photo into regions: a graph-based over-segmentation (Felzenszwalb & Huttenlocher)
// followed by merging neighbours with similar average color, so the wall joins up and holds stay separate.

export interface Region {
  area: number
  x0: number; y0: number; x1: number; y1: number
  cx: number; cy: number
  /** OKLab color of the more saturated pixels, because chalk washes color out. */
  L: number; a: number; b: number
}
export interface Wall { w: number; h: number; labels: Int32Array; regions: Region[] }

const LINEAR = new Float32Array(256).map((_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

export function oklab(r: number, g: number, b: number): [number, number, number] {
  const R = LINEAR[r], G = LINEAR[g], B = LINEAR[b]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

// Tuned against hand-marked holds on three real walls.
const LIGHT = 0.3 // brightness counts less than color, because of shadows
const SPLIT = 1000 // larger values make bigger starting regions
const MERGE = 0.028
const MERGE_STEPS = [0.4, 0.6, 0.8, 0.93, 1]

export function segment(px: Uint8ClampedArray | Uint8Array, w: number, h: number): Wall {
  const n = w * h
  const L = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n)
  for (let i = 0; i < n; i++) [L[i], a[i], b[i]] = oklab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])
  for (const plane of [L, a, b]) blur(plane, w, h)

  const parent = new Int32Array(n).map((_, i) => i)
  const size = new Int32Array(n).fill(1)
  const inner = new Float32Array(n)
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const join = (p: number, q: number, weight: number) => {
    if (size[p] < size[q]) [p, q] = [q, p]
    parent[q] = p
    size[p] += size[q]
    inner[p] = Math.max(inner[p], inner[q], weight)
  }

  // Edges to 4 of the 8 neighbours, counting-sorted by color difference.
  const NONE = 65535
  const step = [1, w, w + 1, w - 1], dx = [1, 0, 1, -1], dy = [0, 1, 1, 1]
  const weight = new Uint16Array(n * 4).fill(NONE)
  const start = new Uint32Array(1025)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let d = 0; d < 4; d++) {
    if (x + dx[d] < 0 || x + dx[d] >= w || y + dy[d] >= h) continue
    const i = y * w + x, j = i + step[d]
    const q = Math.min(1023, (Math.hypot((L[i] - L[j]) * 0.7, (a[i] - a[j]) * 2, (b[i] - b[j]) * 2) * 4096) | 0)
    weight[i * 4 + d] = q
    start[q + 1]++
  }
  for (let i = 1; i <= 1024; i++) start[i] += start[i - 1]
  const order = new Uint32Array(start[1024])
  for (let e = 0; e < weight.length; e++) if (weight[e] !== NONE) order[start[weight[e]]++] = e

  const smallest = Math.max(20, n * 0.00006)
  for (const e of order) {
    const p = find(e >> 2), q = find((e >> 2) + step[e & 3]), v = weight[e]
    if (p !== q && v <= Math.min(inner[p] + SPLIT / size[p], inner[q] + SPLIT / size[q])) join(p, q, v)
  }
  for (const e of order) {
    const p = find(e >> 2), q = find((e >> 2) + step[e & 3])
    if (p !== q && (size[p] < smallest || size[q] < smallest)) join(p, q, weight[e])
  }
  for (const limit of MERGE_STEPS) mergeSimilar(limit * MERGE, L, a, b, w, h, find, join)

  return describe(L, a, b, w, h, find)
}

function blur(p: Float32Array, w: number, h: number) {
  const t = new Float32Array(p.length)
  for (let i = 0; i < p.length; i++) {
    const x = i % w
    t[i] = (p[x ? i - 1 : i] + 2 * p[i] + p[x < w - 1 ? i + 1 : i]) / 4
  }
  for (let i = 0; i < p.length; i++) p[i] = (t[i >= w ? i - w : i] + 2 * t[i] + t[i < w * (h - 1) ? i + w : i]) / 4
}

type Sum = [L: number, a: number, b: number, n: number]
const gap = (p: Sum, q: Sum) =>
  Math.hypot((p[0] / p[3] - q[0] / q[3]) * LIGHT, p[1] / p[3] - q[1] / q[3], p[2] / p[3] - q[2] / q[3])

function mergeSimilar(
  limit: number, L: Float32Array, a: Float32Array, b: Float32Array, w: number, h: number,
  find: (i: number) => number, join: (p: number, q: number, weight: number) => void,
) {
  const n = w * h
  const index = new Int32Array(n).fill(-1)
  const roots: number[] = [], sums: Sum[] = []
  const at = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    const r = find(i)
    if (index[r] < 0) { index[r] = roots.length; roots.push(r); sums.push([0, 0, 0, 0]) }
    const s = sums[at[i] = index[r]]
    s[0] += L[i]; s[1] += a[i]; s[2] += b[i]; s[3]++
  }
  const count = roots.length
  const seen = new Set<number>()
  const edges: [number, number, number][] = []
  const touch = (p: number, q: number) => {
    if (p === q) return
    if (p > q) [p, q] = [q, p]
    const key = p * count + q
    if (seen.has(key)) return
    seen.add(key)
    edges.push([p, q, gap(sums[p], sums[q])])
  }
  for (let i = 0; i < n; i++) {
    if (i % w < w - 1) touch(at[i], at[i + 1])
    if (i + w < n) touch(at[i], at[i + w])
  }
  edges.sort((p, q) => p[2] - q[2])
  const up = roots.map((_, i) => i)
  const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (const [p, q, d] of edges) {
    if (d > limit) break
    const x = top(p), y = top(q)
    if (x === y || gap(sums[x], sums[y]) > limit) continue
    up[y] = x
    for (let k = 0; k < 4; k++) sums[x][k] += sums[y][k]
    join(find(roots[x]), find(roots[y]), 0)
  }
}

function describe(L: Float32Array, a: Float32Array, b: Float32Array, w: number, h: number, find: (i: number) => number): Wall {
  const n = w * h
  const labels = new Int32Array(n)
  const ids = new Map<number, number>()
  const regions: Region[] = []
  const chroma: number[] = []
  for (let i = 0; i < n; i++) {
    const root = find(i)
    let id = ids.get(root)
    if (id === undefined) {
      ids.set(root, id = regions.length)
      regions.push({ area: 0, x0: w, y0: h, x1: 0, y1: 0, cx: 0, cy: 0, L: 0, a: 0, b: 0 })
      chroma.push(0)
    }
    labels[i] = id
    const r = regions[id], x = i % w, y = (i / w) | 0
    r.area++; r.cx += x; r.cy += y
    r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x)
    r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y)
    chroma[id] += Math.hypot(a[i], b[i])
  }
  const used = new Float64Array(regions.length)
  for (let i = 0; i < n; i++) {
    const id = labels[i], r = regions[id]
    if (Math.hypot(a[i], b[i]) < (chroma[id] / r.area) * 0.95) continue
    r.L += L[i]; r.a += a[i]; r.b += b[i]; used[id]++
  }
  regions.forEach((r, id) => {
    const c = used[id] || 1
    r.L /= c; r.a /= c; r.b /= c
    r.cx /= r.area; r.cy /= r.area
  })
  return { w, h, labels, regions }
}
