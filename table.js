import { cellInspector } from './cell-inspector.js'

// Grid coordinates remain stable across rowSpan and colSpan.
export function grid(t) {
  const cells = [],
    rows = [...t.rows],
    map = [],
    byCell = new Map()
  let n = 0
  rows.forEach((tr, y) => {
    map[y] ||= []
    let x = 0
    for (const td of tr.cells) {
      while (map[y][x]) x++
      const c = { td, x, y, r: x + td.colSpan, b: Math.min(rows.length, y + (td.rowSpan || rows.length)) }
      if (c.r > 1500 || c.r * rows.length > 1000000) throw Error('지원 범위를 초과한 표입니다.')
      for (let j = y; j < c.b; j++) {
        map[j] ||= []
        for (let i = x; i < c.r; i++) map[j][i] = c
      }
      cells.push(c)
      byCell.set(td, c)
      x = c.r
      n = Math.max(n, x)
    }
  })
  return { cells, rows, map, byCell, n, t }
}
function measure(g) {
  const { t, rows, cells, n } = g
  const box = t.getBoundingClientRect(),
    scale = box.width / t.offsetWidth
  const points = [0]
  points[n] = t.offsetWidth
  for (const c of cells) {
    const z = c.td.getBoundingClientRect()
    if (c.x > 0) points[c.x] = (z.left - box.left) / scale
    if (c.r < n) points[c.r] = (z.right - box.left) / scale
  }
  for (let a = 0; a < n;) {
    let b = a + 1
    while (points[b] == null) b++
    for (let i = a + 1; i < b; i++) points[i] = points[a] + ((points[b] - points[a]) * (i - a)) / (b - a)
    a = b
  }
  const w = points.slice(1).map((v, i) => v - points[i]),
    h = rows.map((el) => el.getBoundingClientRect().height / scale)
  return { w, h, scale }
}
const sum = (v) => v.reduce((s, n) => s + n, 0)
function apply(g, w, h) {
  const { t, rows, cells } = g
  if (w) {
    const total = sum(w)
    t.style.width = total + 'px'
    let group = t.querySelector(':scope > colgroup')
    if (!group) {
      group = document.createElement('colgroup')
      t.prepend(group)
    }
    if (group.children.length !== g.n) group.replaceChildren(...w.map(() => document.createElement('col')))
    w.forEach((v, i) => (group.children[i].style.width = (100 * v) / total + '%'))
    for (const c of cells) c.td.style.width = (100 * sum(w.slice(c.x, c.r))) / total + '%'
  }
  if (h) {
    for (const c of cells) c.td.style.height = ''
    rows.forEach((r, i) => (r.style.height = h[i] + 'px'))
  }
  t.dataset.sized = '1'
}
export function tables({ ed, caret, changed, toast, modal, readonly, act, active }) {
  const layer = document.createElement('div'),
    guide = document.createElement('div'),
    badge = document.querySelector('#inputMode')
  layer.id = 'cellOverlay'
  guide.id = 'dragGuide'
  document.body.append(layer, guide)
  let mode = '',
    anchor,
    focus,
    selected = [],
    g,
    drag,
    hover
  let sweep
  const inspector = cellInspector({ ed, changed, draw, leave, readonly })
  const tableOf = (td) => td?.closest('table')
  function clear() {
    sweep = null
    inspector.hide()
    if (!mode) return
    mode = ''
    anchor = focus = g = null
    selected = []
    layer.replaceChildren()
    delete ed.dataset.selection
    badge.textContent = readonly() ? '읽기 전용' : '삽입'
  }
  function draw() {
    if (!mode) return
    if (!focus.td.isConnected) return clear()
    const rect = document.querySelector('#scroll').getBoundingClientRect()
    Object.assign(layer.style, {
      left: rect.x + 'px',
      top: rect.y + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    })
    const boxes = selected.map((c) => {
      const b = c.td.getBoundingClientRect(),
        el = document.createElement('div')
      el.style.cssText =
        'left:' +
        (b.left - rect.x) +
        'px;top:' +
        (b.top - rect.y) +
        'px;width:' +
        b.width +
        'px;height:' +
        b.height +
        'px'
      if (c === focus) el.classList.add('cellFocus')
      const bg = getComputedStyle(c.td).backgroundColor.match(/\d+/g)
      const dark = !bg || bg[3] === '0' ? document.documentElement.dataset.paper === 'dark'
        : 0.299*bg[0] + 0.587*bg[1] + 0.114*bg[2] < 128
      if (dark) el.classList.add('darkCell')
      return el
    })
    layer.className = mode
    layer.replaceChildren(...boxes)
  }
  function choose(td, kind = 'single', start = td) {
    if (!sweep?.active || !g || g.t !== tableOf(td)) g = grid(tableOf(td))
    focus = g.byCell.get(td)
    anchor = g.byCell.get(start) || focus
    if (!focus) return clear()
    mode = kind
    ed.dataset.selection = kind
    const l = Math.min(anchor.x, focus.x),
      r = Math.max(anchor.r, focus.r),
      y = Math.min(anchor.y, focus.y),
      b = Math.max(anchor.b, focus.b)
    selected = g.cells.filter(
      (c) =>
        kind === 'all' ||
        ((kind === 'row' || (c.x < r && c.r > l)) && (kind === 'col' || (c.y < b && c.b > y))),
    )
    ed.focus({ preventScroll: true })
    caret(td.querySelector('p') || td)
    if (!sweep?.active) {
      td.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      inspector.show(g, selected, focus)
    }
    badge.textContent =
      { single: '셀 선택', extend: '셀 블록 확장', all: '표 전체 선택', row: '줄 선택', col: '칸 선택' }[
        kind
      ] +
      ' · ' +
      selected.length +
      '셀'
    draw()
  }
  document.addEventListener('scroll', draw, true)
  window.addEventListener('resize', draw)
  new ResizeObserver(draw).observe(ed)
  function hit(e) {
    if (readonly() || !e.target.closest('#paper')) return
    let td = e.target.closest('td')
    if (!td) {
      for (const [i, j] of [
        [-4, -4],
        [4, 4],
        [4, -4],
        [-4, 4],
      ]) {
        td = document.elementFromPoint(e.clientX + i, e.clientY + j)?.closest('td')
        if (td && ed.contains(td)) break
      }
    }
    if (!td || !ed.contains(td)) return
    const b = td.getBoundingClientRect(),
      d = 5
    const x = Math.abs(e.clientX - b.right) <= d ? 1 : Math.abs(e.clientX - b.left) <= d ? -1 : 0
    const y = Math.abs(e.clientY - b.bottom) <= d ? 1 : Math.abs(e.clientY - b.top) <= d ? -1 : 0
    if (!x && !y) return
    return {
      x,
      y,
      td,
      cursor: x && y ? (x === y ? 'nwse-resize' : 'nesw-resize') : x ? 'col-resize' : 'row-resize',
    }
  }
  function cursor(h) {
    hover = h
    if (h) {
      document.body.style.setProperty('--edge', h.cursor)
    }
    document.body.classList.toggle('sizing', !!h)
  }
  function track(values, k, delta, min, outer, limit = Infinity) {
    const a = values.slice()
    if (k > 0 && k < a.length && !outer) {
      const dx = Math.max(min - a[k - 1], Math.min(a[k] - min, delta))
      a[k - 1] += dx
      a[k] -= dx
    } else if (outer === 'one') {
      const i = Math.max(0, k - 1)
      a[i] = Math.max(min, a[i] + Math.min(limit - sum(a), delta))
    } else {
      const total = sum(a),
        factor = Math.max(min / Math.min(...a), Math.min(limit, total + (k === 0 ? -delta : delta)) / total)
      return a.map((v) => v * factor)
    }
    return a
  }
  function resize(d, dx, dy) {
    const maxW = Math.max(ed.clientWidth + 54, sum(d.w))
    const w = d.x ? track(d.w, d.col, dx, 27, d.outX, maxW) : null
    const h = d.y ? track(d.h, d.row, dy, 22, d.outY, 5000) : null
    apply(d.g, w, h)
    draw()
  }
  document.addEventListener('pointermove', (e) => {
    if (sweep && sweep.id === e.pointerId && (e.buttons & 1)) {
      const td = document.elementFromPoint(e.clientX, e.clientY)?.closest('td')
      if (td && tableOf(td) === tableOf(sweep.start) && (td !== sweep.start || sweep.active)) {
        e.preventDefault()
        if (!sweep.active) ed.setPointerCapture(e.pointerId)
        sweep.active = true
        if (focus?.td !== td) choose(td, 'extend', sweep.start)
        else caret(td.querySelector('p') || td)
      }
      return
    }
    if (!drag) {
      if (!e.buttons) cursor(hit(e))
      return
    }
    const d = drag,
      dx = (e.clientX - d.sx) / d.scale,
      dy = (e.clientY - d.sy) / d.scale
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 1) return
    d.moved = true
    resize(d, dx, dy)
    guide.textContent =
      ((d.g.t.offsetWidth * 25.4) / 96).toFixed(1) +
      ' × ' +
      ((d.g.t.offsetHeight * 25.4) / 96).toFixed(1) +
      ' mm'
    guide.style.cssText =
      'display:block;left:' +
      Math.max(0, Math.min(innerWidth - 155, e.clientX + 15)) +
      'px;top:' +
      Math.min(innerHeight - 40, e.clientY + 15) +
      'px'
  })
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || e.target.closest('button,#popup,dialog,#find,#cellInspector')) return
      const h = hit(e),
        td = e.target.closest('td')
      if (!h && td && ed.contains(td) && (e.ctrlKey || (e.shiftKey && mode))) {
        e.preventDefault()
        choose(td, e.shiftKey ? 'extend' : 'single', e.shiftKey ? anchor?.td : td)
        return
      }
      clear()
      if (!h) {
        if (td && ed.contains(td) && !readonly() && !e.shiftKey)
          sweep = {start:td, id:e.pointerId, active:false}
        return
      }
      e.preventDefault()
      e.stopPropagation()
      cursor(h)
      const g = grid(tableOf(h.td)),
        c = g.byCell.get(h.td)
      const col = h.x > 0 ? c.r : c.x,
        row = h.y > 0 ? c.b : c.y
      drag = {
        ...h,
        g,
        ...measure(g),
        col,
        row,
        sx: e.clientX,
        sy: e.clientY,
        outX: col === 0 || col === g.n,
        outY: 'one',
      }
      if (row === 0 || row === g.rows.length) drag.outY = true
      ed.setPointerCapture(e.pointerId)
    },
    true,
  )
  function release() {
    if (sweep?.active && mode) {
      caret(focus.td.querySelector('p') || focus.td)
      inspector.show(g, selected, focus)
    }
    sweep = null
    if (!drag) return
    const d = drag
    drag = null
    guide.style.display = 'none'
    cursor(null)
    if (d.moved) changed()
  }
  document.addEventListener('pointerup', release)
  document.addEventListener('pointercancel', release)
  window.addEventListener('blur', () => {
    release()
    cursor(null)
  })
  function blockText() {
    return g.rows
      .map((r, y) =>
        selected.filter((c) => c.y === y).map((c) => c.td.innerText.trim().replaceAll('\n', ' ')),
      )
      .filter((a) => a.length)
      .map((a) => a.join('\t'))
      .join('\n')
  }
  function erase() {
    if (readonly()) return
    for (const { td } of selected) td.innerHTML = '<br>'
    changed()
    draw()
  }
  ed.addEventListener('copy', clip)
  ed.addEventListener('cut', clip)
  function clip(e) {
    if (!mode) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', blockText())
    if (e.type === 'cut') erase()
  }
  function paste(s) {
    if (!mode) return false
    if (readonly()) return true
    const vals = s
      .replace(/\r/g, '')
      .replace(/\n$/, '')
      .split('\n')
      .map((r) => r.split('\t'))
    const x = Math.min(...selected.map((c) => c.x)),
      y = Math.min(...selected.map((c) => c.y))
    if (vals.length === 1 && vals[0].length === 1) for (const c of selected) c.td.textContent = s
    else
      vals.forEach((row, j) =>
        row.forEach((v, i) => {
          const c = g.map[y + j]?.[x + i]
          if (c && c.x === x + i && c.y === y + j) c.td.textContent = v
        }),
      )
    changed()
    draw()
    return true
  }
  function leave(end = false) {
    const td = focus?.td
    clear()
    if (td) caret(td.querySelector('p') || td, end)
  }
  function move(td, key, extend) {
    const group = grid(tableOf(td)),
      c = group.byCell.get(td),
      map = group.map
    const pos = {
      ArrowRight: [c.y, c.r],
      ArrowLeft: [c.y, c.x - 1],
      ArrowDown: [c.b, c.x],
      ArrowUp: [c.y - 1, c.x],
      Home: [c.y, 0],
      End: [c.y, group.n - 1],
    }[key]
    const dest = map[pos[0]]?.[pos[1]]?.td || td
    if (mode) choose(dest, extend ? 'extend' : 'single', extend ? anchor.td : dest)
    else {
      caret(dest.querySelector('p') || dest)
      dest.scrollIntoView({ block: 'nearest' })
    }
  }
  function modifyRow(td, del = false, column = false) {
    if (readonly()) return
    const t = tableOf(td),
      group = grid(t),
      c = group.byCell.get(td)
    if (group.cells.some((c) => c.td.rowSpan !== 1 || c.td.colSpan !== 1))
      return toast('병합된 셀이 있는 표의 줄·칸 변경은 아직 준비중입니다')
    if (del && (column ? group.n : group.rows.length) <= 1)
      return toast('마지막 줄이나 칸은 지울 수 없습니다.')
    clear()
    const blank = (n) => {
      n.innerHTML = '<br>'
      n.removeAttribute('data-ref')
      return n
    }
    if (column) {
      for (const r of group.rows) {
        const cell = r.cells[c.x]
        if (del) cell.remove()
        else cell.after(blank(cell.cloneNode(false)))
        for (const item of r.cells) item.style.width = 100 / r.cells.length + '%'
      }
      t.querySelector(':scope > colgroup')?.remove()
    } else if (del) td.parentElement.remove()
    else {
      const r = td.parentElement.cloneNode(true)
      for (const cell of r.cells) blank(cell)
      td.parentElement.after(r)
    }
    const row = t.rows[Math.min(c.y + (!del && !column ? 1 : 0), t.rows.length - 1)]
    caret(row.cells[Math.min(c.x + (!del && column ? 1 : 0), row.cells.length - 1)])
    changed()
  }
  async function rowDialog(td, del) {
    if (
      await modal(
        del ? '줄·칸 지우기' : '줄·칸 추가하기',
        '<label>대상<select id="axis"><option value="r">' +
          (del ? '현재 줄' : '아래쪽에 한 줄') +
          '</option><option value="c">' +
          (del ? '현재 칸' : '오른쪽에 한 칸') +
          '</option></select></label>',
        del ? '지우기' : '추가',
        true,
      )
    )
      modifyRow(td, del, document.querySelector('#axis').value === 'c')
  }
  function split() {
    if (selected.length !== 1) return toast('셀 하나를 선택해 주세요.')
    const c = focus,
      td = c.td
    if (td.colSpan === 1 && td.rowSpan === 1) return toast('병합된 셀에서 나누기를 사용할 수 있습니다.')
    td.colSpan = td.rowSpan = 1
    for (let y = c.y; y < c.b; y++) {
      const next = g.cells.find((a) => a.y === y && a.x >= c.r)
      for (let x = c.x; x < c.r; x++)
        if (x !== c.x || y !== c.y) {
          const copy = td.cloneNode(false)
          copy.removeAttribute('data-ref')
          copy.innerHTML = '<br>'
          g.rows[y].insertBefore(copy, next?.td || null)
        }
    }
    g.t.dataset.structure = 'changed'
    clear()
    caret(td)
    changed()
  }
  function merge() {
    if (selected.length < 2) return toast('합칠 셀을 두 개 이상 선택해 주세요.')
    const left = Math.min(...selected.map((c) => c.x)),
      right = Math.max(...selected.map((c) => c.r))
    const top = Math.min(...selected.map((c) => c.y)),
      bottom = Math.max(...selected.map((c) => c.b))
    if (sum(selected.map((c) => (c.b - c.y) * (c.r - c.x))) !== (right - left) * (bottom - top))
      return toast('직사각형 범위를 선택해 주세요.')
    const td = selected[0].td
    apply(g, measure(g).w, null)
    td.colSpan = right - left
    td.rowSpan = bottom - top
    if (td.querySelector(':scope > p'))
      td.replaceChildren(
        ...[...td.childNodes].flatMap((n) => (n.nodeName === 'P' ? [...n.childNodes] : [n])),
      )
    for (const c of selected.slice(1)) {
      if (c.td.textContent.trim() || c.td.querySelector('img,table')) {
        if (td.textContent.trim()) td.append(document.createElement('br'))
        td.append(...[...c.td.childNodes].flatMap((n) => (n.nodeName === 'P' ? [...n.childNodes] : [n])))
      }
      c.td.remove()
    }
    g.t.dataset.structure = 'changed'
    clear()
    caret(td)
    changed()
  }
  function equal(axis) {
    const { w, h } = measure(g),
      a = axis === 'w' ? w : h
    const indices = [
      ...new Set(
        selected.flatMap((c) =>
          axis === 'w'
            ? Array.from({ length: c.r - c.x }, (_, i) => c.x + i)
            : Array.from({ length: c.b - c.y }, (_, i) => c.y + i),
        ),
      ),
    ]
    const avg = sum(indices.map((i) => a[i])) / indices.length
    indices.forEach((i) => (a[i] = avg))
    apply(g, w, h)
    draw()
    changed()
  }
  async function properties(td) {
    const group = grid(tableOf(td)),
      c = group.byCell.get(td),
      s = measure(group)
    const targets = mode ? selected : [c]
    const mm = (v) => ((v * 25.4) / 96).toFixed(1)
    if (
      !(await modal(
        '표 / 셀 크기',
        '<label>표 너비 (mm)<input id="tableW" type="number" step="0.1" value="' +
          mm(sum(s.w)) +
          '"></label><label>줄 높이 (mm)<input id="rowH" type="number" step="0.1" value="' +
          mm(s.h[c.y]) +
          '"></label>',
        '적용',
        true,
      ))
    )
      return
    const width = (+document.querySelector('#tableW').value * 96) / 25.4,
      h = (+document.querySelector('#rowH').value * 96) / 25.4
    if (width < 27 * group.n || width > ed.clientWidth + 54 || h < 10 || h > 3000)
      return toast('문서 너비와 셀 크기에 맞는 값을 입력해 주세요.')
    const w = s.w.map((v) => (v * width) / sum(s.w))
    targets.forEach((c) => (s.h[c.y] = h))
    apply(group, w, s.h)
    changed()
    draw()
  }
  function handle(id, v) {
    const td = focus?.td || active().closest('td')
    if (['rows', 'deleteRows', 'cell', 'split', 'border', 'properties', 'equalW', 'equalH'].includes(id)) {
      if (!td) toast('표 안에 커서를 놓아 주세요.')
      else if (readonly()) toast('편집 모드로 전환해 주세요.')
      else if (id === 'rows' || id === 'deleteRows') rowDialog(td, id === 'deleteRows')
      else if (id === 'properties') properties(td)
      else if (id === 'border') {
        if (!mode) choose(td)
        else inspector.show(g, selected, focus)
      }
      else if (!mode) toast('F5로 셀을 선택해 주세요.')
      else if (id === 'cell') merge()
      else if (id === 'split') split()
      else equal(id === 'equalW' ? 'w' : 'h')
      return true
    }
    if (!mode) return false
    if (id === 'copy' || id === 'cut') {
      document.execCommand(id)
      return true
    }
    if (id === 'paste') {
      navigator.clipboard
        .readText()
        .then(paste)
        .catch(() => toast('Ctrl+V로 붙여 넣어 주세요.'))
      return true
    }
    if (readonly()) return false
    const adjustments = {
      bold: ['fontWeight', '700', '400'],
      italic: ['fontStyle', 'italic', 'normal'],
      underline: ['textDecoration', 'underline', 'none'],
      strikeThrough: ['textDecoration', 'line-through', 'none'],
      justifyLeft: ['textAlign', 'left'],
      justifyCenter: ['textAlign', 'center'],
      justifyRight: ['textAlign', 'right'],
      justifyFull: ['textAlign', 'justify'],
    }
    if (v !== undefined)
      Object.assign(adjustments, {
        size: ['fontSize', v + 'pt'],
        font: ['fontFamily', v],
        spacing: ['lineHeight', v / 100],
        foreColor: ['color', v],
        hiliteColor: ['backgroundColor', v],
      })
    if (adjustments[id]) {
      const [prop, on, off] = adjustments[id]
      const a = selected[0].td,
        style = getComputedStyle(a.querySelector('span,p') || a)
      const value = off && style[prop].includes(on) ? off : on
      for (const { td } of selected) {
        for (const el of [td, ...td.querySelectorAll('span,p,div,b,i,u,font')]) el.style[prop] = value
        if (id === 'hiliteColor') td.dataset.fill = '1'
      }
      changed()
      draw()
      return true
    }
    if (['find', 'replace', 'all', 'table', 'break', 'new', 'open', 'sample', 'read'].includes(id)) clear()
    return false
  }
  function key(e) {
    const k = e.code,
      td = focus?.td || active().closest('td')
    if (!td || !ed.contains(td)) return false
    const ctrl = e.ctrlKey,
      alt = e.altKey,
      shift = e.shiftKey
    if ((k === 'F5' && !ctrl && !alt) || (mode && k === 'F3')) {
      if (!e.repeat)
        choose(
          td,
          shift || mode === 'single' ? 'extend' : mode === 'extend' ? 'all' : 'single',
          mode === 'single' ? anchor?.td : td,
        )
      return true
    }
    if (shift && k === 'Escape') {
      const t = tableOf(td)
      clear()
      let next = t.nextElementSibling || t.parentElement.closest('div,p')?.nextElementSibling
      if (!next || !ed.contains(next)) {
        next = document.createElement('p')
        next.innerHTML = '<br>'
        t.after(next)
      }
      caret(next)
      return true
    }
    if (mode && (k === 'Escape' || (k === 'Enter' && !ctrl))) {
      leave()
      return true
    }
    if (k === 'Tab') {
      if (ctrl && shift) {
        act('hanging')
        return true
      }
      if (ctrl) {
        leave()
        document.execCommand('insertText', false, '\t')
        return true
      }
      const cells = grid(tableOf(td)).cells.map((c) => c.td),
        next = cells[cells.indexOf(td) + (shift ? -1 : 1)] || td
      if (mode) choose(next)
      else {
        caret(next.querySelector('p') || next)
        next.scrollIntoView({ block: 'nearest' })
      }
      return true
    }
    if (!readonly()) {
      if (ctrl && !shift && !alt && ['Enter', 'Backspace'].includes(k)) {
        modifyRow(td, k === 'Backspace')
        return true
      }
      if (alt && ['Insert', 'Delete'].includes(k)) {
        rowDialog(td, k === 'Delete')
        return true
      }
      if (k.startsWith('Arrow') && ((mode && (ctrl || alt || shift)) || (ctrl && alt))) {
        const group = grid(tableOf(td)),
          c = group.byCell.get(td),
          x = +(k === 'ArrowLeft' || k === 'ArrowRight'),
          delta = ['ArrowLeft', 'ArrowUp'].includes(k) ? -4 : 4
        const d = {
          g: group,
          x,
          y: 1 - x,
          col: c.r,
          row: c.b,
          ...measure(group),
          outX: alt && !ctrl ? false : 'one',
          outY: alt && !ctrl ? false : 'one',
        }
        if (alt && !ctrl && ((x && c.r === group.n) || (!x && c.b === group.rows.length))) return true
        resize(d, delta, delta)
        changed()
        return true
      }
    }
    if ((mode || alt) && !ctrl && (k.startsWith('Arrow') || ['Home', 'End'].includes(k))) {
      move(td, k, mode === 'extend')
      return true
    }
    if (
      ctrl &&
      shift &&
      (['KeyH', 'KeyV', 'KeyJ', 'KeyB', 'KeyK', 'KeyN'].includes(k) ||
        (mode && ['KeyA', 'KeyP', 'KeyS'].includes(k)))
    ) {
      act('pending')
      return true
    }
    if (!mode) return false
    if (k === 'F7' || k === 'F8') {
      choose(td, k === 'F7' ? 'col' : 'row', anchor.td)
      return true
    }
    if (readonly()) return false
    if ((k === 'Delete' && !shift) || k === 'Backspace' || (ctrl && k === 'KeyE')) {
      erase()
      return true
    }
    if (!ctrl && !alt && !shift) {
      const id = {
        KeyM: 'cell',
        KeyS: 'split',
        KeyP: 'properties',
        KeyC: 'border',
        KeyF: 'border',
        KeyH: 'equalH',
        KeyW: 'equalW',
        KeyL: 'pending',
        KeyB: 'pending',
        KeyA: 'pending',
      }[k]
      if (id) {
        act(id)
        return true
      }
      if (e.key.length === 1 || e.isComposing) {
        erase()
        leave()
      }
    }
    return false
  }
  return { clear, draw, handle, key, paste, active: () => !!mode, targets: () => selected.map((c) => c.td) }
}
