import { chromium } from 'playwright-core'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
try {
  const page = await b.newPage({ viewport: { width: 1360, height: 925 }, acceptDownloads: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('ERROR', e.message)
  })
  page.on('console', (m) => console.log(m.text().slice(0, 230)))
  page.on('dialog', (d) => d.accept())
  page.setDefaultTimeout(3500)
  await page.goto(pathToFileURL(resolve('dist/세종대왕.html')).href)
  const $ = (s) => page.locator(s).first()
  const act = (a) => $('[data-act="' + a + '"]').click()
  const press = (k) => page.keyboard.press(k)
  const field = (id, val) => $('#' + id).fill(String(val))
  const ok = async () => {
    await $('#actions button:last-child').click()
    await page.waitForTimeout(160)
  }
  const shot = async (name) => page.screenshot({ path: name + '.png' })
  const save = async (name) => {
    const dl = page.waitForEvent('download')
    await act('save')
    await (await dl).saveAs(name + '.hwpx')
  }
  const open = async (name) => {
    await page.setInputFiles('#file', name + '.hwpx')
    await page.waitForFunction(
      (n) => document.querySelector('#filename span').textContent === n + '.hwpx',
      name,
    )
    await page.waitForTimeout(180)
  }
  await act('settings')
  await act('dark')
  assert.equal(await $('html').getAttribute('data-theme'), 'dark')
  await act('파일')
  await act('recent')
  await press('Escape')
  await press('F7')
  await $('#stock').selectOption('A5')
  await $('#orientation').selectOption('landscape')
  await field('left', 18)
  await field('right', 19)
  await field('top', 22)
  await field('bottom', 21)
  await shot('paper-settings')
  await ok()
  await press('Control+n')
  await press('h')
  await field('headerText', '세종대왕 문서 편집기')
  await field('footerText', '기획팀  ·  {쪽}')
  await $('#footerAlign').selectOption('right')
  await ok()
  await page.waitForTimeout(150)
  await shot('sheets')
  console.log('sheets', await page.locator('.sheet').count(), await $('.sheet').boundingBox())
  assert.ok((await page.locator('.sheet').count()) >= 2)
  await save('layout')
  await open('layout')
  assert.equal(await $('.page-header').textContent(), '세종대왕 문서 편집기')
  assert.match(await page.locator('.page-footer').nth(1).textContent(), /2/)
  assert.ok(Math.abs((await $('.sheet').boundingBox()).height - 559) < 2)
  await act('new')
  await page.keyboard.insertText('문단과 글자 모양을 검사합니다.')
  await press('Control+a')
  await press('Alt+t')
  await $('#firstLine').selectOption('out')
  await field('indentValue', 9)
  await field('ml', 18)
  await field('mr', 12)
  await field('mt', 6)
  await field('mb', 15)
  await field('leading', 175)
  await ok()
  await press('Control+a')
  await press('Alt+l')
  await field('pt', 15)
  await field('tracking', 8)
  await field('ratio', 125)
  await field('leading', 185)
  await $('#level').selectOption('super')
  await shot('font-settings')
  await ok()
  console.log('Paragraph', await $('#editor').innerHTML())
  assert.match(await $('#editor').innerHTML(), /125/)
  await press('Control+a')
  await act('hiliteColor')
  await $('#popup [data-value="#ffec46"]').click()
  await page.waitForTimeout(250)
  console.log('highlight', await $('#editor').innerHTML())
  await save('typeset')
  await open('typeset')
  const inner = await $('#editor').innerHTML()
  console.log(inner)
  for (const s of [
    '-9pt',
    '18pt',
    '12pt',
    '6pt',
    '15pt',
    '1.85',
    'super',
    '125',
    '0.08em',
    'background-color',
  ])
    assert.ok(inner.includes(s), s)
  await shot('highlight')
  await press('Control+a')
  await press('Alt+l')
  await $('#level').selectOption('sub')
  await field('ratio', 85)
  await ok()
  await save('subscript')
  await open('subscript')
  assert.match(await $('#editor').innerHTML(), /vertical-align: sub/)
  assert.match(await $('#editor').innerHTML(), /data-ratio="85"/)
  await open('layout')
  await press('Control+n')
  await press('h')
  await field('headerText', '')
  await field('footerText', '')
  await ok()
  await save('storyRemoved')
  await open('storyRemoved')
  assert.equal(await $('.page-header').textContent(), '')
  assert.equal(await $('.page-footer').textContent(), '')

  await act('new')
  await page.keyboard.insertText('첫 번째 쪽 본문')
  await press('Control+Enter')
  await page.keyboard.insertText('둘째 쪽으로 넘긴 내용')
  await page.waitForTimeout(300)
  console.log('manual', await $('#editor').innerHTML())
  assert.equal(await page.locator('.sheet').count(), 2)
  assert.match(await $('#editor .pageBreak').textContent(), /둘째/)
  await save('manual')
  await open('manual')
  assert.match(await $('#editor .pageBreak').textContent(), /둘째/)
  assert.equal(await page.locator('.sheet').count(), 2)
  await act('new')
  await page.keyboard.insertText('이 글은 여러 쪽에 걸쳐 이어지는 아주 긴 문단입니다. '.repeat(450))
  await page.waitForTimeout(550)
  const report = async () =>
    page.evaluate(() => {
      const sheets = [...document.querySelectorAll('.sheet')].map((s) => s.getBoundingClientRect())
      const r = document.createRange()
      r.selectNodeContents(document.getElementById('editor'))
      const lines = [...r.getClientRects()].filter((box) => box.height > 0 && box.height < 60)
      const misses = lines.filter(
        (l) => !sheets.some((s) => l.top >= s.top + 63 && l.bottom <= s.bottom - 63),
      )
      return [
        sheets.length,
        lines.length,
        misses.length,
        misses.slice(0, 3).map((l) => [l.top, l.bottom]),
        sheets.slice(-1)[0].bottom,
      ]
    })
  let a = await report()
  console.log('long', a)
  await page.evaluate(() => (document.querySelector('#scroll').scrollTop = 760))
  await page.waitForTimeout(100)
  await shot('long')
  assert.ok(a[0] >= 3)
  assert.equal(a[2], 0)
  await page.reload()
  await act('settings')
  await act('light')
  await act('new')
  await page.keyboard.insertText(
    Array.from({ length: 155 }, (_, i) => i + 1 + '번째 문단입니다.').join('\n'),
  )
  await page.waitForTimeout(350)
  a = await report()
  console.log('many paragraphs', a)
  assert.ok(a[0] >= 3)
  assert.equal(a[2], 0)
  assert.deepEqual(errors, [])
  console.log('LAYOUT PASS')
} finally {
  await b.close()
}
