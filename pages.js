export const mm = 96 / 25.4
export const stock = {
  A4: [210, 297],
  A3: [297, 420],
  A5: [148, 210],
  B4: [257, 364],
  B5: [182, 257],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
}
export const defaultPage = {
  width: 210,
  height: 297,
  left: 20,
  right: 20,
  top: 15,
  bottom: 15,
  head: 10,
  foot: 10,
  gutter: 0,
  header: '',
  footer: '',
  headerAlign: 'left',
  footerAlign: 'center',
  paperChanged: false,
  storyChanged: false,
}
// Keep the sample layout and the fallback for files without pagePr unchanged.
export const legacyPage = {
  ...defaultPage, left: 22.75, right: 22.75, top: 9, bottom: 9, head: 11, foot: 11,
}
export function bodyMargins(p) {
  return {
    top: p.top + p.head, bottom: p.bottom + p.foot,
    left: p.left + p.gutter, right: p.right,
  }
}
export function nameOf(p) {
  return (
    Object.keys(stock).find(
      (k) =>
        Math.abs(stock[k][0] - Math.min(p.width, p.height)) < 0.4 &&
        Math.abs(stock[k][1] - Math.max(p.width, p.height)) < 0.4,
    ) || '직접 지정'
  )
}

// Screen paint only. HWPX serialization and format-copy read the original CSS color.
function paperInk(ed, rule) {
  const dark = document.documentElement.dataset.paper === 'dark'
  const paper = dark ? [37, 38, 40] : [255, 255, 255]
  const ink = dark ? [237, 237, 237] : [0, 0, 0]
  const rgb = (css) => css.match(/[\d.]+/g).slice(0, 3).map(Number)
  const luminance = (c) => c.reduce((sum, v, i) => {
    const s = v / 255
    return sum + [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
  }, 0)
  function readable(fg, bg) {
    const y = luminance(bg)
    const passes = (c) => {
      const x = luminance(c)
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) >= 4.5
    }
    if (passes(fg)) return fg
    // Move only low-contrast ink toward white or black, keeping its hue.
    const target = y > 0.179 ? 0 : 255
    for (let i = 1; i <= 20; i++) {
      const mixed = fg.map((channel) => Math.round(channel + (target - channel) * i / 20))
      if (passes(mixed)) return mixed
    }
    return [target, target, target]
  }
  const paint = (selector, color) => {
    const css = 'rgb(' + color.join(',') + ')'
    rule(selector, '-webkit-text-fill-color:' + css + ';caret-color:' + css)
  }
  paint('#editor:not([data-selection])', ink)
  rule('#editor[data-selection]', '-webkit-text-fill-color:rgb(' + ink.join(',') + ')')
  function visit(parent, path, background, inherited) {
    let i = 0
    for (const el of parent.children) {
      const selector = path + '>:nth-child(' + ++i + ')'
      let bg = background, color = inherited
      if (el.style.color || el.style.backgroundColor || el.matches('font[color], .object')) {
        const style = getComputedStyle(el)
        if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') bg = rgb(style.backgroundColor)
        const original = rgb(style.color)
        color = dark ? readable(original, bg) : original
        if (color.join() !== inherited.join()) paint(selector, color)
      }
      if (el.childElementCount) visit(el, selector, bg, color)
    }
  }
  visit(ed, '#editor', paper, ink)
}
export function createPages({ ed, paper, scroll, zoom, onUpdate }) {
  const sheets = document.createElement('div')
  sheets.id = 'sheets'
  paper.prepend(sheets)
  const style = document.createElement('style'),
    print = document.createElement('style')
  style.media = 'screen'
  document.head.append(style, print)
  const state = { page: { ...defaultPage }, count: 1, width: 794, height: 1123, pitch: 1145 }
  let frame = 0,
    follow = false,
    stamp = '',
    computing = false
  const rule = (selector, props) =>
    style.sheet.insertRule(selector + '{' + props + '}', style.sheet.cssRules.length)
  const display = (text, n) => text.replaceAll('{쪽}', String(n)).replaceAll('{전체}', String(state.count))
  function printing(p) {
    const margin = bodyMargins(p)
    const boxes = ['header', 'footer']
      .map((which, i) => {
        if (!p[which]) return ''
        const part = p[which]
          .split(/(\{쪽\}|\{전체\})/g)
          .map((s) =>
            s === '{쪽}' ? 'counter(page)' : s === '{전체}' ? 'counter(pages)' : JSON.stringify(s),
          )
          .join(' ')
        return (
          '@' +
          (i ? 'bottom' : 'top') +
          '-' +
          p[which + 'Align'] +
          '{content:' +
          part +
          ';font:9.5pt "Malgun Gothic";color:#4c586e;}'
        )
      })
      .join('')
    print.textContent =
      '@page{size:' +
      p.width +
      'mm ' +
      p.height +
      'mm;margin:' +
      margin.top +
      'mm ' +
      margin.right +
      'mm ' +
      margin.bottom +
      'mm ' +
      margin.left +
      'mm;' +
      boxes +
      '}'
  }
  function paint() {
    const { count, pitch, page: p, height } = state
    const key = JSON.stringify([count, p])
    if (key === stamp) return
    stamp = key
    const frag = document.createDocumentFragment()
    for (let i = 0; i < count; i++) {
      const s = document.createElement('div')
      s.className = 'sheet'
      s.style.top = i * pitch + 'px'
      s.style.height = height + 'px'
      s.innerHTML =
        '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>'
      for (const k of ['header', 'footer']) {
        const text = document.createElement('div')
        text.className = 'page-' + k
        text.style.textAlign = p[k + 'Align']
        text.textContent = display(p[k], i + 1)
        s.append(text)
      }
      frag.append(s)
    }
    sheets.replaceChildren(frag)
    printing(p)
  }
  // Use screen-only layout rules. Page separators never become editable HWPX text.
  function reflow() {
    if (computing) return
    computing = true
    cancelAnimationFrame(frame)
    frame = 0
    try {
      const p = state.page,
        z = zoom() / 100
      state.width = p.width * mm
      state.height = p.height * mm
      state.pitch = state.height + 22
      const margin = bodyMargins(p)
      const L = margin.left * mm,
        R = margin.right * mm,
        T = margin.top * mm,
        B = margin.bottom * mm
      const cap = state.height - T - B,
        pitch = state.pitch
      for (const [k, n] of Object.entries({
        pw: state.width,
        ph: state.height,
        pl: L,
        pr: R,
        pt: T,
        pb: B,
        hd: p.top * mm,
        ft: p.bottom * mm,
      }))
        paper.style.setProperty('--' + k, n + 'px')
      style.textContent = '/* flow */'
      const ratios = [...ed.querySelectorAll('span[data-ratio]')]
      for (const span of ratios) {
        span.dataset.fit = ''
        span.style.setProperty('--factor', +span.dataset.ratio / 100)
      }
      const sizes = ratios.map((span) => span.offsetWidth * (+span.dataset.ratio / 100 - 1))
      ratios.forEach((span, i) => span.style.setProperty('--advance', sizes[i].toFixed(2) + 'px'))
      let page = 0,
        shift = 0
      const origin = ed.getBoundingClientRect().top
      const rect = (el) => {
        const b = el.getBoundingClientRect()
        return { top: (b.top - origin) / z, h: b.height / z }
      }
      const items = [],
        moves = []
      function collect(el, path) {
        let i = 0
        for (const child of el.children) {
          const sel = path + '>:nth-child(' + ++i + ')'
          if (
            child.matches('section,ol,ul,blockquote') ||
            (child.matches('div') && child.querySelector(':scope>p,:scope>div'))
          )
            collect(child, sel)
          else items.push({ el: child, sel })
        }
      }
      collect(ed, '#editor')
      for (const { el, sel } of items) {
        let { top, h } = rect(el)
        let y = top + shift
        const table = el.matches('table') ? el : el.querySelector(':scope>table')
        const manual = el.classList.contains('pageBreak')
        if (
          (manual && y > page * pitch + 0.5) ||
          (y + h > page * pitch + cap + 0.2 &&
            ((h <= cap && (table || h < 92 || !el.matches('p,div,li,h1,h2,h3'))) ||
              y > page * pitch + cap - 25))
        ) {
          page++
          shift = page * pitch - top
          y = page * pitch
        }
        const oldShift = shift
        if (h > cap && table) {
          const rows = Array.from(table.rows)

          for (const row of rows) {
            const box = rect(row),
              at = box.top + shift
            if (at + box.h > page * pitch + cap + 0.5 && at > page * pitch + 0.5) {
              page++
              shift += page * pitch - at
            }
            if (shift !== oldShift) {
              const rowSelector =
                sel +
                (table === el ? '' : '>table') +
                '>tbody:nth-of-type(' +
                (Array.from(table.tBodies).indexOf(row.parentElement) + 1) +
                ')>tr:nth-child(' +
                (row.sectionRowIndex + 1) +
                ')'
              moves.push([rowSelector, shift - oldShift])
            }
          }
        } else if (
          !table &&
          y + h > page * pitch + cap + 0.2 &&
          el.matches('p,div,li,h1,h2,h3') &&
          !el.querySelector('img,table')
        ) {
          // A polygon excludes the bottom margin, inter-page gap and next top margin
          // from inline text flow, without splitting text nodes or interrupting the IME.
          const polygon = ['0 0']
          let end = 0,
            remaining = h
          while (y + remaining > page * pitch + cap + 0.2 && polygon.length < 20000) {
            const limit = page * pitch + cap - y
            const start = Math.max(end, limit)
            end = ++page * pitch - y
            polygon.push(
              '0 ' + start + 'px',
              '100% ' + start + 'px',
              '100% ' + end + 'px',
              '0 ' + end + 'px',
            )
            remaining += end - start
          }
          if (end) {
            rule(sel, 'display:flow-root')
            rule(
              sel + '::before',
              'content:"";pointer-events:none;float:left;width:100%;height:' +
                end +
                'px;shape-outside:polygon(' +
                polygon.join(',') +
                ')',
            )
            const box = rect(el)
            if (box.h + box.top + shift > page * pitch + cap + 0.3) {
              const a = page * pitch + cap - y,
                b = (page + 1) * pitch - y
              polygon.push('0 ' + a + 'px', '100% ' + a + 'px', '100% ' + b + 'px', '0 ' + b + 'px')
              rule(sel + '::before', 'height:' + b + 'px;shape-outside:polygon(' + polygon.join(',') + ')')
              page++
            }
          }
        } else if (!table && y + h > page * pitch + cap + 0.1 && y > page * pitch + 1) {
          // A wrapped paragraph may be shorter than a page but longer than the remaining space.
          page++
          shift = page * pitch - top
        }
        const offset = table ? oldShift : shift
        if (Math.abs(offset) > 0.01) moves.push([sel, offset])
      }
      // Apply position-only offsets together to avoid a layout pass per paragraph.
      const byOffset = new Map()
      for (const [sel, offset] of moves) {
        if (!byOffset.has(offset)) byOffset.set(offset, [])
        byOffset.get(offset).push(sel)
      }
      for (const [offset, selectors] of byOffset)
        rule(selectors.join(','), 'position:relative;top:' + offset + 'px')
      state.count = page + 1
      paperInk(ed, rule)
      paper.style.height = page * pitch + state.height + 'px'
      paint()
      onUpdate()
      if (follow) {
        const s = getSelection()
        if (s.rangeCount && s.isCollapsed && ed.contains(s.anchorNode)) {
          const r = s.getRangeAt(0).getBoundingClientRect()
          const b = r.height
            ? r
            : (s.anchorNode.nodeType === 1
                ? s.anchorNode
                : s.anchorNode.parentElement
              ).getBoundingClientRect()
          const v = scroll.getBoundingClientRect()
          if (b.bottom > v.bottom - 14 && b.height < v.height) scroll.scrollTop += b.bottom - v.bottom + 40
          else if (b.top < v.top && b.height < v.height) scroll.scrollTop += b.top - v.top - 30
        }
      }
      follow = false
    } finally {
      computing = false
    }
  }
  function schedule(cursor = false) {
    follow = follow || cursor
    if (!frame) frame = requestAnimationFrame(reflow)
  }
  function currentPage() {
    return Math.min(
      state.count,
      1 +
        Math.max(
          0,
          Math.floor(
            (scroll.scrollTop + Math.min(scroll.clientHeight * 0.4, (state.height * zoom()) / 200)) /
              ((state.pitch * zoom()) / 100),
          ),
        ),
    )
  }
  ed.addEventListener('load', () => schedule(), true)
  document.fonts.ready.then(() => schedule())
  return Object.assign(state, { schedule, reflow, currentPage })
}
