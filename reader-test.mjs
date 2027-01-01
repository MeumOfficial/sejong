import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const dist = new URL('./dist/', import.meta.url)
const folder = fileURLToPath(new URL('reader-qa/',dist))
mkdirSync(folder,{recursive:true})
const url = new URL(existsSync(new URL('세종.html',dist)) ? '세종.html' : '세종대왕.html',dist)
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1360,height:830}, reducedMotion:'no-preference'})
  const errors = []
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.setDefaultTimeout(7000)
  await page.goto(url.href)
  const locate = s => page.locator(s).first()
  const visible = s => locate(s).isVisible()
  const click = s => locate(s).click()
  const mode = async name => {
    await click('#mode button')
    await click('#popup [data-act='+name+']')
  }
  const at = n => page.waitForFunction(n=> {
    const html = document.documentElement
    return !html.dataset.turn && document.querySelector('#turnControls output').value === n+' / 4 쪽'
  },n)
  const press = key => page.keyboard.press(key)
  const print = async name => {
    await page.pdf({path:folder+name+'.pdf',preferCSSPageSize:true,printBackground:true})
    if (process.env.READER_PDF_TEST) {
      execFileSync('pdftoppm',['-r','72','-png',folder+name+'.pdf',folder+name])
      const pages = readdirSync(folder).filter(f=>f.startsWith(name+'-') && f.endsWith('.png'))
      assert.equal(pages.length,4)
      return pages.sort().map(f=>readFileSync(folder+f))
    }
  }
  await mode('read')
  assert.equal(await visible('#turned'),false)
  assert.equal(await visible('#remaining'),false)
  assert.equal(await locate('#turnNext').isDisabled(),true)
  await mode('edit')
  await page.evaluate(()=>{
    const ed = document.querySelector('#editor')
    for (let i=2;i<=4;i++) {
      const title = document.createElement('p')
      title.className='pageBreak'
      title.innerHTML='<strong style="font-size:20pt">제'+i+'장 · 전시 일정 안내</strong>'
      ed.append(title,ed.querySelector('table').cloneNode(true))
    }
    ed.dispatchEvent(new Event('input'))
  })
  await page.waitForSelector('#sheets .sheet:nth-child(4)')
  const markup = await locate('#editor').innerHTML()
  const before = await print('edit')
  await mode('read')
  await at(1)
  for (const s of ['#bar','#horizontal','#vertical','#menus','#dock','.sheet .corner'])
    assert.equal(await visible(s),false,s)
  assert.equal(await locate('#editor').getAttribute('contenteditable'),'false')
  assert.equal(await locate('#remaining').getAttribute('data-count'),'남은 종이 3장')
  assert.equal(await locate('#turned').isVisible(),false)
  const first = await locate('#desk').boundingBox()
  assert.ok(Math.abs(first.x+first.width/2-680)<1)
  await page.mouse.move(first.x+first.width+4,first.y+100)
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#book'),'::after').content),'"남은 종이 3장"')
  await page.mouse.down()
  await page.mouse.up()
  await at(2)
  const left = await locate('#turned').boundingBox()
  const right = await locate('#desk').boundingBox()
  assert.ok(Math.abs(left.x+left.width+2-right.x)<1)
  assert.equal(await locate('#turned').innerText(),'')
  const title = await locate('#editor .pageBreak').boundingBox()
  assert.ok(title.y > right.y && title.y < right.y+right.height/3)
  await page.screenshot({path:folder+'spread.png'})
  const after = await print('read')
  if (before) assert.ok(before.every((data,i)=>data.equals(after[i])),'PDF raster changed')
  await click('#turned')
  await at(1)
  await press('ArrowRight')
  await at(2)
  await press('PageDown')
  await at(3)
  await click('#turnNext')
  await at(4)
  assert.equal(await visible('#remaining'),false)
  await press('Home')
  await at(1)
  await page.emulateMedia({reducedMotion:'reduce'})
  await press('PageDown')
  await at(2)
  assert.equal(await page.locator('html[data-turn]').count(),0)
  await click('#zoom [data-act=plus]')
  assert.equal(await locate('#zoom [data-act=zoom]').innerText(),'110%')
  if (await visible('#tabs')) {
    await press('Alt+n')
    await page.waitForSelector('#editor[contenteditable=true]')
    await click('#tabs [role=tab]')
    await at(2)
    assert.equal(await locate('#zoom [data-act=zoom]').innerText(),'110%')
  }
  await page.setViewportSize({width:420,height:720})
  await click('#zoom [data-act=minus]')
  const narrow = await locate('#desk').boundingBox()
  assert.ok(narrow.x >= 0 && narrow.x+narrow.width<=420)
  assert.equal(await visible('#mode'),true)
  await press('Escape')
  await page.waitForSelector('#editor[contenteditable=true]')
  assert.equal(await visible('#turnControls'),false)
  assert.equal(await visible('.sheet .corner'),true)
  assert.equal(await locate('#editor').innerHTML(),markup)
  assert.deepEqual(errors,[])
  console.log('Reader navigation, layout, print and edit restoration PASS')
} finally {
  await browser.close()
}
