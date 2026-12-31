import { stock, nameOf } from './pages.js'
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const round = (x) => Math.round(x * 100) / 100
const num = (id, name, value, min, max, unit = 'pt') =>
  '<label>' +
  name +
  '<span class="withUnit"><input required type="number" id="' +
  id +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="any" value="' +
  round(value) +
  '"><small>' +
  unit +
  '</small></span></label>'
const list = (id, name, values, value) =>
  '<label>' +
  name +
  '<select id="' +
  id +
  '">' +
  Object.entries(values)
    .map(
      ([key, label]) =>
        '<option value="' +
        esc(key) +
        '" ' +
        (key === value ? 'selected' : '') +
        '>' +
        esc(label) +
        '</option>',
    )
    .join('') +
  '</select></label>'
const value = (id) => $('#' + id).value
const number = (id) => Number(value(id))
const align = { left: '왼쪽', center: '가운데', right: '오른쪽' }
const series = (head, body) =>
  '<fieldset><legend>' + head + '</legend><div class="pairs">' + body + '</div></fieldset>'
const lineHeight = (s) => Math.round((parseFloat(s.lineHeight) / parseFloat(s.fontSize)) * 100) || 160
const leading = (v) => num('leading', '줄 간격', v, 50, 500, '%')
const pt = (s, k) => (parseFloat(s[k]) || 0) * 0.75
function validate() {
  const bad = $('#modal input:invalid')
  if (bad) {
    bad.reportValidity()
    return false
  }
  return true
}
export function dialogs({
  modal,
  pages,
  fonts,
  ed,
  changed,
  block,
  current,
  range,
  selectRange,
  caret,
  restore,
  formatBlock,
  characters,
  sync,
  toast,
  selectedCells,
}) {
  async function show(name, html, setup) {
    const promise = modal(
      name,
      '<div class="designer">' + html + '<div class="warn" role="alert"></div></div>',
      '적용',
      true,
    )
    const check = setup?.() || (() => true)
    const dialog = $('dialog')
    function gate(e) {
      if ((e.type === 'click' && e.target.value !== 'yes') || (e.type === 'keydown' && e.key !== 'Enter'))
        return
      if (!validate() || !check()) {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
    }
    dialog.addEventListener('click', gate, true)
    dialog.addEventListener('keydown', gate, true)
    const result = await promise
    dialog.removeEventListener('click', gate, true)
    dialog.removeEventListener('keydown', gate, true)
    return result
  }
  async function paper() {
    const p = pages.page
    const a = series(
      '용지 종류',
      list(
        'stock',
        '크기',
        Object.fromEntries([...Object.keys(stock), '직접 지정'].map((n) => [n, n])),
        nameOf(p),
      ) +
        list(
          'orientation',
          '방향',
          { portrait: '세로', landscape: '가로' },
          p.width > p.height ? 'landscape' : 'portrait',
        ) +
        num('pw', '폭', p.width, 70, 600, 'mm') +
        num('ph', '길이', p.height, 70, 600, 'mm'),
    )
    const b = series(
      '용지 여백',
      Object.entries({
        top: '위쪽',
        bottom: '아래쪽',
        left: '왼쪽',
        right: '오른쪽',
        head: '머리말',
        foot: '꼬리말',
      })
        .map(([id, name]) => num(id, name, p[id], 0, 250, 'mm'))
        .join(''),
    )
    const preview =
      '<div class="paperPreview"><div id="mini"><div></div></div><small id="available"></small></div>'
    const get = () =>
      Object.fromEntries(['top', 'bottom', 'left', 'right', 'head', 'foot'].map((k) => [k, number(k)]))
    const update = () => {
      const w = number('pw'),
        h = number('ph'),
        v = get()
      const scale = Math.min(132 / w, 123 / h)
      $('#mini').style.cssText =
        'width:' +
        w * scale +
        'px;height:' +
        h * scale +
        'px;padding:' +
        v.top * scale +
        'px ' +
        v.right * scale +
        'px ' +
        v.bottom * scale +
        'px ' +
        v.left * scale +
        'px'
      $('#available').textContent =
        '본문 영역  ' + round(w - v.left - v.right) + ' × ' + round(h - v.top - v.bottom) + ' mm'
      const msg =
        w - v.left - v.right < 35 || h - v.top - v.bottom < 40
          ? '본문 너비 35 mm와 높이 40 mm 이상을 남겨 주세요.'
          : v.top < v.head || v.bottom < v.foot
            ? '머리말과 꼬리말 위치는 위·아래 여백 안으로 설정해 주세요.'
            : ''
      $('.warn').textContent = msg
      return !msg
    }
    const setup = () => {
      $('#stock').onchange = () => {
        const dims = stock[value('stock')]
        if (!dims) return
        const [w, h] = value('orientation') === 'portrait' ? dims : [dims[1], dims[0]]
        $('#pw').value = w
        $('#ph').value = h
        update()
      }
      $('#orientation').onchange = () => {
        const a = number('pw'),
          b = number('ph')
        $('#pw').value = value('orientation') === 'landscape' ? Math.max(a, b) : Math.min(a, b)
        $('#ph').value = value('orientation') === 'landscape' ? Math.min(a, b) : Math.max(a, b)
        update()
      }
      $('#pw').oninput = $('#ph').oninput = () => {
        $('#stock').value = '직접 지정'
        $('#orientation').value = number('pw') > number('ph') ? 'landscape' : 'portrait'
      }
      $('.designer').oninput = update
      update()
      return update
    }
    if (
      await show(
        '편집 용지',
        a +
          b +
          preview +
          '<div class="tip">위쪽·아래쪽은 본문까지의 여백입니다. 머리말·꼬리말은 종이 끝에서 잰 거리입니다. 문서 전체에 적용합니다.</div>',
        setup,
      )
    ) {
      Object.assign(p, get(), { width: number('pw'), height: number('ph'), paperChanged: true })
      changed()
      pages.reflow()
    }
  }
  async function story(focus) {
    const p = pages.page
    const part = (k, name) =>
      '<fieldset><legend>' +
      name +
      '</legend><div class="storyRow"><input aria-label="' +
      name +
      ' 내용" maxlength="160" placeholder="' +
      name +
      ' 내용" id="' +
      k +
      'Text" value="' +
      esc(p[k]) +
      '">' +
      list(k + 'Align', '정렬', align, p[k + 'Align']) +
      '</div><div class="storyButtons"><button data-page="' +
      k +
      '">쪽 번호 넣기</button><button data-clear="' +
      k +
      '">지우기</button></div></fieldset>'
    const setup = () => {
      for (const k of ['header', 'footer']) {
        const input = $('#' + k + 'Text')
        $('[data-page="' + k + '"]').onclick = () => {
          input.setRangeText('{쪽}', input.selectionStart, input.selectionEnd, 'end')
          input.focus()
        }
        $('[data-clear="' + k + '"]').onclick = () => {
          input.value = ''
          input.focus()
        }
      }
      $('#' + focus + 'Text').focus()
    }
    if (
      await show(
        '머리말 / 꼬리말',
        part('header', '머리말') +
          part('footer', '꼬리말') +
          '<div class="tip">모든 쪽에 반복됩니다. {쪽}은 현재 쪽 번호로 표시됩니다. 내용을 비우고 적용하면 삭제됩니다.</div>',
        setup,
      )
    ) {
      for (const k of ['header', 'footer']) {
        p[k] = value(k + 'Text')
        p[k + 'Align'] = value(k + 'Align')
      }
      if (p.header && p.top < 8) {
        p.top = 12
        p.head = 6
        p.paperChanged = true
      }
      if (p.footer && p.bottom < 8) {
        p.bottom = 12
        p.foot = 6
        p.paperChanged = true
      }
      p.storyChanged = true
      changed()
      pages.reflow()
    }
  }
  async function paragraph() {
    const r = range(),
      s = getComputedStyle(block()),
      d = pt(s, 'textIndent')
    const a = series(
      '정렬과 들여쓰기',
      list(
        'alignment',
        '정렬',
        { ...align, justify: '양쪽' },
        s.textAlign === 'start' ? 'left' : s.textAlign,
      ) +
        leading(lineHeight(s)) +
        list(
          'firstLine',
          '첫 줄',
          { none: '보통', in: '들여쓰기', out: '내어쓰기' },
          !d ? 'none' : d > 0 ? 'in' : 'out',
        ) +
        num('indentValue', '첫 줄 값', Math.abs(d) || 10, 0, 250),
    )
    const b = series(
      '여백과 문단 간격',
      num('ml', '왼쪽 여백', pt(s, 'marginLeft'), 0, 1000) +
        num('mr', '오른쪽 여백', pt(s, 'marginRight'), 0, 1000) +
        num('mt', '문단 위', pt(s, 'marginTop'), 0, 500) +
        num('mb', '문단 아래', pt(s, 'marginBottom'), 0, 500),
    )
    const preview =
      '<div id="paraPreview"><div>세종대왕 문서 편집기에서 문단의 모양을 확인합니다. 첫 줄과 다음 줄의 시작 위치를 비교해 보세요.</div><div>다음 문단입니다.</div></div>'
    function pick() {
      return {
        textAlign: value('alignment'),
        textIndent: { in: 1, out: -1, none: 0 }[value('firstLine')] * number('indentValue') + 'pt',
        lineHeight: number('leading') / 100,
        marginLeft: number('ml') + 'pt',
        marginRight: number('mr') + 'pt',
        marginTop: number('mt') + 'pt',
        marginBottom: number('mb') + 'pt',
      }
    }
    function update() {
      $('#indentValue').disabled = value('firstLine') === 'none'

      Object.assign($('#paraPreview div').style, pick())
      const bad =
        number('ml') + number('mr') + Math.max(0, parseFloat(pick().textIndent)) >
        ed.clientWidth * 0.75 - 12
      $('.warn').textContent = bad ? '문단 여백을 줄여 본문 공간을 남겨 주세요.' : ''
      return !bad
    }
    if (
      await show('문단 모양', a + b + preview, () => {
        $('.designer').oninput = update
        update()
        return update
      })
    ) {
      selectRange(r)
      formatBlock((el) => Object.assign(el.style, pick()))
    }
  }
  async function character() {
    const r = range()
    let el = current()
    if (el === ed || el.querySelector('span')) {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      while (walk.nextNode())
        if (r.intersectsNode(walk.currentNode)) {
          el = walk.currentNode.parentElement
          break
        }
    }
    const s = getComputedStyle(el),
      ps = getComputedStyle(el.closest('p,li,td') || block())
    const fam = s.fontFamily.split(',')[0].replace(/["']/g, '')
    const size = pt(s, 'fontSize'),
      spacing = ((parseFloat(s.letterSpacing) || 0) / parseFloat(s.fontSize)) * 100
    const ratio = Number(el.closest('[data-ratio]')?.dataset.ratio || 100)
    const sup = el.closest('sup') ? 'super' : el.closest('sub') ? 'sub' : s.verticalAlign
    const a = series(
      '글꼴과 크기',
      list('family', '글꼴', Object.fromEntries([...new Set([fam, ...fonts])].map((n) => [n, n])), fam) +
        num('pt', '크기', size, 1, 250),
    )
    const b = series(
      '글자 간격과 위치',
      num('tracking', '자간', Math.max(-50, Math.min(50, spacing)), -50, 50, '%') +
        num('ratio', '장평', ratio, 50, 200, '%') +
        leading(lineHeight(ps)) +
        list('level', '글자 위치', { baseline: '보통', super: '위 첨자', sub: '아래 첨자' }, sup),
    )
    const c =
      '<div id="fontPreview">가나다 <span>세종대왕 123</span> 한글</div><div class="tip">글자 모양은 선택한 글자 또는 새로 입력할 글자에, 줄 간격은 해당 문단에 적용됩니다.</div>'
    const update = () => {
      const preview = $('#fontPreview span')
      Object.assign(preview.style, {
        display: 'inline-block',
        fontFamily: value('family'),
        fontSize: Math.min(38, number('pt')) + 'pt',
        letterSpacing: number('tracking') / 100 + 'em',
        transform: 'scaleX(' + number('ratio') / 100 + ')',
        verticalAlign: value('level'),
        lineHeight: number('leading') / 100,
        zoom: value('level') === 'baseline' ? 1 : 0.75,
      })
      preview.style.marginInline = ((number('ratio') / 100 - 1) * preview.offsetWidth) / 2 + 8 + 'px'
    }
    if (
      await show('글자 모양', a + b + c, () => {
        $('.designer').oninput = update
        update()
      })
    ) {
      selectRange(r)
      if (number('leading') !== lineHeight(ps))
        formatBlock((n) => (n.style.lineHeight = number('leading') / 100))
      const values = {
        fontFamily: value('family'),
        fontSize: number('pt') + 'pt',
        letterSpacing: number('tracking') / 100 + 'em',
        verticalAlign: value('level'),
      }
      characters(values, number('ratio'))
    }
  }
  return { paper, story, paragraph, character }
}
