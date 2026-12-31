import { chromium } from 'playwright-core'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}})
  const errors = []
  page.on('pageerror',e=>{errors.push(e.message); console.error(e)})
  page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(7000)
  const dist = new URL('./dist/', import.meta.url)
  await page.goto(new URL(existsSync(new URL('세종.html',dist)) ? '세종.html' : '세종대왕.html',dist).href)
  const click = key => page.locator('[data-act="'+key+'"]').first().click()
  const cells = page.locator('#editor td'), drawer = page.locator('#cellInspector')
  const press = key => page.keyboard.press(key)
  const box = () => page.locator('#paper').boundingBox()
  const save = async name => {
    const download = page.waitForEvent('download')
    await click('save')
    const path = fileURLToPath(new URL(name+'.hwpx',dist))
    await (await download).saveAs(path)
    const files = unzipSync(readFileSync(path))
    const xml = strFromU8(files['Contents/header.xml'])
    assert.match(xml, /type="DASH" width="0.7 mm" color="#e23621"/)
    assert.doesNotMatch(strFromU8(files['Contents/section0.xml']),/cellFocus|cellInspector|cellOverlay/)
    return path
  }
  const drag = async (start,end,count) => {
    const b = await cells.nth(start).boundingBox()
    const f = await cells.nth(end).boundingBox()
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2)
    await page.mouse.down()
    await page.mouse.move(f.x+f.width/2,f.y+f.height/2,{steps:10})
    const selected = page.locator('#cellOverlay div')
    assert.equal(await selected.count(),count)
    await page.mouse.up()
    await drawer.waitFor()
    assert.equal(await selected.count(),count)
    assert.equal(await page.locator('.cellFocus').count(),1)
    const dot = await page.locator('.cellFocus').boundingBox()
    assert.ok(Math.abs(dot.x-f.x)<1 && Math.abs(dot.y-f.y)<1)
    assert.ok(await page.evaluate(()=>getSelection().isCollapsed))
  }
  await click('new')
  await click('table')
  await page.click('#actions [value=yes]')
  await cells.first().waitFor()
  const before = await box()
  await drag(0,5,4)
  assert.deepEqual(await box(),before)
  await page.screenshot({path:fileURLToPath(new URL('selected.png',dist))})
  await page.selectOption('#edgeStyle','DASH')
  await page.selectOption('#edgeWidth','0.7 mm')
  await page.fill('#edgeColor','#e23621')
  await page.fill('#cellColor','#b8dbff')
  await page.click('#cellInspector .done')
  assert.equal(await drawer.isVisible(),false)
  const check = async () => {
    for (const i of [0,1,4,5]) {
      const result = await cells.nth(i).evaluate(td=>[td.style.borderTopStyle,td.style.borderTopColor,td.style.backgroundColor])
      assert.deepEqual(result,['dashed','rgb(226, 54, 33)','rgb(184, 219, 255)'])
    }
    assert.equal(await cells.nth(11).evaluate(td=>getComputedStyle(td).backgroundColor),'rgba(0, 0, 0, 0)')
  }
  await check()
  await page.screenshot({path:fileURLToPath(new URL('styled.png',dist))})
  const file = await save('cells')
  await page.setInputFiles('#file',file)
  await page.waitForSelector('#editor td[data-ref]')
  await check()
  await drag(5,0,4)
  await page.selectOption('#edgeScope','outside')
  await page.selectOption('#edgeStyle','DOUBLE_SLIM')
  await page.click('#cellInspector [aria-label="채우기 없음"]')
  await press('Escape')
  assert.equal(await drawer.isVisible(),false)
  const edited = await save('cells-edited')
  await page.setInputFiles('#file',edited)
  await page.waitForFunction(()=>document.querySelector('#filename').innerText.includes('cells-edited'))
  const borders = await cells.first().evaluate(td=>[td.style.borderTopStyle,td.style.borderRightStyle,td.style.backgroundColor])
  assert.deepEqual(borders,['double','dashed',''])
  await cells.first().click()
  assert.equal(await drawer.isVisible(),false)
  await press('F5')
  await drawer.waitFor()
  await page.emulateMedia({media:'print'})
  assert.equal(await drawer.isVisible(),false)
  assert.equal(await page.locator('#cellOverlay').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Cell drag, floating inspector and HWPX round trip PASS')
} finally {
  await browser.close()
}
