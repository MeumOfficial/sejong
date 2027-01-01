import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate'
import { readFile, mkdir } from 'node:fs/promises'

const dir = 'dist/margin-qa'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
try {
  const p = await browser.newPage()
  p.on('pageerror', e => console.error(e))
  p.setDefaultTimeout(12000)
  await p.goto(new URL('./dist/세종.html', import.meta.url).href)
  const save = async (name) => {
    const download = p.waitForEvent('download')
    await p.locator('#quick [data-act=save]').click()
    if (await p.locator('dialog').isVisible()) throw Error(await p.innerText('dialog'))
    const path = dir + '/' + name + '.hwpx'
    await (await download).saveAs(path)
    return unzipSync(await readFile(path))
  }
  const check = async (values) => {
    await p.keyboard.press('F7')
    for (const [id, value] of Object.entries(values)) assert.equal(await p.inputValue('#' + id), String(value), id)
    await p.locator('#actions [value=cancel]').click()
    await p.locator('#editor').focus()
  }
  const defaults = { stock:'A4', orientation:'portrait', pw:210, ph:297, top:15, bottom:15, head:10, foot:10, left:20, right:20, gutter:0 }
  const key = 'Contents/section0.xml'
  const margin = (files) => strFromU8(files[key]).match(/<hp:pagePr\b[^>]*>.*?<hp:margin\b[^>]*>/s)[0]
  await p.keyboard.press('Alt+n')
  await check(defaults)
  await p.keyboard.insertText('기본 여백')
  const blank = await save('blank')
  const tag = margin(blank)
  for (const [key, mm] of Object.entries({width:210,height:297,top:15,bottom:15,header:10,footer:10,left:20,right:20,gutter:0}))
    assert.ok(tag.includes(key + '="' + Math.round(mm * 7200 / 25.4) + '"'), key + ' ' + tag)
  const open = async (name, files) => {
    await p.setInputFiles('#file', {name, mimeType:'application/hwp+zip', buffer:Buffer.from(zipSync(files))})
    await p.waitForFunction((name) => document.querySelector('#filename').innerText === name, name)
  }
  await open('다시열기.hwpx', blank)
  await check(defaults)
  const old = unzipSync(await readFile('Skeleton.hwpx'))
  old[key] = strToU8(strFromU8(old[key]).replace('gutter="0"', 'gutter="850"'))
  await open('기존양식.hwpx', old)
  await check({left:30,right:30,top:20,bottom:15,head:15,foot:15,gutter:3})
  await p.keyboard.insertText('기존 문서 수정')
  assert.equal(margin(await save('old')), margin(old))
  await p.keyboard.press('Alt+n')
  await check(defaults)
  console.log('PASS: A4 margins, HWPX round trip and untouched original margins including gutter')
} finally {
  await browser.close()
}
