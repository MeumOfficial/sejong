import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFile, mkdir } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import assert from 'node:assert/strict'

// jsQR is a test-only decoder. NODE_PATH can point to an existing installation.
const scan = createRequire(import.meta.url)('jsqr')
const dir = 'dist/qr-qa'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' })
  const errors = [], network = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()) })
  await page.context().setOffline(true)
  await page.goto(new URL('./dist/세종.html', import.meta.url).href)
  const click = (id) => page.locator('[data-act="' + id + '"]').first().click()
  const url = 'https://example.org/exhibit/세종?room=25&theme=blue#next'
  const expected = new URL(url).href
  const png = async (data, label, target = expected) => {
    const [w, h, encoded] = await page.evaluate(async (encoded) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + encoded
      await image.decode()
      const canvas = document.createElement('canvas')
      const w = canvas.width = image.naturalWidth, h = canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const pixels = ctx.getImageData(0, 0, w, h).data
      let raw = ''
      for (let i=0; i<pixels.length; i+=16384) raw += String.fromCharCode(...pixels.subarray(i,i+16384))
      return [w, h, btoa(raw)]
    }, Buffer.from(data).toString('base64'))
    const decoded = scan(new Uint8ClampedArray(Buffer.from(encoded,'base64')),w,h)
    assert.equal(decoded?.data, target, label)
    console.log('Scanned',label,w,h)
  }
  const snap = async (name) => png(await page.locator('#editor img').first().screenshot({
    path: dir + '/' + name + '.png',
  }), name)
  const save = async (name) => {
    const file = dir + '/' + name + '.hwpx'
    const download = page.waitForEvent('download')
    await click('save')
    await (await download).saveAs(file)
    const zip = unzipSync(await readFile(file))
    const xml = strFromU8(zip['Contents/section0.xml'])
    const manifest = strFromU8(zip['Contents/content.hpf'])
    const id = xml.match(/<hc:img [^>]*binaryItemIDRef="([^"]+)"/)[1]
    assert.ok(manifest.includes('id="' + id + '" href="BinData/' + id + '.png"'))
    await png(zip['BinData/' + id + '.png'],name + ' HWPX')
    return file
  }
  await click('new')
  await page.keyboard.insertText('앞뒤')
  await page.keyboard.press('ArrowLeft')
  await click('입력')
  await page.locator('#popup [data-act=qr]').click()
  await page.fill('#qrLink','javascript:invalid')
  assert.ok(await page.locator('#actions [value=yes]').isDisabled())
  await page.fill('#qrLink',url)
  await page.locator('#qrPreview img').waitFor()
  await page.locator('#actions [value=yes]').click()
  await snap('inserted')
  assert.equal(await page.locator('#editor img').evaluate(img=>img.previousSibling.textContent),'앞')
  await page.keyboard.press('Control+z')
  assert.equal(await page.locator('#editor img').count(),0)
  await page.keyboard.press('Control+Shift+z')
  await click('settings')
  await click('paperView')
  await snap('dark-paper')
  const file = await save('inserted')
  await page.setInputFiles('#file',file)
  await page.waitForFunction(()=>document.querySelector('#filename').innerText==='inserted.hwpx')
  await snap('reopened')
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' 수정')
  await save('resaved')
  await page.emulateMedia({media:'print'})
  await snap('print')
  const pdf = dir + '/printed.pdf'
  await page.pdf({path:pdf, printBackground:true, preferCSSPageSize:true})
  execFileSync('pdftoppm',['-png','-r','120','-singlefile',pdf,dir+'/raster'])
  await png(await readFile(dir+'/raster.png'),'PDF full page at 120 dpi')
  assert.deepEqual(network,[])
  assert.deepEqual(errors,[])
  console.log('QR PASS, no network requests')
} finally {
  await browser.close()
}
