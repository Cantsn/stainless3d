import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { unzipSync } from 'fflate'
import { readFile } from 'node:fs/promises'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const staticSite = process.env.FORMA_STATIC === '1'
  const visited = new Set()
  page.on('response', (res) => {
    const path = new URL(res.url()).pathname
    visited.add(path)
    if (res.status() >= 400 || (staticSite && path.endsWith('/api/dwg')))
      errors.push(res.status() + ' ' + path)
  })
  page.setDefaultTimeout(20000)
  const input = (label) => page.getByLabel(label, { exact: true }).first()
  const click = (text) => page.getByText(text, { exact: true }).first().click()
  const field = async (label, n) => {
    await input(label).fill(String(n))
    await input(label).press('Enter')
  }
  const check = async (label, val) => assert.equal(await input(label).inputValue(), val)
  await page.goto(process.env.FORMA_URL || 'http://localhost:4173', { waitUntil: 'networkidle' })
  await check('Genişlik', '320')
  await field('Genişlik', 450)
  await check('Genişlik', '450')
  await input('Geri al').click()
  await check('Genişlik', '320')
  await input('Yinele').click()
  await check('Genişlik', '450')
  await click('Metin')
  await input('Parça tarifi').fill('400 × 260 × 30 mm, 2 mm alüminyum tepsi, iç yarıçap 3 mm')
  await click('Modeli oluştur')
  await check('Derinlik', '260')
  await check('Sac kalınlığı', '2')
  await check('Malzeme', 'alu')
  await click('Gelişmiş ayarlar')
  await field('4 delik · çap', 6)
  await click('Düz Açınım')
  assert.equal(await page.locator('.cut-hole').count(), 4)
  await click('Teknik Çizim')
  await click('3B Model')
  await input('Yakınlaştır').click()
  await click('%120')
  await input('Ölçüleri gizle').click()
  await input('Ölçüleri göster').click()
  await input('Tam ekran').click()
  await page.keyboard.press('Escape')
  await click('Çizim')
  const box = await page.locator('.sketch').boundingBox()
  await page.mouse.move(box.x + 12, box.y + 11)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 12, box.y + box.height - 10, { steps: 4 })
  await page.mouse.up()
  await click('Çizimi uygula')
  await check('Genişlik', '260')
  await click('Görsel')
  const drawing = await page.locator('.stage').screenshot()
  await page
    .locator('.source input[type="file"]')
    .setInputFiles({ name: 'tray.png', mimeType: 'image/png', buffer: drawing })
  await page.getByText('Görselden ölçülendir').waitFor()
  assert.equal(await page.locator('.corner').count(), 4)
  await page.locator('dialog').getByLabel('Genişlik', { exact: true }).fill('360')
  await page.locator('dialog').getByLabel('Genişlik', { exact: true }).press('Enter')
  await page.locator('dialog').getByText('Modeli oluştur').click()
  await check('Genişlik', '360')
  await click('Dışa Aktar')
  await field('Adet', 5)
  await check('Sütun', '3')
  const [dl] = await Promise.all([page.waitForEvent('download'), click('Tümünü indir (.zip)')])
  const files = unzipSync(await readFile(await dl.path()))
  assert.equal(Object.keys(files).length, 7)
  const sig = (key, len) => new TextDecoder().decode(files[key].slice(0, len))
  assert.equal(sig('forma.pdf', 4), '%PDF')
  assert.match(sig('forma.dwg', 6), /^AC10\d{2}$/)
  assert.equal((new TextDecoder().decode(files['forma.svg']).match(/<polygon/g) || []).length, 5)
  assert.equal(JSON.parse(new TextDecoder().decode(files['forma.json'])).p.copies, 5)
  await page.keyboard.press('Escape')
  await page.reload({ waitUntil: 'networkidle' })
  await check('Genişlik', '360')
  await click('Projelerim')
  await click('Yeni proje')
  assert.ok((await page.locator('.project-name').innerText()).includes('Yeni Parça'))
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Parça ayarları')
  await click('Metin')
  await input('Parça tarifi').fill('300x200x25 mm tepsi')
  await click('Modeli oluştur')
  await page.getByText('Üretim raporu', { exact: true }).last().click()
  await page.getByText('PDF indir').waitFor()
  if (staticSite) {
    const base = new URL(page.url()).pathname
    for (const file of [
      'forma.svg',
      'dwg/dxf2dwg.wasm',
      'fonts/NotoSans-Regular.ttf',
      'fonts/NotoSans-Bold.ttf',
    ]) {
      assert.ok(visited.has(base + file), base + file + ' was not loaded')
    }
    assert.equal(sig('forma.dwg', 6), 'AC1018')
  }
  assert.deepEqual(errors, [])
  console.log('Browser flows OK · WebGL, parameters, undo, text, sketch, photo, ZIP, projects, mobile')
} finally {
  await browser.close()
}
