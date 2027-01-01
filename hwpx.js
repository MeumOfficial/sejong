import { defaultPage, legacyPage } from './pages.js'
import { loadPicture, pictureWriter } from './picture-format.js'
import { readBorders } from './cell-inspector.js'
import { grid } from './table.js'
import { unzipSync, strFromU8, strToU8 } from 'fflate'
import { securePackage } from './security.js'
import skeleton from './Skeleton.hwpx'

const ns = {
  hp: 'http://www.hancom.co.kr/hwpml/2011/paragraph',
  hh: 'http://www.hancom.co.kr/hwpml/2011/head',
  hc: 'http://www.hancom.co.kr/hwpml/2011/core',
  opf: 'http://www.idpf.org/2007/opf/',
}
const children = (el, tag) => [...el.children].filter((n) => n.localName === tag)
const all = (el, tag) => (el ? [...el.getElementsByTagNameNS('*', tag)] : [])
const first = (el, tag) => el?.getElementsByTagNameNS('*', tag)[0]
const attr = (el, k, f = '') => el?.getAttribute(k) ?? f
const byID = (xml, tag) => new Map(all(xml, tag).map((e) => [attr(e, 'id'), e]))
const html = (tag) => document.createElement(tag)
const validColor = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '')
const alignMap = {
  JUSTIFY: 'justify',
  CENTER: 'center',
  LEFT: 'left',
  RIGHT: 'right',
  DISTRIBUTE: 'justify',
}
function parse(bytes) {
  const s = strFromU8(bytes)
  if (/<!DOCTYPE|<!ENTITY/i.test(s)) throw Error('DTD')
  const doc = new DOMParser().parseFromString(s, 'application/xml')
  if (first(doc, 'parsererror')) throw Error('XML')
  return doc
}
// Keep all package entries so unedited binary objects and document metadata survive.
export function unzipHwpx(bytes) {
  const seen = new Set()
  let total = 0,
    count = 0
  const files = unzipSync(bytes, {
    filter(f) {
      if (
        seen.has(f.name) || ++count > 4000 ||
        (total += f.originalSize) > 160 * 1024 * 1024 ||
        f.originalSize > 65 * 1024 * 1024 ||
        /(^|\/|\\)\.\.(\/|\\)|^[/\\]|^__proto__$/.test(f.name)
      )
        throw Error('ZIP')
      seen.add(f.name)
      return true
    },
  })
  if (Object.keys(files).some((k) => /signatures?\.xml$|encryption\.xml$/i.test(k)))
    throw Error('서명 또는 암호 문서')
  return files
}
function unpack(files) {
  const head = parse(files['Contents/header.xml'])
  const manifest = parse(files['Contents/content.hpf'])
  const hrefs = new Map(
    all(manifest, 'item').map((e) => {
      let href = attr(e, 'href').replace(/^\.\//, '').replace(/^\//, '')
      if (!files[href]) href = 'Contents/' + href
      return [attr(e, 'id'), href]
    }),
  )
  const sectionNames = Object.keys(files)
    .filter((k) => /^Contents\/section\d+\.xml$/i.test(k))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const spine = all(manifest, 'itemref')
    .map((n) => hrefs.get(attr(n, 'idref')))
    .filter((s) => sectionNames.includes(s))
  const sections = [...new Set([...spine, ...sectionNames])].map((path) => ({
    path,
    xml: parse(files[path]),
  }))
  if (
    !sections.length ||
    !first(head, 'charPr') ||
    sections.some((s) => s.xml.documentElement.localName !== 'sec')
  )
    throw Error('HWPX')
  return { files, head, manifest, hrefs, sections, refs: [], complex: sections.length > 1 }
}
// Keep private fields out of the editable DOM. Only the original package
// contains the native field data. Never export a flattened copy of it.
function maskPrivateFields(xml, masks) {
  if (!all(xml, 'fieldBegin').some(el => attr(el, 'type') === 'PRIVATE_INFO')) return
  const stack = []
  for (const el of xml.getElementsByTagName('*')) {
    if (el.localName === 'fieldBegin') {
      if (attr(el, 'type') === 'PRIVATE_INFO') {
        if (!stack.length) masks.set(el, 'start')
        stack.push(attr(el, 'id'))
      } else if (stack.length) stack.push(attr(el, 'id'))
    } else if (el.localName === 'fieldEnd' && stack.length) {
      const ref = attr(el, 'beginIDRef')
      if (!ref || ref === stack.at(-1)) stack.pop()
      masks.set(el, 'end')
    } else if (stack.length && ['t', 'pic', 'autoNum'].includes(el.localName)) {
      masks.set(el, 'hidden')
    }
  }
}
export function readHwpx(files) {
  const doc = unpack(files),
    { head, sections, refs } = doc
  const masks = new Map()
  for (const section of sections) maskPrivateFields(section.xml, masks)
  doc.privateFields = masks.size > 0
  const chars = byID(head, 'charPr'),
    paras = byID(head, 'paraPr'),
    borders = byID(head, 'borderFill')
  const p = (doc.page = { ...legacyPage })
  const area = first(sections[0].xml, 'pagePr'),
    m = first(area, 'margin')
  const toMM = (u) => Math.round((u * 25.4) / 72) / 100
  if (area && m) {
    const landscape = attr(area, 'landscape') === 'NARROWLY'
    const w = toMM(+attr(area, 'width')),
      h = toMM(+attr(area, 'height'))
    const l = toMM(+attr(m, 'left')),
      r = toMM(+attr(m, 'right'))
    const head = toMM(+attr(m, 'header')),
      foot = toMM(+attr(m, 'footer'))
    const top = toMM(+attr(m, 'top')),
      bottom = toMM(+attr(m, 'bottom')),
      gutter = toMM(+attr(m, 'gutter', '0'))
    const width = landscape ? Math.max(w, h) : w,
      height = landscape ? Math.min(w, h) : h
    if (
      width >= 70 &&
      width <= 600 &&
      height >= 70 &&
      height <= 600 &&
      width - l - r - gutter >= 35 &&
      height - top - bottom - head - foot >= 40 &&
      Math.min(l, r, head, foot, top, bottom, gutter) >= 0
    )
      Object.assign(p, {
        width,
        height,
        left: l,
        right: r,
        top, bottom, head, foot, gutter,
      })
  }
  for (const tag of ['header', 'footer']) {
    const items = all(sections[0].xml, tag)
    if (!items.length) continue
    const el = items.find((n) => attr(n, 'applyPageType') === 'BOTH') || items[0]
    const parasIn = all(el, 'p')
    const pr = paras.get(attr(parasIn[0], 'paraPrIDRef'))
    const align = alignMap[attr(first(pr, 'align'), 'horizontal')]
    p[tag + 'Align'] = align === 'center' || align === 'right' ? align : 'left'
    p[tag] = parasIn
      .map((para) =>
        [...para.getElementsByTagName('*')]
          .map((n) =>
            masks.has(n) ? '' : n.localName === 't'
              ? n.textContent
              : n.localName === 'autoNum' && attr(n, 'numType') === 'PAGE'
                ? '{쪽}'
                : '',
          )
          .join(''),
      )
      .join(' ')
    if (items.length > 1 || parasIn.length > 1) doc.complex = true
  }
  const faces = byID(
    all(head, 'fontface').find((e) => attr(e, 'lang') === 'HANGUL'),
    'font',
  )
  // A stable reference lets us reuse the original XML for unmodified nodes.
  function link(el, xml) {
    el.dataset.ref = refs.length
    refs.push({ xml, markup: el.outerHTML })
    return el
  }
  function runStyle(span, id) {
    const c = chars.get(id)
    if (!c) return
    const s = span.style
    span.dataset.char = id
    const face = attr(faces.get(attr(first(c, 'fontRef'), 'hangul')), 'face')
    if (face)
      s.fontFamily =
        '"' +
        face.replace(/["\\]/g, '') +
        '", ' +
        (/바탕|명조/.test(face) ? 'Batang,serif' : '"Malgun Gothic",sans-serif')
    s.fontSize = Math.max(1, Math.min(250, +attr(c, 'height', 1100) / 100)) + 'pt'
    s.color = validColor(attr(c, 'textColor'))
    s.backgroundColor = validColor(attr(c, 'shadeColor'))
    const ratio = +attr(first(c, 'ratio'), 'hangul')
    if (ratio && ratio !== 100) span.dataset.ratio = Math.min(200, Math.max(50, ratio))
    const spacing = +attr(first(c, 'spacing'), 'hangul')
    if (spacing) s.letterSpacing = spacing / 100 + 'em'
    if (first(c, 'supscript')) s.verticalAlign = 'super'
    if (first(c, 'subscript')) s.verticalAlign = 'sub'
    if (first(c, 'bold')) s.fontWeight = 'bold'
    if (first(c, 'italic')) s.fontStyle = 'italic'
    const u = attr(first(c, 'underline'), 'type', 'NONE') !== 'NONE',
      d = attr(first(c, 'strikeout'), 'shape', 'NONE') !== 'NONE'
    if (u || d) s.textDecoration = (u ? 'underline ' : '') + (d ? 'line-through' : '')
  }
  function renderTable(tbl) {
    const t = html('table'),
      body = t.appendChild(html('tbody'))
    const width = +attr(first(tbl, 'sz'), 'width') || 42520
    t.style.width = Math.min(676, Math.max(32, width / 75)) + 'px'
    for (const tr of children(tbl, 'tr')) {
      const row = body.insertRow()
      for (const tc of children(tr, 'tc')) {
        const cell = row.insertCell(),
          span = children(tc, 'cellSpan')[0]
        cell.colSpan = +attr(span, 'colSpan', 1)
        cell.rowSpan = Math.max(1, +attr(span, 'rowSpan', 1))
        const w = +attr(children(tc, 'cellSz')[0], 'width')
        const h = +attr(children(tc, 'cellSz')[0], 'height')
        if (h > 0 && h < 375000) cell.style.height = h / 75 + 'px'
        if (w) cell.style.width = Math.min(100, (w / width) * 100) + '%'
        readBorders(cell, borders.get(attr(tc, 'borderFillIDRef')))
        cell.style.backgroundColor = validColor(
          attr(first(borders.get(attr(tc, 'borderFillIDRef')), 'winBrush'), 'faceColor'),
        )
        const sub = first(tc, 'subList')
        if (sub) for (const p of children(sub, 'p')) cell.append(renderP(p))
        link(cell, tc)
      }
    }
    const g = grid(t)
    if (g.n > 0) {
      const bounds = [0]
      bounds[g.n] = 100
      for (const c of [...g.cells].sort((a, b) => a.x - b.x)) {
        if (bounds[c.x] != null && bounds[c.r] == null && c.td.style.width)
          bounds[c.r] = bounds[c.x] + parseFloat(c.td.style.width)
      }
      const cg = document.createElement('colgroup')
      for (let i = 0; i < g.n; i++) {
        let j = i + 1
        while (bounds[j] == null) j++
        if (bounds[i + 1] == null) bounds[i + 1] = bounds[i] + (bounds[j] - bounds[i]) / (j - i)
        const col = document.createElement('col')
        col.style.width = Math.max(0.1, bounds[i + 1] - bounds[i]) + '%'
        cg.append(col)
      }
      t.prepend(cg)
    }
    return link(t, tbl)
  }
  function control(x) {
    const tag = x.localName
    if (doc.privateFields && tag === 'ctrl') {
      if (masks.get(first(x, 'fieldBegin')) === 'start') {
        const mask = html('span')
        mask.className = 'object'
        mask.title = '한글에서 보호한 글자'
        mask.textContent = '*****'
        return mask
      }
      if (masks.get(first(x, 'fieldEnd')) === 'end') return null
    }
    if (tag === 'ctrl' && (first(x, 'header') || first(x, 'footer'))) return null
    if (tag === 'tbl') return renderTable(x)
    if (tag === 'secPr' || (tag === 'ctrl' && first(x, 'colPr'))) return null
    if (tag === 'pic') {
      const path = doc.hrefs.get(attr(first(x, 'img'), 'binaryItemIDRef'))
      if (files[path] && /\.(png|jpe?g|bmp|gif|webp)$/i.test(path)) {
        const img = html('img')
        img.src = URL.createObjectURL(new Blob([files[path]]))
        if (first(x, 'shapeComment')?.textContent === 'QR 코드') img.dataset.qr = 'true'
        img.alt = img.dataset.qr ? 'QR 코드' : '그림'
        loadPicture(img, x)
        return link(img, x)
      }
    }
    doc.complex = true
    const tagEl = html('span')
    tagEl.className = 'object'
    tagEl.contentEditable = 'false'
    tagEl.textContent =
      '[' + ({ pic: '그림', equation: '수식', ctrl: '조판 부호', rect: '글상자' }[tag] || '개체') + ']'
    return link(tagEl, x)
  }
  function renderP(p) {
    const el = html(first(p, 'tbl') ? 'div' : 'p'),
      pr = paras.get(attr(p, 'paraPrIDRef'))
    el.style.textAlign = alignMap[attr(first(pr, 'align'), 'horizontal')] || 'left'
    const line = first(pr, 'lineSpacing')
    if (attr(line, 'type') === 'PERCENT')
      el.style.lineHeight = Math.max(0.5, Math.min(6, +attr(line, 'value') / 100))
    for (const [side, name] of [
      ['top', 'prev'],
      ['bottom', 'next'],
      ['left', 'left'],
      ['right', 'right'],
    ]) {
      const v = +attr(first(first(pr, 'margin'), name), 'value')
      if (v > 0) el.style.setProperty('margin-' + side, Math.min(300, v / 100) + 'pt')
    }
    const indent = +attr(first(first(pr, 'margin'), 'intent'), 'value')
    if (indent) el.style.textIndent = indent / 100 + 'pt'
    if (attr(p, 'pageBreak') === '1') el.className = 'pageBreak'
    for (const run of children(p, 'run')) {
      for (const x of run.children) {
        if (masks.has(x)) continue
        if (x.localName === 't') {
          const span = html('span')
          runStyle(span, attr(run, 'charPrIDRef'))
          for (const child of x.childNodes) {
            if (child.nodeType === 3 || child.nodeType === 4) span.append(child.data)
            else if (child.localName === 'lineBreak') span.append(html('br'))
            else if (child.localName === 'tab') span.append('\t')
            else if (child.localName === 'nbSpace' || child.localName === 'fwSpace') span.append(' ')
            else if (child.localName === 'hyphen') span.append('-')
          }
          if (span.hasChildNodes()) el.append(span)
        } else {
          const node = control(x)
          if (node) el.append(node)
        }
      }
    }
    if (!el.hasChildNodes()) el.append(html('br'))
    return link(el, p)
  }
  doc.body = document.createDocumentFragment()
  for (const sec of sections) {
    const target = sections.length > 1 ? html('section') : doc.body
    for (const p of children(sec.xml.documentElement, 'p')) target.append(renderP(p))
    if (target !== doc.body) doc.body.append(target)
  }
  return doc
}
const xmlText = (doc) =>
  strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      new XMLSerializer().serializeToString(doc.documentElement),
  )
function attrs(el, obj) {
  for (const [k, v] of Object.entries(obj)) el.setAttribute(k, String(v))
  return el
}
function make(doc, name, obj = {}, prefix = 'hp') {
  return attrs(doc.createElementNS(ns[prefix], prefix + ':' + name), obj)
}
function rgb(str) {
  const a = str?.match(/[0-9]+/g)
  if (!a || (a.length === 4 && a[3] === '0')) return 'none'
  return (
    '#' +
    a
      .slice(0, 3)
      .map((x) => (+x).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}
function properties(head) {
  const cache = new Map()
  function add(group, tag, base, settings, fn) {
    const key = JSON.stringify([tag, base, settings])
    if (cache.has(key)) return cache.get(key)
    const root = first(head, group),
      items = children(root, tag)
    const el = (items.find((x) => attr(x, 'id') === String(base)) || items[0]).cloneNode(true)
    const id = items.reduce((a, n) => Math.max(a, +attr(n, 'id')), 0) + 1
    attrs(el, { id })
    fn(el)
    root.append(el)
    attrs(root, { itemCnt: items.length + 1 })
    cache.set(key, id)
    return id
  }
  function font(ref, face) {
    for (const group of all(head, 'fontface')) {
      const lang = attr(group, 'lang').toLowerCase(),
        items = children(group, 'font')
      let f = items.find((n) => attr(n, 'face') === face)
      if (!f) {
        const id = items.reduce((a, x) => Math.max(a, +attr(x, 'id')), 0) + 1
        f = make(head, 'font', { id, face, type: 'TTF', isEmbedded: 0 }, 'hh')
        group.append(f)
        attrs(group, { fontCnt: items.length + 1 })
      }
      ref.setAttribute(lang, attr(f, 'id'))
    }
  }
  function char(el) {
    const cs = getComputedStyle(el),
      face = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()
    let deco = '',
      bg = 'none'
    for (let n = el; n && n.id !== 'editor' && n.tagName !== 'TD'; n = n.parentElement) {
      const s = getComputedStyle(n)
      deco += s.textDecorationLine
      if (bg === 'none') bg = rgb(s.backgroundColor)
    }
    const props = {
      height: Math.round(parseFloat(cs.fontSize) * 75),
      textColor: rgb(cs.color),
      shadeColor: bg,
    }
    const spacing = Math.max(
        -50,
        Math.min(50, Math.round((100 * parseFloat(cs.letterSpacing)) / parseFloat(cs.fontSize)) || 0),
      ),
      level = cs.verticalAlign,
      ratio = Number(el.closest('[data-ratio]')?.dataset.ratio || 100)
    const b = +cs.fontWeight >= 600,
      i = cs.fontStyle === 'italic',
      u = deco.includes('underline'),
      d = deco.includes('line-through')
    return add(
      'charProperties',
      'charPr',
      el.closest('[data-char]')?.dataset.char || 0,
      [props, face, b, i, u, d, spacing, level, ratio],
      (c) => {
        attrs(c, props)
        const ratioNode = first(c, 'ratio')
        if (ratioNode) for (const a of ratioNode.attributes) a.value = Math.round(ratio)
        const sp = first(c, 'spacing')
        if (sp) for (const a of sp.attributes) a.value = spacing
        for (const tag of ['supscript', 'subscript']) first(c, tag)?.remove()
        if (level === 'super' || level === 'sub')
          c.append(make(head, level === 'super' ? 'supscript' : 'subscript', {}, 'hh'))
        font(first(c, 'fontRef'), face)
        for (const [tag, on] of [
          ['italic', i],
          ['bold', b],
        ]) {
          first(c, tag)?.remove()
          if (on) c.insertBefore(make(head, tag, {}, 'hh'), first(c, 'underline'))
        }
        const ul = first(c, 'underline'),
          strike = first(c, 'strikeout')
        if (ul) attrs(ul, { type: u ? 'BOTTOM' : 'NONE' })
        if (strike) attrs(strike, { shape: d ? 'SOLID' : 'NONE' })
      },
    )
  }
  function para(el, base) {
    const s = getComputedStyle(el),
      horizontal = { justify: 'JUSTIFY', right: 'RIGHT', center: 'CENTER' }[s.textAlign] || 'LEFT'
    const line = Math.round((parseFloat(s.lineHeight) / parseFloat(s.fontSize)) * 100) || 160
    const margins = {
      prev: parseFloat(s.marginTop) || 0,
      next: parseFloat(s.marginBottom) || 0,
      left: parseFloat(s.marginLeft) || 0,
      right: parseFloat(s.marginRight) || 0,
      intent: parseFloat(s.textIndent) || 0,
    }
    return add('paraProperties', 'paraPr', base, [horizontal, line, margins], (p) => {
      attrs(first(p, 'align'), { horizontal })
      for (const x of all(p, 'lineSpacing')) attrs(x, { type: 'PERCENT', value: line })
      for (const x of all(p, 'margin'))
        for (const [side, v] of Object.entries(margins)) {
          const y = first(x, side)
          if (y) attrs(y, { value: Math.round(v * 75) })
        }
    })
  }
  function border(cell) {
    const base = cell?.dataset.borderRef
    const changed = cell?.dataset.border?.split(' ') || []
    const lines = JSON.parse(cell?.dataset.edges || '{}')
    if (cell && !base && !lines.top && cell.parentElement.rowIndex === 0)
      lines.top = { type: 'SOLID', width: '0.6 mm', color: '#446a9b' }
    const color = cell ? rgb(getComputedStyle(cell).backgroundColor) : 'none'
    const paint = !base || cell.dataset.fill
    if (!paint && !changed.length) return base
    return add('borderFills', 'borderFill', base || 2, [color, paint, lines, changed], (el) => {
      for (const side of ['left', 'right', 'top', 'bottom']) {
        if (base && !changed.includes(side)) continue
        const line = first(el, side + 'Border') || el.appendChild(make(head, side + 'Border', {}, 'hh'))
        attrs(line, lines[side] || { type: 'SOLID', width: '0.12 mm', color: '#A9B6C6' })
      }
      if (!paint) return
      first(el, 'fillBrush')?.remove()
      if (color !== 'none')
        el.appendChild(make(head, 'fillBrush', {}, 'hc')).append(
          make(head, 'winBrush', { faceColor: color, hatchColor: '#999999', alpha: 0 }, 'hc'),
        )
    })
  }
  function storyPara(alignment) {
    return add('paraProperties', 'paraPr', 0, ['story', alignment], (p) => {
      attrs(first(p, 'align'), { horizontal: alignment.toUpperCase() })
      for (const x of all(p, 'lineSpacing')) attrs(x, { type: 'PERCENT', value: 120 })
    })
  }
  return { char, para, border, storyPara }
}
export function writeHwpx(editor, source, name, layout = defaultPage, protection) {
  if (source?.privateFields || source?.unsupportedWrite) throw Error('보호 설정을 유지하려면 한글에서 저장해 주세요.')
  const fresh = !source
  const doc = source || unpack(unzipHwpx(Uint8Array.from(atob(skeleton), (x) => x.charCodeAt(0))))
  const { sections, refs } = doc,
    head = doc.head.cloneNode(true),
    manifest = doc.manifest.cloneNode(true)
  const files = { ...doc.files },
    prop = properties(head)
  const ref = (el) => refs[el?.dataset?.ref]
  const unchanged = (el) => ref(el)?.markup === el.outerHTML
  let serial = Date.now() % 1000000000
  const nextID = () => ++serial
  let qrNumber = 0
  function embedQr(img) {
    const base64 = img.src.split(',')[1]
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    let id, path
    do {
      id = 'sejongQR' + ++qrNumber
      path = 'BinData/' + id + '.png'
    } while (doc.hrefs.has(id) || files[path])
    const items = first(manifest, 'manifest')
    if (!items) throw Error('문서에 그림을 등록할 수 없습니다.')
    files[path] = bytes
    items.append(make(manifest, 'item', { id, href: path, 'media-type': 'image/png', isEmbeded: 1 }, 'opf'))
    return id
  }
  const picture = pictureWriter({ files, manifest, hrefs: doc.hrefs, nextID, make, attrs })
  const sectionEls = [...editor.children].filter((x) => x.tagName === 'SECTION')
  if (
    sections.length > 1 &&
    (sectionEls.length !== sections.length || sectionEls.length !== editor.childNodes.length)
  )
    throw Error('구역 경계가 변경되었습니다. 구역 삭제를 되돌려 주세요.')
  for (const [idx, section] of sections.entries()) {
    const xml = section.xml.cloneNode(true),
      root = xml.documentElement
    const node = (tag, obj) => make(xml, tag, obj)
    const oldFirst = children(root, 'p')[0]
    const sectRun = children(oldFirst, 'run').find((r) => first(r, 'secPr'))
    const page = first(sectRun, 'pagePr'),
      m = first(page, 'margin')
    const unit = (mm) => Math.round((mm * 7200) / 25.4)
    if ((fresh || layout.paperChanged) && page && m) {
      const p = layout,
        land = p.width > p.height
      attrs(page, {
        width: unit(Math.min(p.width, p.height)),
        height: unit(Math.max(p.width, p.height)),
        landscape: land ? 'NARROWLY' : 'WIDELY',
      })
      attrs(m, {
        left: unit(p.left),
        right: unit(p.right),
        top: unit(p.top),
        bottom: unit(p.bottom),
        header: unit(p.head),
        footer: unit(p.foot),
        gutter: unit(p.gutter),
      })
    }
    const stories = all(xml, 'ctrl').filter(
      (x) => children(x, 'header').length || children(x, 'footer').length,
    )
    function story(tag) {
      const ctrl = node('ctrl')
      const body = ctrl.appendChild(node(tag, { id: nextID(), applyPageType: 'BOTH' }))
      const sub = body.appendChild(
        node('subList', {
          id: '',
          textDirection: 'HORIZONTAL',
          lineWrap: 'BREAK',
          vertAlign: tag === 'header' ? 'TOP' : 'BOTTOM',
          linkListIDRef: 0,
          linkListNextIDRef: 0,
          textWidth: unit(layout.width - layout.left - layout.right - layout.gutter),
          textHeight: unit(tag === 'header' ? layout.top + layout.head : layout.bottom + layout.foot),
          hasTextRef: 0,
          hasNumRef: 0,
        }),
      )
      const p = sub.appendChild(
        node('p', {
          id: nextID(),
          paraPrIDRef: prop.storyPara(layout[tag + 'Align']),
          styleIDRef: 0,
          pageBreak: 0,
          columnBreak: 0,
          merged: 0,
        }),
      )
      const run = p.appendChild(node('run', { charPrIDRef: 0 }))
      for (const part of layout[tag].split(/(\{쪽\})/g)) {
        if (part === '{쪽}') {
          const auto = run
            .appendChild(node('ctrl'))
            .appendChild(node('autoNum', { num: 1, numType: 'PAGE' }))
          auto.append(
            node('autoNumFormat', {
              type: 'DIGIT',
              userChar: '',
              prefixChar: '',
              suffixChar: '',
              supscript: 0,
            }),
          )
        } else if (part) run.appendChild(node('t')).textContent = part
      }
      return ctrl
    }
    const seen = new Set()
    function qrPicture(img) {
      const id = embedQr(img)
      const length = Math.max(1, img.width) * 75
      const native = (img.naturalWidth || img.width) * 75
      const scale = length / native
      const size = { width: length, height: length }
      const zero = { left: 0, right: 0, top: 0, bottom: 0 }
      const core = (tag, values) => make(xml, tag, values, 'hc')
      const picture = node('pic', {
        id: nextID(), zOrder: qrNumber, numberingType: 'PICTURE', textWrap: 'TOP_AND_BOTTOM',
        textFlow: 'BOTH_SIDES', lock: 0, dropcapstyle: 'None', href: '', groupLevel: 0,
        instid: nextID(), reverse: 0,
      })
      const render = node('renderingInfo')
      const matrix = (tag, k = 1) => core(tag, { e1:k, e2:0, e3:0, e4:0, e5:k, e6:0 })
      render.append(matrix('transMatrix'), matrix('scaMatrix', scale), matrix('rotMatrix'))
      const rect = node('imgRect')
      rect.append(core('pt0', {x:0,y:0}), core('pt1', {x:native,y:0}),
        core('pt2', {x:native,y:native}), core('pt3', {x:0,y:native}))
      const comment = node('shapeComment')
      comment.textContent = 'QR 코드'
      picture.append(
        node('offset', {x:0,y:0}), node('orgSz', {width:native,height:native}), node('curSz', size),
        node('flip', {horizontal:0,vertical:0}),
        node('rotationInfo', {angle:0,centerX:Math.round(length/2),centerY:Math.round(length/2),rotateimage:1}),
        render, rect, node('imgClip', {left:0,right:native,top:0,bottom:native}), node('inMargin', zero),
        node('imgDim', {dimwidth:native,dimheight:native}),
        core('img', {binaryItemIDRef:id,bright:0,contrast:0,effect:'REAL_PIC',alpha:0}),
        node('effects'), node('sz', {...size,widthRelTo:'ABSOLUTE',heightRelTo:'ABSOLUTE',protect:0}),
        node('pos', {
          treatAsChar:1,affectLSpacing:0,flowWithText:1,allowOverlap:0,holdAnchorAndSO:0,
          vertRelTo:'PARA',horzRelTo:'COLUMN',vertAlign:'TOP',horzAlign:'LEFT',vertOffset:0,horzOffset:0,
        }),
        node('outMargin', zero), comment,
      )
      return picture
    }
    function table(t) {
      const orig = ref(t)?.xml
      if (orig && unchanged(t)) return orig.cloneNode(true)
      const shape = grid(t),
        rows = shape.rows,
        ncol = shape.n
      const factor = t.getBoundingClientRect().width / t.offsetWidth || 1
      const width = Math.round(t.offsetWidth * 75)
      const dimensions = (c) => ({
        width: Math.max(1, Math.round((c.getBoundingClientRect().width / factor) * 75)),
        height: Math.max(1, Math.round((c.getBoundingClientRect().height / factor) * 75)),
      })
      if (
        orig &&
        !t.dataset.structure &&
        +attr(orig, 'rowCnt') === rows.length &&
        rows.every((r) => [...r.cells].every((c) => ref(c)))
      ) {
        const copy = orig.cloneNode(true)
        if (t.dataset.sized)
          attrs(children(copy, 'sz')[0], {
            width,
            height: t.offsetHeight * 75,
            widthRelTo: 'ABSOLUTE',
            heightRelTo: 'ABSOLUTE',
          })
        rows.forEach((r, i) =>
          [...r.cells].forEach((cell, j) => {
            const tc = children(children(copy, 'tr')[i], 'tc')[j],
              sub = first(tc, 'subList')
            if (t.dataset.sized) attrs(children(tc, 'cellSz')[0], dimensions(cell))
            if (cell.dataset.fill || cell.dataset.border)
              attrs(tc, { borderFillIDRef: prop.border(cell) })
            if (unchanged(cell)) return
            sub.replaceChildren(...blocks(cell))
            attrs(tc, { dirty: 1 })
          }),
        )
        return copy
      }
      const line = prop.border()
      const tbl = node('tbl', {
        id: nextID(),
        zOrder: 0,
        numberingType: 'TABLE',
        textWrap: 'TOP_AND_BOTTOM',
        textFlow: 'BOTH_SIDES',
        lock: 0,
        dropcapstyle: 'None',
        pageBreak: 'CELL',
        repeatHeader: 0,
        rowCnt: rows.length,
        colCnt: ncol,
        cellSpacing: 0,
        borderFillIDRef: line,
        noAdjust: 0,
      })
      const margin = { left: 510, right: 510, top: 340, bottom: 340 }
      tbl.append(
        node('sz', {
          width,
          widthRelTo: 'ABSOLUTE',
          height: Math.max(1000, Math.round(t.offsetHeight * 75)),
          heightRelTo: 'ABSOLUTE',
          protect: 0,
        }),
        node('pos', {
          treatAsChar: 1,
          affectLSpacing: 0,
          flowWithText: 1,
          allowOverlap: 0,
          holdAnchorAndSO: 0,
          vertRelTo: 'PARA',
          horzRelTo: 'COLUMN',
          vertAlign: 'TOP',
          horzAlign: 'LEFT',
          vertOffset: 0,
          horzOffset: 0,
        }),
        node('outMargin', { left: 0, right: 0, top: 0, bottom: 0 }),
        node('inMargin', margin),
      )
      rows.forEach((row, i) => {
        const tr = tbl.appendChild(node('tr'))
        ;[...row.cells].forEach((c, j) => {
          const fill = prop.border(c)
          const tc = tr.appendChild(
            node('tc', {
              name: '',
              header: 0,
              hasMargin: 0,
              protect: 0,
              editable: 0,
              dirty: 1,
              borderFillIDRef: fill,
            }),
          )
          const sub = tc.appendChild(
            node('subList', {
              id: '',
              textDirection: 'HORIZONTAL',
              lineWrap: 'BREAK',
              vertAlign: 'CENTER',
              linkListIDRef: 0,
              linkListNextIDRef: 0,
              textWidth: 0,
              textHeight: 0,
              hasTextRef: 0,
              hasNumRef: 0,
            }),
          )
          sub.append(...blocks(c))
          const dims = dimensions(c)
          tc.append(
            node('cellAddr', { colAddr: shape.byCell.get(c).x, rowAddr: i }),
            node('cellSpan', { colSpan: c.colSpan, rowSpan: c.rowSpan }),
            node('cellSz', dims),
            node('cellMargin', margin),
          )
        })
      })
      return tbl
    }
    function paragraph(el, nodes) {
      const original = ref(el)?.xml,
        old = original?.localName === 'p' && !seen.has(original) ? original : null
      if (old) {
        seen.add(old)
        if (unchanged(el)) {
          const copy = old.cloneNode(true)
          // Section settings are reattached to the first paragraph, even after a reorder.
          if (first(copy, 'secPr'))
            for (const run of children(copy, 'run')) {
              for (const n of [...run.children])
                if (n.localName === 'secPr' || (n.localName === 'ctrl' && first(n, 'colPr'))) n.remove()
              if (!run.childElementCount) run.remove()
            }
          if (copy.childElementCount) return copy
        }
      }
      const p = old
        ? old.cloneNode(false)
        : node('p', { id: nextID(), styleIDRef: 0, columnBreak: 0, merged: 0 })
      attrs(p, {
        paraPrIDRef: prop.para(el, attr(old, 'paraPrIDRef', '0')),
        pageBreak: el.classList.contains('pageBreak') ? 1 : 0,
      })
      function run(id) {
        return p.appendChild(node('run', { charPrIDRef: id }))
      }
      function text(value, parent) {
        const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b]/g, '')
        const t = run(prop.char(parent)).appendChild(node('t'))
        for (const part of clean.split(/([\n\t])/))
          if (part)
            t.append(
              part === '\n'
                ? node('lineBreak')
                : part === '\t'
                  ? node('tab', { width: 4000, leader: 0, type: 1 })
                  : part,
            )
      }
      function visit(n) {
        if (n.nodeType === 3) return text(n.data, n.parentElement)
        if (n.nodeType !== 1) return
        if (n.tagName === 'TABLE') {
          const r = run(0)
          r.append(table(n), node('t'))
          return
        }
        if (n.tagName === 'BR') {
          if (n.nextSibling) text('\n', n.parentElement)
          return
        }
        if (!n.dataset.picture && n.matches('img[data-qr]') && n.src.startsWith('data:image/png;base64,')) {
          run(0).append(qrPicture(n), node('t'))
          return
        }
        if (n.tagName === 'IMG') {
          run(0).append(picture(n, ref(n)?.xml, xml), node('t'))
          return
        }
        if (n.matches('.object') && ref(n)) {
          run(0).append(ref(n).xml.cloneNode(true))
          return
        }
        if (n.matches('ul,ol')) return
        for (const child of n.childNodes) visit(child)
      }
      if (el.tagName === 'LI')
        text(
          el.parentElement.tagName === 'OL' ? [...el.parentElement.children].indexOf(el) + 1 + '. ' : '• ',
          el,
        )
      nodes.forEach(visit)
      if (!p.childElementCount) run(prop.char(el)).append(node('t'))
      return p
    }
    function blocks(container) {
      const out = []
      let pending = []
      function flush() {
        if (pending.length) {
          out.push(paragraph(container, pending))
          pending = []
        }
      }
      for (const el of container.childNodes) {
        if (el.nodeType !== 1) {
          pending.push(el)
          continue
        }
        if (el.matches('ul,ol,section')) {
          flush()
          out.push(...blocks(el))
        } else if (el.matches('div,blockquote') && el.querySelector(':scope > p,:scope > div')) {
          flush()
          out.push(...blocks(el))
        } else if (el.matches('p,div,h1,h2,h3,li,blockquote')) {
          flush()
          out.push(paragraph(el, [...el.childNodes]))
          if (el.tagName === 'LI')
            for (const sub of el.children) if (sub.matches('ul,ol')) out.push(...blocks(sub))
        } else if (el.tagName === 'TABLE') {
          flush()
          out.push(paragraph(el, [el]))
        } else pending.push(el)
      }
      flush()
      if (!out.length) out.push(paragraph(container, []))
      return out
    }
    const contents = blocks(sections.length > 1 ? sectionEls[idx] : editor)
    for (const para of contents)
      for (const ctrl of all(para, 'ctrl'))
        if (children(ctrl, 'header').length || children(ctrl, 'footer').length) ctrl.remove()
    if (sectRun) {
      const control = sectRun.cloneNode(false)
      for (const x of sectRun.children)
        if (x.localName === 'secPr' || (x.localName === 'ctrl' && first(x, 'colPr')))
          control.append(x.cloneNode(true))
      if (layout.storyChanged) {
        for (const tag of ['header', 'footer']) if (layout[tag]) control.append(story(tag))
      } else for (const ctrl of stories) control.append(ctrl.cloneNode(true))
      contents[0].prepend(control)
    }
    root.replaceChildren(...contents)
    files[section.path] = xmlText(xml)
  }
  first(manifest, 'title')?.replaceChildren(name.replace(/\.hwpx$/i, ''))
  for (const meta of all(manifest, 'meta')) {
    const key = attr(meta, 'name')
    if (fresh && ['creator', 'lastsaveby', 'date'].includes(key)) meta.textContent = ''
    if ((fresh && key === 'CreatedDate') || key === 'ModifiedDate')
      meta.textContent = new Date().toISOString()
  }
  files['Contents/content.hpf'] = xmlText(manifest)
  files['Contents/header.xml'] = xmlText(head)
  files['Preview/PrvText.txt'] = strToU8(
    editor.innerText
      .replace(/\u200b/g, '')
      .replaceAll('\n', '\r\n')
      .slice(0, 8000),
  )
  return securePackage(files, protection)
}
