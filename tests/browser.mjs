// Walks through the app in a real browser. Usage: node tests/browser.mjs [url] [chromium|webkit]
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium, webkit, devices } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4391', engine = process.argv[3] ?? 'chromium'
mkdirSync('shots', { recursive: true })
const browser = await (engine === 'webkit' ? webkit : chromium).launch()
const text = (page, id) => page.locator(id).innerText()

async function walk(name, options) {
  const context = await browser.newContext({ ...options, acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const t = Date.now()
  await page.goto(url)
  await page.getByRole('heading', { name: 'Red' }).waitFor({ timeout: 12000 })
  const ready = Date.now() - t
  const shot = (s) => engine === 'webkit' ? null : page.screenshot({ path: `shots/${engine}-${name}-${s}.png` })
  await shot('1-open')

  // Where a wall coordinate (590 x 640 photo) lands on screen when it is fitted.
  const tap = async (x, y) => {
    await page.locator('#view').scrollIntoViewIfNeeded()
    const box = await page.locator('#view').boundingBox(), k = Math.min(box.width / 590, box.height / 640)
    await page.mouse.click(box.x + (box.width - 590 * k) / 2 + x * k, box.y + (box.height - 640 * k) / 2 + y * k)
  }

  await tap(526, 567)
  assert.equal(await text(page, '#name'), 'Green')
  assert.match(await text(page, '#count'), /^4 matches/)
  await shot('2-green')

  await page.getByRole('radio', { name: 'Compare It' }).check()
  await tap(126, 403)
  assert.equal(await text(page, '#name'), 'Different')
  await tap(280, 262)
  assert.equal(await text(page, '#name'), 'Same color')
  const verdict = await page.locator('#name').boundingBox(), wallBox = await page.locator('#view').boundingBox()
  assert.ok(verdict.x >= wallBox.x + wallBox.width || verdict.y >= wallBox.y + wallBox.height, 'the answer is not hidden under the wall')
  await shot('3-compare')

  await page.getByRole('radio', { name: 'Add or Remove' }).check()
  await tap(280, 262)
  assert.match(await text(page, '#count'), /^3 matches/)
  await tap(280, 262)
  assert.match(await text(page, '#count'), /^4 matches/)

  await page.getByRole('radio', { name: 'Show Its Route' }).check()
  await page.getByRole('button', { name: /^Yellow/ }).click()
  assert.equal(await text(page, '#name'), 'Yellow')
  await page.getByRole('button', { name: 'Name Every Hold' }).click()
  await page.waitForTimeout(100)
  const seen = await page.locator('#view').boundingBox()
  assert.ok(seen.y + seen.height > 200, 'the wall stays in view while using the controls')
  await shot('4-names')

  if (!options.hasTouch && engine === 'chromium') { // Playwright's WebKit here cannot encode images
    const wait = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save Picture' }).click()
    await (await wait).saveAs(`shots/${engine}-saved.jpg`)
  }

  // Keyboard only
  await page.locator('#view').focus()
  await page.keyboard.press('Enter')
  assert.notEqual(await text(page, '#name'), '')

  // Own photo, then a file that is not a photo
  await page.locator('#file').setInputFiles('public/wall.jpg')
  await page.getByRole('heading', { name: 'Tap your first hold' }).waitFor({ timeout: 12000 })
  await page.locator('#file').setInputFiles('package.json')
  await page.getByRole('heading', { name: 'Can’t open that file' }).waitFor({ timeout: 12000 })

  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  assert.equal(wide, false, 'page scrolls sideways')
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'large text scrolls sideways')
  assert.deepEqual(errors, [])

  if (engine === 'chromium') {
    await page.waitForFunction(async () => (await (await caches.open('huehold-1')).keys()).some((r) => r.url.includes('worker')), null, { timeout: 15000 })
    await context.setOffline(true)
    await page.reload()
    await page.getByRole('heading', { name: 'Red' }).waitFor({ timeout: 12000 })
  }
  console.log(`${engine} ${name}: ok, first result in ${ready} ms`)
  await context.close()
}

try {
  await Promise.all([
    walk('phone', devices[engine === 'webkit' ? 'iPhone 15' : 'Pixel 7']),
    walk('desktop', { viewport: { width: 1280, height: 800 } }),
    walk('small', { viewport: { width: 320, height: 640 }, hasTouch: true }),
  ])
} finally { await browser.close() }
