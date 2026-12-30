import { readFileSync } from 'node:fs'
import jpeg from 'jpeg-js'
import { describe, expect, it } from 'vitest'
import { difference, nameOf } from '../src/color'
import { colorOf, colorsOn, findRoute, regionAt, toHolds } from '../src/route'
import { oklab, segment } from '../src/segment'

const color = (r: number, g: number, b: number) => { const [L, a, bb] = oklab(r, g, b); return { L, a, b: bb } }
const { data, width, height } = jpeg.decode(readFileSync('public/wall.jpg'), { useTArray: true })
const wall = segment(data, width, height)

// Hold centers marked by eye on the example photo.
const TRUTH = {
  Red: [[200, 142], [160, 215], [100, 350], [126, 403], [255, 418], [250, 456]],
  Green: [[280, 262], [390, 365], [500, 480], [526, 567]],
  Yellow: [[30, 140], [15, 75], [30, 235], [38, 190], [50, 455], [50, 372]],
  Pink: [[355, 99], [500, 262], [307, 412], [380, 510]],
} as const

describe('example wall', () => {
  for (const [name, spots] of Object.entries(TRUTH)) {
    it(`finds the whole ${name} route from any of its holds, and no other color`, () => {
      for (const [x, y] of spots) {
        const id = regionAt(wall, x, y, 6)
        expect(id, `${name} hold at ${x},${y}`).not.toBeNull()
        const picked = findRoute(wall, colorOf(wall, id!))
        const lit = ([px, py]: readonly [number, number]) => picked.has(regionAt(wall, px, py, 6)!)
        const missed = spots.filter((s) => !lit(s))
        const wrong = Object.entries(TRUTH).flatMap(([other, list]) => (other === name ? [] : list.filter((s) => {
          const id = regionAt(wall, s[0], s[1], 6)
          return id !== null && picked.get(id) === true
        })))
        expect(missed, `missed from ${x},${y}`).toEqual([])
        expect(wrong, `wrong color from ${x},${y}`).toEqual([])
      }
    })
  }
  it('counts holds, not tape scraps or halves of one hold', () => {
    const count = (name: string) => colorsOn(wall).find((g) => g.name === name)!.holds.length
    expect(count('Green')).toBe(4)
    expect(count('Red')).toBeGreaterThanOrEqual(5)
    expect(count('Red')).toBeLessThanOrEqual(7)
  })
  it('lists the colors in words', () => {
    const names = colorsOn(wall).map((g) => g.name)
    expect(names).toEqual(expect.arrayContaining(['Red', 'Yellow', 'Green', 'Pink', 'Black']))
  })
})

describe('color', () => {
  it('names plain hold colors', () => {
    expect([[190, 30, 40], [240, 120, 20], [245, 205, 30], [30, 130, 60], [30, 90, 200], [110, 60, 160], [240, 90, 170], [25, 25, 28], [150, 150, 150], [245, 245, 245]]
      .map(([r, g, b]) => nameOf(color(r, g, b)))).toEqual(['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Black', 'Gray', 'White'])
  })
  it('keeps red and green apart, and tolerates shade', () => {
    expect(difference(color(180, 40, 45), color(45, 120, 65))).toBeGreaterThan(2)
    expect(difference(color(200, 45, 50), color(120, 25, 30))).toBeLessThan(1)
  })
})

describe('outlines', () => {
  it('traces a plain square and joins touching regions', () => {
    const w = 60, px = new Uint8Array(w * w * 4).fill(200)
    for (let y = 20; y < 32; y++) for (let x = 10; x < 22; x++) px.set([200, 20, 30, 255], (y * w + x) * 4)
    const small = segment(px, w, w)
    const id = regionAt(small, 15, 25, 0)!
    const [hold] = toHolds(small, new Map([[id, true]]))
    expect(hold.cx).toBeCloseTo(15.5, 0)
    expect(hold.cy).toBeCloseTo(25.5, 0)
    const xs = hold.outline.map((p) => p[0])
    expect(Math.min(...xs)).toBeGreaterThan(8)
    expect(Math.max(...xs)).toBeLessThan(24)
  })
  it('gives up quietly on a blank photo', () => {
    const blank = segment(new Uint8Array(40 * 40 * 4).fill(128), 40, 40)
    expect(regionAt(blank, 20, 20, 5)).toBeNull()
    expect(colorsOn(blank)).toEqual([])
  })
})
