import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { createHash, createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import { inflateRawSync, deflateRawSync } from 'node:zlib'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { unzipSync, zipSync } from 'fflate'

const open = 'Sejong1234', write = '수정12345', sample = 'ABC 12345 비공개 문항'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(7000)
  const errors = []
  p.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
  await p.goto(new URL('./dist/세종.html', import.meta.url).href)
  const click = s => p.locator(s).first().click()
  const menu = async (name, item) => {
    await click('#menus [data-act="' + name + '"]')
    await click('#popup [data-act="' + item + '"]')
  }
  const configure = () => menu('보안', 'passwords')
  const yes = () => click('#actions [value=yes]')
  const password = async value => {
    await p.fill('#credential', value)
    await yes()
  }
  const save = async () => {
    const [download] = await Promise.all([p.waitForEvent('download'), click('#quick [data-act=save]')])
    return readFileSync(await download.path())
  }
  const load = buffer => p.locator('#file').setInputFiles({ name:'sample.hwpx', mimeType:'application/hwp+zip', buffer })
  const editor = p.locator('#editor')
  const tabs = p.getByRole('tab')
  await click('#quick [data-act=new]')
  await p.keyboard.insertText(sample)
  await configure()
  await p.fill('#openKey', open)
  assert.equal(await p.isDisabled('#actions [value=yes]'), true)
  await p.fill('#openAgain', open)
  await p.fill('#writeKey', write)
  await p.fill('#writeAgain', write)
  await yes()
  await p.waitForFunction(() => document.title.startsWith('*') && document.querySelector('#toast')?.textContent.includes('암호 설정'))
  const protectedDoc = await save()
  const files = unzipSync(protectedDoc)
  assert(!Object.keys(files).some(path => path.startsWith('Preview/')))
  assert(!Object.values(files).some(data => Buffer.from(data).includes(sample)))
  const xml = Buffer.from(files['META-INF/manifest.xml']).toString()
  const digest = data => createHash('sha256').update(data).digest()
  const decoded = {}
  // Independent verification with Node/OpenSSL, no production crypto helpers.
  for (const [entry] of xml.matchAll(/<odf:file-entry .*?<\/odf:file-entry>/gs)) {
    const attr = name => entry.match(new RegExp(' ' + name + '="([^"]+)"'))[1]
    const b64 = name => Buffer.from(attr(name), 'base64')
    const path = attr('full-path')
    const key = pbkdf2Sync(digest(open), b64('salt'), +attr('iteration-count'), 32, 'sha1')
    const decipher = createDecipheriv('aes-256-cbc', key, b64('initialisation-vector'))
    decipher.setAutoPadding(false)
    const raw = inflateRawSync(Buffer.concat([decipher.update(files[path]), decipher.final()]))
    assert.equal(raw.length, +attr('size'))
    assert.deepEqual(digest(raw.subarray(0, 1024)), b64('checksum'))
    decoded[path] = raw.toString()
  }
  assert(decoded['Contents/section0.xml'].includes(sample))
  assert(decoded['Contents/header.xml'].includes('charPr'))
  const item = name => decoded['settings.xml'].match(new RegExp('name="' + name + '"[^>]*>([^<]+)<'))[1]
  assert.equal(pbkdf2Sync(write, Buffer.from(item('salt'), 'base64'), +item('iteration-count'), 16, 'sha1').toString('base64'), item('hash'))
  const again = unzipSync(await save())
  assert.notDeepEqual(again['Contents/section0.xml'], files['Contents/section0.xml'])
  console.log('OpenSSL verified package and password verifier')
  if (process.env.SEJONG_FIXTURES) {
    mkdirSync('dist/security-qa', {recursive:true})
    writeFileSync('dist/security-qa/both.hwpx', protectedDoc)
  }
  await click('#quick [data-act=new]')
  await load(protectedDoc)
  await password('wrong')
  await p.waitForSelector('dialog[open] [role=alert]')
  assert.equal(await tabs.count(), 3)
  assert.equal((await editor.innerText()).trim(), '')
  await password(open)
  await p.waitForSelector('dialog[open] [role=alert]')
  await password('wrong')
  await p.getByText('쓰기 암호가 일치하지 않습니다.').waitFor()
  await click('#actions [value=cancel]')
  await p.waitForSelector('#editor[contenteditable=false]')
  assert.equal((await editor.innerText()).trim(), sample)
  let downloads = 0
  p.on('download', () => downloads++)
  assert.equal(await p.locator('#quick [data-act=save]').isVisible(),false)
  await p.keyboard.press('Control+s')
  await p.keyboard.press('Control+Shift+s')
  assert.equal(await p.locator('dialog[open]').count(), 0)
  await tabs.nth(2).click()
  await tabs.nth(3).click()
  await click('#mode button')
  await click('#popup [data-act=edit]')
  assert.equal(downloads, 0)
  await password(write)
  await p.waitForSelector('#editor[contenteditable=true]')
  const resaved = unzipSync(await save())
  assert(Buffer.from(resaved['META-INF/manifest.xml']).includes('encryption-data'))
  await configure()
  await click('#openClear')
  await yes()
  const onlyWrite = await save()
  assert(Buffer.from(unzipSync(onlyWrite)['settings.xml']).includes('ModifyPasswordInfo'))
  await load(onlyWrite)
  await password(write)
  await tabs.nth(4).waitFor()
  await configure()
  await click('#writeClear')
  await yes()
  const plain = await save()
  assert(!Buffer.from(unzipSync(plain)['settings.xml']).includes('ModifyPasswordInfo'))
  await load(plain)
  await tabs.nth(5).waitFor()
  assert.equal((await editor.innerText()).trim(), sample)
  await configure()
  await p.fill('#openKey', open)
  await p.fill('#openAgain', open)
  await yes()
  await p.waitForFunction(() => document.title.startsWith('*'))
  const onlyOpen = await save()
  if (process.env.SEJONG_FIXTURES) {
    writeFileSync('dist/security-qa/open.hwpx', onlyOpen)
    writeFileSync('dist/security-qa/write.hwpx', onlyWrite)
    writeFileSync('dist/security-qa/plain.hwpx', plain)
  }
  await load(onlyOpen)
  await password(open)
  await tabs.nth(6).waitFor()
  assert.equal((await editor.innerText()).trim(), sample)
  files['Contents/header.xml'][0] ^= 1
  await load(Buffer.from(zipSync(files)))
  await password(open)
  await p.waitForSelector('dialog[open] [role=alert]')
  await click('#actions [value=cancel]')
  assert.equal(await tabs.count(), 7)

  // Exercise the reader with freshly encrypted OpenSSL / zlib entries.
  const external = unzipSync(plain)
  const xmlParts = []
  const outsidePassword = '테스트 1234!'
  for (const path of Object.keys(decoded)) {
    const bytes = Buffer.from(external[path])
    const salt = randomBytes(16), iv = randomBytes(16)
    const key = pbkdf2Sync(digest(outsidePassword), salt, 1024, 32, 'sha1')
    const cipher = createCipheriv('aes-256-cbc', key, iv)
    cipher.setAutoPadding(false)
    const stream = deflateRawSync(bytes)
    const aligned = Buffer.alloc(Math.ceil(stream.length / 16) * 16)
    stream.copy(aligned)
    external[path] = [Buffer.concat([cipher.update(aligned), cipher.final()]), { level: 0 }]
    const odf = 'urn:oasis:names:tc:opendocument:xmlns:manifest:1.0#'
    xmlParts.push('<odf:file-entry full-path="' + path + '" size="' + bytes.length + '" media-type="application/xml">' +
      '<odf:encryption-data checksum-type="' + odf + 'sha256-1k" checksum="' + digest(bytes.subarray(0,1024)).toString('base64') + '">' +
      '<odf:algorithm algorithm-name="http://www.w3.org/2001/04/xmlenc#aes256-cbc" initialisation-vector="' + iv.toString('base64') + '"/>' +
      '<odf:key-derivation key-derivation-name="' + odf + 'pbkdf2" key-size="32" iteration-count="1024" salt="' + salt.toString('base64') + '"/>' +
      '<odf:start-key-generation start-key-generation-name="http://www.w3.org/2000/09/xmldsig#sha256" key-size="32"/>' +
      '</odf:encryption-data></odf:file-entry>')
  }
  external['META-INF/manifest.xml'] = Buffer.from('<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">' +
    xmlParts.join('') + '</odf:manifest>')
  for (const path of Object.keys(external)) if (path.startsWith('Preview/')) delete external[path]
  await load(Buffer.from(zipSync(external)))
  await password(outsidePassword)
  await tabs.nth(7).waitFor()
  assert.equal((await editor.innerText()).trim(), sample)

  // Synthetic field boundaries only. This is not a Hancom interoperability fixture.
  const masked = unzipSync(plain)
  const path = 'Contents/section0.xml'
  masked[path] = Buffer.from(Buffer.from(masked[path]).toString().replace(sample,
    'ABC </hp:t><hp:ctrl><hp:fieldBegin type="PRIVATE_INFO" id="23"/></hp:ctrl>' +
    '<hp:t>hidden</hp:t><hp:ctrl><hp:fieldEnd beginIDRef="23"/></hp:ctrl><hp:t> END'))
  await load(Buffer.from(zipSync(masked)))
  await tabs.nth(8).waitFor()
  assert.equal((await editor.innerText()).trim(), 'ABC ***** END')
  await click('#mode button')
  await click('#popup [data-act=edit]')
  assert.equal(await editor.getAttribute('contenteditable'), 'false')
  console.log('Independent OpenSSL import and synthetic PRIVATE_INFO read-only test OK')
  const unknown = unzipSync(onlyWrite)
  unknown['settings.xml'] = Buffer.from(Buffer.from(unknown['settings.xml']).toString().replace('PBKDF2','unknown'))
  await load(Buffer.from(zipSync(unknown)))
  await tabs.nth(9).waitFor()
  await click('#mode button')
  await click('#popup [data-act=edit]')
  assert.equal(await editor.getAttribute('contenteditable'), 'false')
  assert.equal((await editor.innerText()).trim(), sample)

  // Optional manual interoperability run. Generate synthetic files with SEJONG_FIXTURES=1.
  // In Hangul open each, append HANCOM-OK and save as hancom-<name>.hwpx with both
  // original settings preserved. Require actual round trips, never substitute local outputs.
  if (process.argv.includes('--hancom')) {
    for (const kind of ['open', 'write', 'both']) {
      const count = await tabs.count()
      await load(readFileSync('dist/security-qa/hancom-' + kind + '.hwpx'))
      if (kind !== 'write') {
        await p.locator('dialog[open] h2').filter({hasText:'열기 암호'}).waitFor()
        await password(open)
      }
      if (kind !== 'open') {
        await p.locator('dialog[open] h2').filter({hasText:'쓰기 암호'}).waitFor()
        await password(write)
      }
      await tabs.nth(count).waitFor()
      assert.equal(await editor.getAttribute('contenteditable'), 'true')
      assert((await editor.innerText()).includes(sample))
      assert((await editor.innerText()).includes('HANCOM-OK'))
      console.log('Hancom round trip OK', kind)
    }
  }
  assert.deepEqual(errors, [])
  console.log('Open, write, combined, read-only, retry, tabs, removal, resave, bad file OK')
} finally {
  await browser.close()
}
