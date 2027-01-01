
import {chromium} from 'playwright-core'
import {unzipSync,strFromU8} from 'fflate'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dir='dist/theme-qa'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const url=pathToFileURL(resolve('dist/세종.html')).href
const errors=[]
async function check(page,mode) {
 const m=await page.evaluate(()=>{
  const style=s=>getComputedStyle(document.querySelector(s))
  return {mode:document.documentElement.dataset.theme,scheme:style('html').colorScheme,nav:style('nav').backgroundColor,bar:style('#bar').backgroundColor,paper:style('#paper').filter,editorColor:style('#editor').color,tableColor:style('#editor table').color}
 })
 assert.equal(m.mode,mode)
 assert.equal(m.scheme,mode)
 if(mode==='light'){
  assert.equal(m.nav,'rgb(255, 255, 255)');assert.equal(m.bar,'rgb(255, 255, 255)');assert.equal(m.paper,'none')
 }else{
  assert.equal(m.nav,'rgb(30, 30, 30)');assert.equal(m.bar,'rgb(30, 30, 30)');assert.equal(m.paper,'none')
 }
 return m
}
const pick=async(page,mode)=>{await page.locator('[data-act=settings]').click();await page.locator('[data-act='+mode+']').click();await page.waitForTimeout(80)}
const save=async(page,name)=>{const download=page.waitForEvent('download');await page.locator('[data-act=save]').first().click();await (await download).saveAs(dir+'/'+name+'.hwpx');return unzipSync(new Uint8Array(await readFile(dir+'/'+name+'.hwpx')))}
try{
 const darkContext=await browser.newContext({colorScheme:'dark',viewport:{width:1440,height:940},acceptDownloads:true})
 const page=await darkContext.newPage();page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url);await page.locator('#editor table').first().waitFor()
 const d=await check(page,'dark')
 const css=(selector,key)=>page.locator(selector).first().evaluate((el,k)=>getComputedStyle(el)[k],key)
 assert.equal(await css('.sheet','backgroundColor'),'rgb(255, 255, 255)')
 assert.equal(await css('#editor','webkitTextFillColor'),'rgb(0, 0, 0)')
 await page.screenshot({path:dir+'/01-system-dark.png'})
 const before=await page.locator('#editor').innerHTML()
 await page.evaluate(()=>{window.qaNow=Date.now;Date.now=()=>1798722000000})
 const dark=await save(page,'dark')
 await pick(page,'paperView')
 assert.equal(await css('.sheet','backgroundColor'),'rgb(37, 38, 40)')
 assert.equal(await css('#editor','webkitTextFillColor'),'rgb(237, 237, 237)')
 assert.equal(await css('#editor td','webkitTextFillColor'),'rgb(32, 61, 97)')
 assert.equal(await page.locator('#editor').innerHTML(),before)
 const night=await save(page,'night')
 await page.screenshot({path:dir+'/04-dark-paper.png'})
 await page.evaluate(()=>{Date.now=window.qaNow})
 await pick(page,'light')
 const l=await check(page,'light')
 assert.equal(d.editorColor,l.editorColor);assert.equal(d.tableColor,l.tableColor)
 assert.equal(await page.locator('#editor').innerHTML(),before)
 await page.locator('#toast').waitFor({state:'hidden',timeout:5000})
 await page.screenshot({path:dir+'/02-light-on-dark-system.png'})
 await page.evaluate(()=>{window.qaNow=Date.now;Date.now=()=>1798722000000})
 const light=await save(page,'light')
 await page.evaluate(()=>{Date.now=window.qaNow})
 for(const name of ['Contents/header.xml','Contents/section0.xml']){
   assert.ok(dark[name]&&light[name]);assert.equal(strFromU8(dark[name]),strFromU8(light[name]),name+' differs between themes')
   assert.equal(strFromU8(night[name]),strFromU8(light[name]),name+' differs with dark paper')
 }
 await page.reload();await page.locator('#editor table').first().waitFor();await check(page,'light')
 await pick(page,'dark');await check(page,'dark')
 assert.equal(await css('.sheet','backgroundColor'),'rgb(37, 38, 40)')
 await page.evaluate(()=>{
  const im=document.createElement('img')
  im.id='theme-qa-image';im.src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="12" height="12"%3E%3Crect width="12" height="12" fill="red"/%3E%3C/svg%3E'
  document.querySelector('#editor').append(im)
  im.insertAdjacentHTML('afterend','<p id="checks"><span style="color:#00ff00">green</span><span style="color:#180023">violet</span><span style="background:#fff200;color:black">yellow</span></p>')
  document.querySelector('#editor').dispatchEvent(new Event('input'))
 })
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#checks span')).webkitTextFillColor==='rgb(0, 255, 0)')
 assert.equal(await css('#theme-qa-image','filter'),'none')
 const fg=await css('#checks span:nth-child(2)','webkitTextFillColor')
 const lum=s=>s.match(/\d+/g).reduce((a,x,i)=>a+[.2126,.7152,.0722][i]*(x/255<=.04045?x/3294.6:((x/255+.055)/1.055)**2.4),0)
 assert.ok((lum(fg)+.05)/(lum(await css('.sheet','backgroundColor'))+.05)>=4.5)
 assert.equal(await css('#checks span:last-child','webkitTextFillColor'),'rgb(0, 0, 0)')
 await page.emulateMedia({media:'print'})
 assert.equal(await page.locator('#paper').evaluate(el=>getComputedStyle(el).filter),'none')
 assert.equal(await page.locator('#theme-qa-image').evaluate(el=>getComputedStyle(el).filter),'none')
 assert.equal(await css('#checks span:nth-child(2)','webkitTextFillColor'),'rgb(24, 0, 35)')
 await page.pdf({path:dir+'/print-from-dark.pdf',printBackground:true})
 await page.emulateMedia({media:'screen'})
 await pick(page,'paperView')
 await page.emulateMedia({media:'print'})
 await page.pdf({path:dir+'/print-from-white.pdf',printBackground:true})
 for(const name of ['dark','white']){
   execFileSync('pdftoppm',['-r','96','-png',dir+'/print-from-'+name+'.pdf',dir+'/'+name+'-page'])
 }
 const fromDark=await readFile(dir+'/dark-page-1.png'), fromWhite=await readFile(dir+'/white-page-1.png')
 assert.ok(fromDark.equals(fromWhite),'PDF page colors differ across paper modes')
 await page.emulateMedia({media:'screen'})
 await pick(page,'paperView')
 await page.evaluate(()=>{document.querySelector('#checks').remove();document.querySelector('#theme-qa-image').remove()})
 await page.emulateMedia({media:'screen',colorScheme:'light'})
 await check(page,'dark') // explicitly selected dark survives system light
 await pick(page,'paperView')
 assert.equal(await css('.sheet','backgroundColor'),'rgb(255, 255, 255)')
 await pick(page,'system')
 await check(page,'light')
 await page.emulateMedia({colorScheme:'dark'})
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');await check(page,'dark')
 await page.reload();await page.locator('#editor table').first().waitFor();await check(page,'dark')
 await page.locator('[data-act=도움말]').click();await page.locator('[data-act=about]').click()
 assert.match(await page.locator('dialog').innerText(),/개발자: NEWEASTART Co\./)
 await page.screenshot({path:dir+'/03-developer.png'})
 await darkContext.close()
 const lightContext=await browser.newContext({colorScheme:'light',viewport:{width:1440,height:940}})
 const other=await lightContext.newPage();await other.goto(url);await other.locator('#editor table').first().waitFor()
 await check(other,'light');await lightContext.close()
 assert.equal(errors.length,0,errors.join(';'))
 console.log('PASS: system and manual themes, optional paper, contrast, images, identical PDF raster and HWPX XML.')
}finally{await browser.close()}

