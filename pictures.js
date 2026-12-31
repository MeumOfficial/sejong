import { Crop, Image, Blend, Square, Trash2, Settings2, Undo2, X } from 'lucide'
import { pictureState, paintPicture } from './picture-format.js'

const pxPerMM = 96 / 25.4
const mm = n => +(n / pxPerMM).toFixed(1)
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const actions = {
  properties: ['개체 속성', Settings2], border: ['외곽선', Square], shadow: ['그림자', Blend],
  crop: ['자르기', Crop], reset: ['자르기 취소', Undo2], gray: ['흑백', Image],
  remove: ['삭제', Trash2], close: ['선택 해제', X],
}
function buttons(ids) {
  return ids.split(' ').map(id => {
    const [label, icon] = actions[id]
    const paths = icon.map(([tag, attrs]) => '<' + tag + ' ' +
      Object.entries(attrs).map(([k,v]) => k + '="' + v + '"').join(' ') + '/>').join('')
    return '<button data-picture-action="' + id + '" title="' + label + '">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      paths + '</svg>' + label + '</button>'
  }).join('')
}

export function setupPictures({ ed, paper, tables, modal, dialog, popup, closePop,
  restore, selectRange, changed, toast, zoom, pages }) {
  const $ = s => document.querySelector(s)
  const format = $('#format')
  const toolbar = document.createElement('div')
  toolbar.id = 'pictureTools'
  toolbar.className = 'row'
  toolbar.hidden = true
  const common = 'properties border shadow crop reset gray remove'
  toolbar.innerHTML = '<b>그림</b>' + buttons(common) + '<small></small>' + buttons('close')
  format.after(toolbar)
  const frame = document.createElement('div')
  frame.id = 'pictureFrame'
  frame.hidden = true
  frame.innerHTML = ['nw','n','ne','e','se','s','sw','w'].map(dir =>
    '<i data-dir="' + dir + '" style="left:' + (dir.includes('w') ? 0 : dir.includes('e') ? 100 : 50) +
    '%;top:' + (dir.includes('n') ? 0 : dir.includes('s') ? 100 : 50) + '%;cursor:' + dir + '-resize"></i>'
  ).join('') + '<output></output>'
  paper.append(frame)
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.id = 'pictureFile'
  picker.accept = 'image/png,image/jpeg,image/bmp,image/gif,image/webp'
  picker.hidden = true
  document.body.append(picker)

  let selected, dragging, cropping = false
  const editable = img => ed.isContentEditable && ed.contains(img)
  const measure = img => {
    const box = img.getBoundingClientRect(), origin = paper.getBoundingClientRect(), z = zoom()
    return { x: (box.left-origin.left)/z, y: (box.top-origin.top)/z,
      width: box.width/z, height: box.height/z }
  }
  function position({x,y,width,height}) {
    Object.assign(frame.style, {left:x+'px', top:y+'px', width:width+'px', height:height+'px'})
    const size = mm(width) + ' × ' + mm(height) + ' mm'
    frame.querySelector('output').textContent = size
    toolbar.querySelector('small').textContent = cropping ? '조절점을 안쪽으로 끌어 자르세요' : size
  }
  function clear() {
    selected = dragging = null
    toolbar.hidden = frame.hidden = true
    format.hidden = false
    if ($('#popup [data-picture-action]')) closePop()
  }
  function draw() {
    if (!selected) return
    if (!editable(selected)) return clear()
    if (!dragging) position(measure(selected))
  }
  function select(img, crop = false) {
    if (!editable(img)) return
    closePop()
    tables.clear()
    selected = img
    cropping = crop
    const range = document.createRange()
    range.setStartAfter(img)
    range.collapse(true)
    ed.focus({preventScroll:true})
    selectRange(range)
    frame.hidden = toolbar.hidden = false
    format.hidden = true
    frame.classList.toggle('cut', crop)
    const p = pictureState(img)
    for (const b of toolbar.querySelectorAll('button')) {
      const id = b.dataset.pictureAction
      b.classList.toggle('on', !!p[id] || (id === 'crop' && crop))
      if (id === 'reset') b.hidden = !(p.left || p.right || p.top || p.bottom)
    }
    draw()
  }
  function update(img, patch) {
    if (!editable(img)) return
    paintPicture(img, {...pictureState(img), ...patch})
    select(img)
    changed()
  }
  function limits(img) {
    const box = img.closest('td,p,li') || ed
    const s = getComputedStyle(box)
    const p = pages.page
    return { width: Math.max(8, box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)),
      height: Math.max(8, (p.height-p.top-p.bottom)*pxPerMM - 10) }
  }
  function fit(img, width, height) {
    const cap = limits(img)
    const scale = Math.min(1, cap.width/width, cap.height/height)
    return {width: Math.max(1, width*scale), height: Math.max(1, height*scale)}
  }
  async function insert(file) {
    if (!file || !ed.isContentEditable || dialog.open) return
    if (!picker.accept.split(',').includes(file.type) || !file.size || file.size > 32*1024*1024)
      return toast('32MB 이하의 PNG, JPG, BMP, GIF, WebP 그림을 선택해 주세요.')
    restore()
    const range = getSelection().getRangeAt(0).cloneRange()
    range.collapse(false)
    const anchor = range.startContainer
    const img = document.createElement('img')
    img.alt = '그림'
    try {
      img.src = await new Promise((resolve,reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      await img.decode()
    } catch {
      return toast('그림을 읽을 수 없습니다.')
    }
    if (!editable(anchor) || dialog.open) return
    range.insertNode(img)
    const {naturalWidth:w, naturalHeight:h} = img
    update(img, {...fit(img,w,h), nativeWidth:w, nativeHeight:h})
  }
  picker.onchange = () => insert(picker.files[0])
  ed.addEventListener('paste', e => {
    const file = [...e.clipboardData.files].find(f => f.type.startsWith('image/'))
    if (!file) return
    e.preventDefault()
    e.stopImmediatePropagation()
    insert(file)
  }, true)

  async function properties(img, border) {
    const p = pictureState(img)
    const cap = limits(img)
    const request = modal('그림 개체 속성',
      '<div id="pictureForm"><div class="picSize">' +
      '<label>너비 <input id="picW" type="number" min="0.1" step="0.1" max="'+mm(cap.width)+'" value="'+mm(p.width)+'"> mm</label>' +
      '<label>높이 <input id="picH" type="number" min="0.1" step="0.1" max="'+mm(cap.height)+'" value="'+mm(p.height)+'"> mm</label></div>' +
      '<label><input id="picRatio" type="checkbox" checked>가로세로 비율 유지</label>' +
      '<hr><label><input id="picInline" type="checkbox">글자처럼 취급하기</label>' +
      '<label>본문과의 배치<select id="picLayout"><option value="left">그림 왼쪽 · 본문 오른쪽</option>' +
      '<option value="right">그림 오른쪽 · 본문 왼쪽</option><option value="block">위아래 · 가운데 정렬</option></select></label>' +
      '<hr><label>외곽선 <input type="number" id="picLine" min="0" max="20" step="0.5"> px' +
      '<input aria-label="외곽선 색" type="color" id="picColor"></label>' +
      '<label>투명도<input id="picAlpha" type="range" min="0" max="100"><output></output></label>' +
      '<div class="picSize"><label><input type="checkbox" id="picShadow">그림자 효과</label>' +
      '<label><input id="picGray" type="checkbox">흑백</label></div></div>', '적용', true)
    const w = $('#picW'), h = $('#picH'), inline = $('#picInline'), layout = $('#picLayout')
    const alpha = $('#picAlpha'), line = $('#picLine')
    inline.checked = layout.disabled = p.layout === 'inline'
    if (!inline.checked) layout.value = p.layout
    inline.onchange = () => layout.disabled = inline.checked
    $('#picColor').value = p.color
    line.value = +p.border.toFixed(2)
    $('#picColor').oninput = () => { if (!+line.value) line.value = 1 }
    $('#picGray').checked = p.gray
    $('#picShadow').checked = p.shadow
    alpha.value = p.transparency
    alpha.oninput = () => alpha.nextElementSibling.value = alpha.value + '%'
    alpha.oninput()
    let size = {}
    function resize(field) {
      if (!field.value) return
      const ratio = p.width/p.height
      const keep = $('#picRatio').checked
      const width = Math.max(1, +w.value*pxPerMM), height = Math.max(1, +h.value*pxPerMM)
      size = fit(img, keep && field === h ? height*ratio : width, keep && field === w ? width/ratio : height)
      if (field !== w) w.value = mm(size.width)
      if (field !== h) h.value = mm(size.height)
    }
    w.oninput = () => resize(w)
    h.oninput = () => resize(h)
    if (border) { line.focus(); line.select() }
    if (await request) update(img, {...size, layout: inline.checked ? 'inline' : layout.value,
      border:clamp(+line.value,0,20), color:$('#picColor').value, gray:$('#picGray').checked,
      shadow:$('#picShadow').checked, transparency:+alpha.value})
  }
  function action(id) {
    const img = selected
    if (!editable(img)) return clear()
    closePop()
    const p = pictureState(img)
    if (id === 'close') return clear()
    if (id === 'crop') return select(img, !cropping)
    if (id === 'reset') return update(img, {
      left:0, right:0, top:0, bottom:0,
      ...fit(img,p.width*100/(100-p.left-p.right),p.height*100/(100-p.top-p.bottom)),
    })
    if (id === 'shadow' || id === 'gray') return update(img, {[id]:!p[id]})
    if (id === 'remove') {
      clear()
      img.remove()
      return changed()
    }
    return properties(img, id === 'border')
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-picture-action]')
    if (b) action(b.dataset.pictureAction)
  })
  ed.addEventListener('contextmenu', e => {
    if (!e.target.matches('img') || !editable(e.target)) return
    e.preventDefault()
    select(e.target)
    popup({getBoundingClientRect: () => ({left:e.clientX, bottom:e.clientY})}, buttons(common))
  })
  ed.addEventListener('dblclick', e => {
    if (e.target.matches('img') && editable(e.target)) {
      e.preventDefault()
      e.stopPropagation()
      select(e.target)
      action('properties')
    }
  })
  window.addEventListener('keydown', e => {
    if (!selected || dialog.open || e.isComposing) return
    if (e.ctrlKey || e.metaKey || e.altKey) return clear()
    const id = { Delete:'remove', Backspace:'remove', Escape:'close', Enter:'properties' }[e.key]
    if (id) {
      e.preventDefault()
      e.stopPropagation()
      if (id === 'close' && cropping) select(selected)
      else action(id)
    } else if (e.key !== 'Shift') clear()
  }, true)
  ed.addEventListener('beforeinput', clear)

  // Keep drag previews outside the editable DOM. Only pointerup makes an undo entry.
  window.addEventListener('pointerdown', e => {
    if (dialog.open || e.target.closest('#pictureTools,#popup')) return
    const handle = e.target.closest('#pictureFrame [data-dir]')
    const img = handle ? selected : e.target
    if (!img?.matches('img') || !editable(img)) return clear()
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    if (!handle) select(img)
    const dir = handle?.dataset.dir
    dragging = {img, dir, box:measure(img), x:e.clientX, y:e.clientY, id:e.pointerId}
    e.target.setPointerCapture(e.pointerId)
  }, true)
  window.addEventListener('pointermove', e => {
    const d = dragging
    if (!d || e.pointerId !== d.id) return
    const dx = (e.clientX-d.x)/zoom(), dy = (e.clientY-d.y)/zoom()
    const {dir, box, img} = d
    if (!dir) {
      if (Math.hypot(dx,dy) < 5 && !d.moving) return
      d.moving = true
      position({...box, x:box.x+dx, y:box.y+dy})
      const range = document.caretRangeFromPoint(e.clientX,e.clientY)
      const n = range?.startContainer
      d.target = n && ed.contains(n) && n !== img && n !== ed &&
        !(n.nodeType === 1 && n.matches('table,tr,tbody,section')) ? range : null
      if (d.target) selectRange(d.target)
      return
    }
    const west = dir.includes('w'), north = dir.includes('n')
    const horizontal = west || dir.includes('e'), vertical = north || dir.includes('s')
    const cap = limits(img)
    let width = box.width + (horizontal ? (west ? -dx : dx) : 0)
    let height = box.height + (vertical ? (north ? -dy : dy) : 0)
    if (!cropping && horizontal && vertical && !e.shiftKey) {
      const scale = clamp(Math.abs(dx) > Math.abs(dy) ? width/box.width : height/box.height,
        8/Math.min(box.width,box.height), Math.min(cap.width/box.width,cap.height/box.height))
      width = box.width*scale
      height = box.height*scale
    } else {
      width = clamp(width,8,cropping ? box.width : cap.width)
      height = clamp(height,8,cropping ? box.height : cap.height)
    }
    const x = west ? box.x+box.width-width : box.x
    const y = north ? box.y+box.height-height : box.y
    position({x,y,width,height})
    d.patch = {width,height}
    if (cropping) {
      const p = pictureState(img)
      const side = west ? 'left' : 'right', end = north ? 'top' : 'bottom'
      d.patch[side] = p[side] + (100-p.left-p.right)*(1-width/box.width)
      d.patch[end] = p[end] + (100-p.top-p.bottom)*(1-height/box.height)
    }
  }, true)
  function release(e) {
    const d = dragging
    if (!d || d.id !== e.pointerId) return
    dragging = null
    if (!editable(d.img) || e.type !== 'pointerup') return draw()
    if (d.patch) return update(d.img, d.patch)
    if (d.target && ed.contains(d.target.startContainer)) {
      d.target.insertNode(d.img)
      select(d.img)
      const box = measure(d.img)
      if (box.width < pictureState(d.img).width) paintPicture(d.img, {...pictureState(d.img),
        width:box.width, height:box.height})
      changed()
    } else draw()
  }
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  return {
    draw, clear,
    choose() {
      if (!ed.isContentEditable) return toast('편집 모드로 전환해 주세요.')
      picker.value = ''
      picker.click()
    },
  }
}
