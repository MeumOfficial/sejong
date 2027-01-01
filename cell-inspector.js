const styles = { SOLID:'solid', DASH:'dashed', DOT:'dotted', DOUBLE_SLIM:'double', NONE:'none' }
const sides = ['top', 'right', 'bottom', 'left']
const widths = [0.1,0.12,0.15,0.2,0.25,0.3,0.4,0.5,0.6,0.7,1,1.5,2,3,4,5]
const standard = { type:'SOLID', width:'0.12 mm', color:'#a9b6c6' }
function edges(td) {
  const lines = JSON.parse(td.dataset.edges || '{}')
  if (!td.dataset.borderRef && !lines.top && td.parentElement.rowIndex === 0)
    lines.top = {type:'SOLID', width:'0.6 mm', color:'#446a9b'}
  return lines
}

function stroke(edge) {
  return edge.type === 'NONE' ? 'none' :
    Math.max(edge.type === 'DOUBLE_SLIM' ? 3 : 1, parseFloat(edge.width)*96/25.4) +
    'px ' + (styles[edge.type] || 'solid') + ' ' + edge.color
}
export function readBorders(td, fill) {
  if (!fill) return
  const lines = {}
  td.dataset.borderRef = fill.getAttribute('id')
  for (const side of sides) {
    const el = fill.getElementsByTagNameNS('*',side+'Border')[0]
    if (!el) continue
    const width = parseFloat(el.getAttribute('width')), color = el.getAttribute('color')
    lines[side] = {
      type: el.getAttribute('type') || 'NONE',
      width: width > 0 && width <= 5 ? width+' mm' : standard.width,
      color: /^#[a-f0-9]{6}$/i.test(color) ? color.toLowerCase() : standard.color,
    }
    td.style.setProperty('border-'+side, stroke(lines[side]))
  }
  td.dataset.edges = JSON.stringify(lines)
}

// Collapsed borders share a physical edge. Mirror only an edge fully covered by
// the selection, never the unselected remainder of a neighbouring merged cell.
function applyEdges(grid, cells, scope, patch) {
  const selected = new Set(cells)
  const pending = new Map()
  function set(cell, side) {
    if (!pending.has(cell)) pending.set(cell, edges(cell.td))
    const lines = pending.get(cell)
    const line = {...(lines[side] || standard), ...patch}
    if (!patch.type && line.type === 'NONE') line.type = 'SOLID'
    if (line.type === 'DOUBLE_SLIM' && parseFloat(line.width) < 0.7) line.width = '0.7 mm'
    lines[side] = line
    cell.td.style.setProperty('border-'+side,stroke(line))
    cell.td.dataset.border = [...new Set([...(cell.td.dataset.border || '').split(' ').filter(Boolean), side])].join(' ')
  }
  for (const c of cells) {
    for (const [i,side] of sides.entries()) {
      if (!['all','outside','inside',side].includes(scope)) continue
      const adjacent = new Set()
      const vertical = i%2 === 1
      if (vertical) {
        for (let y=c.y; y<c.b; y++) adjacent.add(grid.map[y]?.[i === 1 ? c.r : c.x-1])
      } else {
        for (let x=c.x; x<c.r; x++) adjacent.add(grid.map[i === 2 ? c.b : c.y-1]?.[x])
      }
      const inside = [...adjacent].every(n => selected.has(n))
      if (scope === 'inside' && !inside || scope === 'outside' && inside) continue
      set(c,side)
      for (const n of adjacent) {
        if (!n || selected.has(n) && scope === 'all') continue
        if (vertical ? n.y >= c.y && n.b <= c.b : n.x >= c.x && n.r <= c.r)
          set(n,sides[(i+2)%4])
      }
    }
  }
  for (const [c,lines] of pending) c.td.dataset.edges = JSON.stringify(lines)
}

export function cellInspector({ ed, changed, draw, leave, readonly }) {
  const panel = document.createElement('aside')
  panel.id = 'cellInspector'
  panel.hidden = true
  panel.setAttribute('aria-label','셀 서식')
  panel.innerHTML = '<div class="row"><strong>셀 서식</strong><small></small>' +
    '<button aria-label="셀 선택 해제" title="닫기 (Esc)">×</button></div>' +
    '<fieldset><legend>테두리</legend>' +
    '<label>적용 범위<select id="edgeScope"><option value="all">모든 선</option>' +
    '<option value="outside">바깥쪽</option><option value="inside">안쪽</option>' +
    '<option value="top">위쪽</option><option value="bottom">아래쪽</option>' +
    '<option value="left">왼쪽</option><option value="right">오른쪽</option></select></label>' +
    '<label>선 모양<select id="edgeStyle"><option value="SOLID">실선</option>' +
    '<option value="DASH">파선</option><option value="DOT">점선</option>' +
    '<option value="DOUBLE_SLIM">이중선</option><option value="NONE">선 없음</option></select></label>' +
    '<label>굵기<select id="edgeWidth">' + widths.map(w=>'<option>'+w+' mm</option>').join('') +
    '</select></label><label>선 색상<input type="color" id="edgeColor"></label>' +
    '<div class="strokePreview"><i></i></div></fieldset>' +
    '<fieldset><legend>배경</legend><label>배경색<input id="cellColor" type="color"></label>' +
    '<div class="swatches"></div></fieldset><button class="done">완료</button>'
  document.querySelector('#stage').append(panel)
  const $ = s => panel.querySelector(s)
  const scope = $('#edgeScope'), style = $('#edgeStyle'), width = $('#edgeWidth')
  const color = $('#edgeColor'), fill = $('#cellColor')
  const colors = ['','#ffffff','#e2e8f0','#fee2e2','#fff1bb','#cdeedd','#daebff','#e9defd']
  for (const [i,value] of colors.entries()) {
    const b = document.createElement('button')
    b.title = ['채우기 없음','흰색','회색','연분홍','연노랑','연초록','하늘색','연보라'][i]
    b.setAttribute('aria-label',b.title)
    if (value) b.style.background = value
    b.onclick = () => background(value)
    $('.swatches').append(b)
  }
  let group, targets, current
  function hide() {
    panel.hidden = true
    group = targets = current = null
  }
  function show(grid, cells, focus) {
    if (readonly()) return hide()
    group = grid
    targets = cells
    current = focus.td
    panel.hidden = false
    $('small').textContent = cells.length+'셀 선택'
    scope.value = 'all'
    scope.querySelector('[value=inside]').disabled = cells.length === 1
    refresh()
  }
  function refresh() {
    const sample = ['inside', 'outside', 'all'].includes(scope.value) ? targets[0].td : current
    const lines = edges(sample)
    const side = scope.value === 'inside' ? (targets[1]?.y === targets[0].y ? 'right' : 'bottom') : scope.value
    const edge = lines[side] || lines.top || standard
    style.value = Object.hasOwn(styles,edge.type) ? edge.type : 'SOLID'
    width.value = edge.width
    if (!width.value) width.value = standard.width
    color.value = edge.color
    $('.strokePreview i').style.borderTop = stroke(edge)
    const bg = getComputedStyle(current).backgroundColor.match(/\d+/g)
    fill.value = bg && bg[3] !== '0' ? '#' + bg.slice(0,3).map(n=>(+n).toString(16).padStart(2,'0')).join('') : '#ffffff'
  }
  function apply(fn) {
    if (!targets || !ed.contains(current) || readonly()) return hide()
    fn()
    changed()
    draw()
    refresh()
    ed.focus({preventScroll:true})
  }
  function background(value) {
    apply(() => {
      for (const {td} of targets) {
        td.style.backgroundColor = value || 'transparent'
        td.dataset.fill = '1'
      }
    })
  }
  scope.onchange = refresh
  for (const [input,key] of [[color,'color'],[style,'type'],[width,'width']]) {
    input.onchange = () => apply(() => applyEdges(group,targets,scope.value,{[key]:input.value}))
  }
  fill.onchange = () => background(fill.value)
  $('button').onclick = $('.done').onclick = () => {
    ed.focus({preventScroll:true})
    leave()
  }
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') $('.done').click()
  })
  return {show, hide}
}
