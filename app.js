import { defaultPage, createPages, mm, nameOf } from './pages.js'
import { dialogs } from './dialogs.js'
import { tables as setupTables } from './table.js'
import { createReader } from './reader.js'
import { setupPictures } from './pictures.js'
import { keyboard } from './keys.js'
import {
  FilePlus,
  FolderOpen,
  Save,
  Printer,
  Undo2,
  Redo2,
  Search,
  Settings,
  CircleHelp,
  Maximize,
  ChevronDown,
  ChevronUp,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Baseline,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  IndentDecrease,
  IndentIncrease,
  ArrowDownUp,
  Table2,
  Image,
  Shapes,
  Omega,
  PanelRight,
  LayoutList,
  MessageSquareText,
  BookOpen,
  FileText,
  Pencil,
  Ruler,
  X,
  Plus,
  Minus,
  ScanLine,
  File,
  Eye,
  Columns2,
  ClipboardCopy,
  Scissors,
  ClipboardPaste,
  TextSelect,
  Replace,
  BookOpenText,
  SpellCheck,
  Languages,
  TextCursorInput,
  LetterText,
  Pilcrow,
  Rows3,
  ListTree,
  Type,
  BookMarked,
  NotebookPen,
} from 'lucide'
import { readHwpx, writeHwpx } from './hwpx.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const ed = $('#editor'),
  paper = $('#paper'),
  scroll = $('#scroll'),
  pop = $('#popup'),
  dialog = $('dialog')
const icons = {
  new: FilePlus,
  open: FolderOpen,
  save: Save,
  saveAs: Save,
  print: Printer,
  undo: Undo2,
  redo: Redo2,
  find: Search,
  settings: Settings,
  help: CircleHelp,
  full: Maximize,
  down: ChevronDown,
  up: ChevronUp,
  bold: Bold,
  italic: Italic,
  underline: Underline,
  strikeThrough: Strikethrough,
  foreColor: Baseline,
  hiliteColor: Highlighter,
  justifyLeft: AlignLeft,
  justifyCenter: AlignCenter,
  justifyRight: AlignRight,
  justifyFull: AlignJustify,
  insertUnorderedList: List,
  insertOrderedList: ListOrdered,
  outdent: IndentDecrease,
  indent: IndentIncrease,
  spacing: ArrowDownUp,
  table: Table2,
  image: Image,
  shape: Shapes,
  symbol: Omega,
  dock: PanelRight,
  outline: ListTree,
  memo: MessageSquareText,
  read: Eye,
  info: FileText,
  edit: Pencil,
  ruler: Ruler,
  x: X,
  plus: Plus,
  minus: Minus,
  fit: ScanLine,
  page: File,
  dual: BookOpen,
  copy: ClipboardCopy,
  cut: Scissors,
  paste: ClipboardPaste,
  all: TextSelect,
  replace: Replace,
  spell: SpellCheck,
  hanja: Languages,
  columns: Columns2,
  text: LetterText,
  marks: Pilcrow,
  rows: Rows3,
  styles: Type,
  book: BookMarked,
  note: NotebookPen,
  letters: TextCursorInput,
}
const labels = {
  recent: '최근 파일 불러오기  ›',
  dark: '다크 모드',
  light: '라이트 모드',
  clearRecent: '목록 지우기',
  new: '새 문서',
  open: '불러오기',
  save: '저장하기',
  saveAs: '다른 이름으로 저장하기',
  print: '인쇄',
  undo: '되돌리기',
  redo: '다시 실행',
  find: '찾기',
  settings: '환경 설정',
  help: '도움말',
  full: '전체 화면',
  bold: '진하게',
  italic: '기울임',
  underline: '밑줄',
  strikeThrough: '취소선',
  foreColor: '글자 색',
  hiliteColor: '형광펜',
  justifyLeft: '왼쪽 정렬',
  justifyCenter: '가운데 정렬',
  justifyRight: '오른쪽 정렬',
  justifyFull: '양쪽 정렬',
  insertUnorderedList: '글머리표',
  insertOrderedList: '문단 번호',
  outdent: '내어쓰기',
  indent: '들여쓰기',
  spacing: '줄 간격',
  table: '표 만들기',
  image: '그림',
  shape: '도형',
  symbol: '문자표',
  outline: '문서 개요',
  memo: '메모',
  read: '읽기 모드',
  info: '문서 정보',
  edit: '편집 모드',
  ruler: '눈금자',
  x: '닫기',
  plus: '확대',
  minus: '축소',
  fit: '폭 맞춤',
  page: '한 쪽 보기',
  dual: '두 쪽 보기',
  copy: '복사하기',
  cut: '오려두기',
  paste: '붙이기',
  all: '모두 선택',
  replace: '찾아 바꾸기',
  spell: '맞춤법 검사',
  hanja: '한자로 바꾸기',
  columns: '다단 설정',
  marks: '조판 부호',
  rows: '줄·칸 추가하기',
  deleteRows: '줄·칸 지우기',
  properties: '표 / 셀 크기',
  equalH: '줄 높이를 같게',
  equalW: '칸 너비를 같게',
  split: '병합 셀 나누기',
  styles: '스타일',
  book: '책갈피',
  note: '각주',
  break: '쪽 나누기',
  text: '텍스트로 저장',
  rename: '파일 이름 바꾸기',
  margin: '편집 용지',
  number: '쪽 번호 매기기',
  header: '머리말 / 꼬리말',
  cell: '셀 합치기',
  border: '셀 테두리 / 배경',
  sort: '정렬',
  about: '세종대왕 정보',
  license: '오픈소스 라이선스',
  size: '글자 크기',
  font: '글꼴',
  prev: '이전',
  next: '다음',
  showReplace: '바꾸기 펼치기',
  closeFind: '닫기',
  zoom: '확대 / 축소',
  mode: '문서 모드',
  para: '문단 모양',
  chars: '글자 모양',
  removeFormat: '서식 지우기',
  sample: '예제 문서 열기',
}
const keys = {
  new: 'Alt+N',
  open: 'Alt+O',
  save: 'Ctrl+S',
  saveAs: 'Alt+V',
  print: 'Ctrl+P',
  undo: 'Ctrl+Z',
  redo: 'Ctrl+Shift+Z',
  table: 'Ctrl+N, T',
  symbol: 'Ctrl+F10',
  styles: 'F6',
  para: 'Alt+T',
  chars: 'Alt+L',
  rows: 'Alt+Insert',
  deleteRows: 'Alt+Delete',
  cell: 'M',
  split: 'S',
  equalW: 'W',
  equalH: 'H',
  properties: 'P',
  border: 'C',
  full: 'Ctrl+G, Z',
  fit: 'Ctrl+G, W',
  help: 'F1',
  image: 'Ctrl+N, I',
  note: 'Ctrl+N, N',
  header: 'Ctrl+N, H',
  number: 'Ctrl+N, P',
  spell: 'F8',
  margin: 'F7',
  find: 'Ctrl+F',
  replace: 'Ctrl+H',
  bold: 'Ctrl+B',
  italic: 'Ctrl+I',
  underline: 'Ctrl+U',
  copy: 'Ctrl+C',
  paste: 'Ctrl+V',
  cut: 'Ctrl+X',
  all: 'Ctrl+A',
  break: 'Ctrl+Enter',
}
const menus = {
  파일: 'new open recent sample - save saveAs text - print info',
  편집: 'undo redo - cut copy paste all - find replace',
  보기: 'edit read - ruler outline fit full - marks dual',
  입력: 'table image shape symbol - break book note',
  서식: 'styles font size - bold italic underline strikeThrough removeFormat - spacing para chars',
  쪽: 'margin columns break - header number',
  도구: 'spell hanja - info settings',
  표: 'table rows deleteRows - properties equalH equalW - cell split border sort',
  도움말: 'help about license',
}
const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
function icon(id, size = 18) {
  const paths = icons[id] || icons.file
  return paths
    ? '<svg width="' +
        size +
        '" height="' +
        size +
        '" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none" aria-hidden="true">' +
        paths
          .map(
            ([tag, a]) =>
              '<' +
              tag +
              ' ' +
              Object.entries(a)
                .map(([k, v]) => k + '="' + v + '"')
                .join(' ') +
              '/>',
          )
          .join('') +
        '</svg>'
    : ''
}
function button(id, html = '', cls = '', attrs = '') {
  if (id === '-') return '<span class="sep"></span>'
  const name = labels[id] || id
  return (
    '<button data-act="' +
    id +
    '" class="' +
    cls +
    '" title="' +
    name +
    (keys[id] ? '  (' + keys[id] + ')' : '') +
    '" aria-label="' +
    name +
    '" ' +
    attrs +
    '>' +
    (html || icon(id)) +
    '</button>'
  )
}
function strip(ids, size = 18) {
  return ids
    .split(' ')
    .map((id) => button(id, icon(id, size)))
    .join('')
}
function field(id, name, width) {
  return button(
    id,
    '<span>' + name + '</span>' + icon('down', 13),
    'field',
    'style="width:' + width + 'px"',
  )
}
$$('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon, 15)))
$('#quick').innerHTML = strip('- new open save print - undo redo')
$('#tools').innerHTML = strip('find settings help - full', 19)
$('#menus').innerHTML = Object.keys(menus)
  .map((s) => button(s, s, s === '편집' ? 'selected' : ''))
  .join('')
const split = (id) =>
  button(id, icon(id, 18) + icon('down', 12), ['foreColor', 'hiliteColor'].includes(id) ? 'paint' : 'twin')
$('#format').innerHTML =
  field('styles', '바탕글', 100) +
  field('font', '맑은 고딕', 143) +
  field('size', '11 pt', 87) +
  strip('- bold italic underline strikeThrough') +
  split('foreColor') +
  split('hiliteColor') +
  strip(
    '- justifyLeft justifyCenter justifyRight justifyFull - insertUnorderedList insertOrderedList outdent indent',
  ) +
  button('spacing', icon('spacing', 17) + '<span>160%</span>' + icon('down', 12), 'field twin') +
  strip('-') +
  split('table') +
  strip('image shape symbol')
$('#dock').innerHTML = strip('outline styles find - memo book - info', 19)
$('#searchButtons').innerHTML =
  button('prev', icon('up', 16)) +
  button('next', icon('down', 16)) +
  button('showReplace', icon('replace', 16)) +
  button('closeFind', icon('x', 16))
$('#stat').innerHTML =
  icon('page', 14) +
  '<span id="pages"></span><span class="sep"></span><span id="pos"></span><span class="sep"></span><span id="count"></span><span class="sep"></span><span id="inputMode">삽입</span><span class="sep"></span><span>한국어</span>'
$('#zoom').innerHTML =
  button('page', icon('page', 16), 'on') +
  button('fit', icon('fit', 17)) +
  strip('- minus', 15) +
  '<input id="slider" type="range" min="30" max="200" value="100" aria-label="화면 배율">' +
  strip('plus', 15) +
  button('zoom', '100%')
const get = (id) => document.querySelector('button[data-act="' + id + '"]')
get('foreColor').style.setProperty('--ink', '#e23237')
get('hiliteColor').style.setProperty('--ink', '#ffdf3e')
const fonts = [
  '맑은 고딕',
  '함초롬바탕',
  '함초롬돋움',
  '바탕',
  '돋움',
  '굴림',
  '궁서',
  'Noto Sans KR',
  'Noto Serif KR',
  'Arial',
  'Georgia',
  'Times New Roman',
]
const sizes = [8, 9, 10, 10.5, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 60, 72]
const styles = { 바탕글: 11, 본문: 11, 제목: 24, 소제목: 16, '개요 1': 14, '개요 2': 12 }
const colors = [
  '#000000',
  '#344352',
  '#687482',
  '#a5adba',
  '#d4dbe5',
  '#ffffff',
  '#b11c26',
  '#ec6925',
  '#f5c400',
  '#178352',
  '#1153ae',
  '#6935ba',
  '#ed3237',
  '#ff9c3f',
  '#ffec46',
  '#28b887',
  '#1976e6',
  '#b64cde',
  '#ffc9cd',
  '#ffddb8',
  '#fff4aa',
  '#bef3df',
  '#c9e4ff',
  '#e8d6ff',
]
let fileName,
  source,
  dirty = false,
  locked = false,
  savedRange,
  zoom = 100,
  fit = false,
  timer,
  updateTimer
const bridge = window.chrome?.webview
let pendingSave = false,
  revision = 0,
  formatCopy,
  previous = [],
  future = [],
  lastSnapshot,
  typing = 0
const tables = setupTables({
  ed,
  caret,
  changed,
  toast,
  modal,
  readonly: () => locked,
  act,
  active: current,
})
keyboard({
  ed,
  act,
  tables,
  closePop,
  dialog,
  toast,
  hide: () => ($('#toast').hidden = true),
  active: current,
  caret,
  selectRange,
  locked: () => locked,
})
const pages = createPages({
  ed,
  paper,
  scroll,
  zoom: () => reader.enabled ? reader.scale * 100 : zoom,
  onUpdate() {
    reader.layout()
    pageCount()
    ruler()
    tables.draw()
    pictures.draw()
  },
})
const reader = createReader({ scroll, paper, pages, pageCount, getZoom: () => zoom, act })
const pictures = setupPictures({
  ed, paper, tables, modal, dialog, popup, closePop, restore, selectRange,
  changed, toast, zoom: () => zoom / 100, pages,
})
const forms = dialogs({
  modal,
  pages,
  fonts,
  ed,
  changed,
  block: () => block(),
  current,
  range: () => savedRange.cloneRange(),
  selectRange,
  caret,
  restore,
  formatBlock,
  characters,
  sync,
  toast,
})
let recentPaths = []
function theme(which, persist = true) {
  document.documentElement.dataset.theme = which
  if (persist && bridge) bridge.postMessage('theme:' + which)
  if (!bridge)
    try {
      localStorage.setItem('sejong-theme', which)
    } catch {}
}
if (!bridge)
  try {
    theme(localStorage.getItem('sejong-theme') || 'light', false)
  } catch {}
function recentMenu() {
  const html = recentPaths.length
    ? recentPaths
        .map((file, i) => {
          const name = file.split(/[\\/]/).pop()
          return (
            '<button class="recentFile" data-act="recentFile" data-value="' +
            i +
            '" title="' +
            escape(file) +
            '">' +
            icon('info', 18) +
            '<span><b>' +
            escape(name) +
            '</b><small>' +
            escape(file) +
            '</small></span></button>'
          )
        })
        .join('') +
      '<hr>' +
      button('clearRecent', '목록 지우기')
    : '<p class="empty">최근에 연 문서가 없습니다.</p>'
  popup(get('파일'), '<strong class="menuLabel">최근 문서</strong>' + html)
}
function settingsMenu(anchor) {
  const dark = document.documentElement.dataset.theme === 'dark'
  popup(
    anchor,
    '<strong class="menuLabel">화면 테마</strong>' +
      button('light', '라이트 모드' + (dark ? '' : '　✓'), dark ? '' : 'on') +
      button('dark', '다크 모드' + (dark ? '　✓' : ''), dark ? 'on' : '') +
      '<hr>' +
      menuItems('ruler fit full - edit read'),
  )
}
function pageCount() {
  $('#pages').textContent = (reader.enabled ? reader.current : pages.currentPage()) + ' / ' + pages.count + ' 쪽'
}
function characters(values, ratio) {
  restore()
  const targets = tables.targets(),
    r = savedRange?.cloneRange()
  if (!r) return
  const decorate = (el) => {
    Object.assign(el.style, values)
    if (ratio !== 100) el.dataset.ratio = ratio
    else delete el.dataset.ratio
    el.removeAttribute('data-fit')
    el.style.removeProperty('--factor')
    el.style.removeProperty('--advance')
  }
  if (!targets.length && r.collapsed) {
    const span = document.createElement('span')
    decorate(span)
    span.textContent = '\u200b'
    r.insertNode(span)
    caret(span, true)
  } else {
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT),
      parts = []
    while (w.nextNode()) {
      const n = w.currentNode
      if (n.parentElement.closest('.object')) continue
      if (targets.length ? targets.includes(n.parentElement.closest('td')) : r.intersectsNode(n))
        parts.push([
          n,
          !targets.length && n === r.startContainer ? r.startOffset : 0,
          !targets.length && n === r.endContainer ? r.endOffset : n.length,
        ])
    }
    const spans = []
    for (const [n, i, j] of parts) {
      if (i >= j) continue
      if (j < n.length) n.splitText(j)
      const piece = i ? n.splitText(i) : n,
        par = piece.parentElement
      let span
      if (par.tagName === 'SPAN' && par.childNodes.length === 1) span = par
      else {
        span = document.createElement('span')
        if (par.hasAttribute('data-ratio') && par.childNodes.length > 1) {
          const before = par.cloneNode(false),
            after = par.cloneNode(false)
          while (par.firstChild !== piece) before.append(par.firstChild)
          while (piece.nextSibling) after.append(piece.nextSibling)
          if (before.childNodes.length) par.before(before)
          if (after.childNodes.length) par.after(after)
          span = par
        } else {
          piece.replaceWith(span)
          span.append(piece)
        }
      }
      decorate(span)
      spans.push(span)
    }
    if (spans.length && !targets.length) {
      const range = document.createRange()
      range.setStart(spans[0].firstChild, 0)
      range.setEnd(spans.at(-1).lastChild, spans.at(-1).lastChild.length)
      selectRange(range)
    }
  }
  changed()
  sync()
}
function manualBreak() {
  restore()
  if (current().closest('td')) return toast('표 밖에 커서를 놓아 주세요.')
  const range = savedRange.cloneRange()
  range.deleteContents()
  const p = block(),
    next = document.createElement('p')
  if (p !== ed && p.matches('p,li,div')) {
    range.setEnd(p, p.childNodes.length)
    next.append(range.extractContents())
    if (!p.textContent && !p.querySelector('img,table,br')) p.replaceChildren(document.createElement('br'))
    p.after(next)
  } else range.insertNode(next)
  if (!next.textContent && !next.querySelector('img,table,br'))
    next.replaceChildren(document.createElement('br'))
  next.className = 'pageBreak'
  caret(next)
  changed()
  pages.schedule(true)
}
paper.addEventListener('dblclick', (e) => {
  if (locked) return
  const y = ((e.clientY - paper.getBoundingClientRect().top) / (zoom / 100)) % pages.pitch
  if (y < pages.page.top * mm || (y > pages.height - pages.page.bottom * mm && y < pages.height))
    forms.story(y < pages.height / 2 ? 'header' : 'footer')
})

function snapshot() {
  const sel = getSelection(),
    cell = current().closest('td')
  return {
    html: ed.innerHTML,
    page: JSON.stringify(pages.page),
    position: [...ed.querySelectorAll('p,td,li')].indexOf(cell || block()),
    offset: sel.anchorOffset,
  }
}
function remember(e) {
  if (!lastSnapshot) return
  const now = Date.now(),
    isTyping = e?.inputType === 'insertText' || e?.inputType === 'insertCompositionText'
  const next = snapshot()
  if (next.html === lastSnapshot.html && next.page === lastSnapshot.page) return
  if (!isTyping || now - typing > 700 || next.position !== lastSnapshot.position) {
    previous.push(lastSnapshot)
    if (previous.length > Math.min(65, Math.max(2, Math.floor(8000000 / (next.html.length + 1)))))
      previous.shift()
  }
  lastSnapshot = next
  future = []
  typing = isTyping ? now : 0
}
function historyStep(redo) {
  const stack = redo ? future : previous
  if (!stack.length) return
  tables.clear()
  const item = stack.pop()
  ;(redo ? previous : future).push(snapshot())
  pictures.clear()
  ed.innerHTML = item.html
  pages.page = JSON.parse(item.page)
  pages.reflow()
  const el = ed.querySelectorAll('p,td,li')[item.position] || ed
  ed.focus({ preventScroll: true })
  caret(el, true)
  if (el !== ed) el.scrollIntoView({ block: 'nearest' })
  typing = 0
  lastSnapshot = snapshot()
  changed()
}
function nativeSave(name, bytes, as = false) {
  if (pendingSave) return
  const savedAt = revision
  pendingSave = { name, savedAt }
  const reader = new FileReader()
  reader.onload = () =>
    bridge.postMessage((as ? 'saveAs' : 'save') + '\n' + name + '\n' + reader.result.split(',')[1])
  reader.onerror = () => {
    pendingSave = false
    toast('파일을 만들 수 없습니다.')
  }
  reader.readAsDataURL(new Blob([bytes]))
}
bridge?.addEventListener('message', (e) => {
  if (e.data.startsWith('prefs\n')) {
    const [, which, ...paths] = e.data.split('\n')
    theme(which === 'dark' ? 'dark' : 'light', false)
    recentPaths = paths.filter(Boolean)
    return
  }
  const [action, name, data, token] = e.data.split('\n')
  if (action === 'open') {
    const str = atob(data),
      bytes = new Uint8Array(str.length)
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i)
    return openFile(new window.File([bytes], name), token)
  }
  if (action === 'saved') {
    if (/\.hwpx$/i.test(name) && pendingSave?.savedAt === revision) {
      fileName = name
      dirty = false
      title()
    }
    toast('저장했습니다 · ' + name)
  }
  pendingSave = false
})
function applySelectionStyle(prop, val) {
  const range = savedRange
  if (!range || range.collapsed) return toast('먼저 글자를 선택해 주세요.')
  const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT),
    work = []
  while (walker.nextNode()) {
    const n = walker.currentNode
    if (range.intersectsNode(n))
      work.push([
        n,
        n === range.startContainer ? range.startOffset : 0,
        n === range.endContainer ? range.endOffset : n.length,
      ])
  }
  const spans = []
  for (const [n, i, j] of work) {
    if (i === j) continue
    if (j < n.length) n.splitText(j)
    const piece = i ? n.splitText(i) : n,
      span = document.createElement('span')
    span.style[prop] = val
    piece.replaceWith(span)
    span.append(piece)
    spans.push(span)
  }
  if (spans.length) {
    const r = document.createRange()
    r.setStartBefore(spans[0])
    r.setEndAfter(spans.at(-1))
    selectRange(r)
    changed()
  }
}
async function special(id, v) {
  const el = current(),
    p = block(),
    s = getComputedStyle(el),
    ps = getComputedStyle(p)
  const fontSize = parseFloat(s.fontSize) * 0.75,
    lh = Math.round((parseFloat(ps.lineHeight) / parseFloat(ps.fontSize)) * 100) || 160
  const canRead = [
    'go',
    'menu',
    'exit',
    'closeDoc',
    'start',
    'end',
    'pStart',
    'pEnd',
    'pgUp',
    'pgDown',
    'toolbar',
    'fitPage',
    'showParagraphs',
    'minimize',
  ]
  if (locked && !canRead.includes(id)) return toast('편집 모드로 전환해 주세요.')
  switch (id) {
    case 'undo':
    case 'redo':
      return historyStep(id === 'redo')
    case 'minimize':
      bridge?.postMessage('minimize')
      return
    case 'exit':
      if (bridge) bridge.postMessage('exit')
      else window.close()
      return
    case 'closeDoc':
      return act('new')
    case 'menu':
      get('파일').focus()
      return act('파일')
    case 'fitPage':
      if (reader.enabled) return reader.zoom(100)
      return setZoom(
        Math.floor(
          Math.min(
            ((scroll.clientHeight - 32) * 100) / pages.height,
            ((scroll.clientWidth - 50) * 100) / pages.width,
          ),
        ),
      )
    case 'toolbar':
      $('#bar').hidden = !$('#bar').hidden
      return
    case 'showParagraphs':
      ed.classList.toggle('marks')
      return
    case 'date':
      return cmd('insertText', new Date().toLocaleDateString('ko-KR'))
    case 'fixed':
    case 'nbsp':
    case 'soft':
      return cmd('insertText', id === 'soft' ? '\u00ad' : id === 'fixed' ? '\u2007' : '\u00a0')
    case 'grow':
    case 'shrink':
      return act(
        'size',
        null,
        Math.min(250, Math.max(1, Math.round(fontSize * 10) / 10 + (id === 'grow' ? 1 : -1))),
      )
    case 'wide':
    case 'narrow':
      return applySelectionStyle(
        'letterSpacing',
        (parseFloat(s.letterSpacing) || 0) / parseFloat(s.fontSize) + (id === 'wide' ? 0.01 : -0.01) + 'em',
      )
    case 'superscript':
    case 'subscript':
      return cmd(id)
    case 'script':
      return cmd(
        document.queryCommandState('subscript')
          ? 'subscript'
          : document.queryCommandState('superscript')
            ? 'subscript'
            : 'superscript',
      )
    case 'nextFont':
    case 'prevFont':
      return act(
        'font',
        null,
        fonts[
          (fonts.indexOf(get('font').firstChild.textContent) +
            fonts.length +
            (id === 'nextFont' ? 1 : -1)) %
            fonts.length
        ],
      )
    case 'styleIndex':
      return v && v <= Object.keys(styles).length
        ? act('styles', null, Object.keys(styles)[v - 1])
        : toast('등록된 스타일이 없습니다.')
    case 'lineDown':
    case 'lineUp':
      return act('spacing', null, Math.min(500, Math.max(50, lh + (id === 'lineUp' ? 10 : -10))))
    case 'firstLine':
    case 'hanging':
      return formatBlock(
        (n) =>
          (n.style.textIndent =
            (parseFloat(getComputedStyle(n).textIndent) || 0) +
            ((id === 'firstLine' ? 1 : -1) * 4) / 3 +
            'px'),
      )
    case 'leftMinus':
    case 'leftPlus':
    case 'rightMinus':
    case 'rightPlus':
    case 'bothMinus':
    case 'bothPlus':
      return formatBlock((n) => {
        for (const k of ['Left', 'Right'])
          if (id.startsWith(k.toLowerCase()) || id.startsWith('both')) {
            let prop = 'margin' + k
            n.style[prop] =
              Math.max(0, parseFloat(getComputedStyle(n)[prop]) + (id.endsWith('Plus') ? 4 : -4)) + 'px'
          }
      })
    case 'moveUp':
    case 'moveDown': {
      if (!p.matches('p,li')) return
      const other = id === 'moveUp' ? p.previousElementSibling : p.nextElementSibling
      if (other) {
        if (id === 'moveUp') other.before(p)
        else other.after(p)
        caret(p)
        changed()
      }
      return
    }
    case 'erase':
    case 'delWord':
    case 'delLine':
    case 'delRest': {
      const sel = getSelection()
      if (sel.isCollapsed) {
        if (id === 'delLine') sel.modify('move', 'backward', 'lineboundary')
        sel.modify(
          'extend',
          'forward',
          id === 'delWord' ? 'word' : id === 'erase' ? 'character' : 'lineboundary',
        )
      }
      if (!sel.isCollapsed) document.execCommand('delete')
      return
    }
    case 'start':
    case 'end':
    case 'pStart':
    case 'pEnd': {
      const target = id.startsWith('p') ? p : ed,
        end = id.toLowerCase().endsWith('end')
      caret(target, end)
      if (target === ed) scroll.scrollTop = end ? scroll.scrollHeight : 0
      return
    }
    case 'pgUp':
    case 'pgDown':
      if (reader.enabled) return reader.go(reader.current + (id === 'pgUp' ? -1 : 1))
      scroll.scrollBy(0, ((id === 'pgUp' ? -1 : 1) * pages.pitch * zoom) / 100)
      return
    case 'go':
      if (
        await modal(
          '찾아가기',
          '<label>쪽 번호<input type="number" value="1" min="1" id="goPage"></label>',
          '이동',
          true,
        )
      )
        if (reader.enabled) reader.go(Number($('#goPage').value))
        else scroll.scrollTop = ((Number($('#goPage').value) - 1) * pages.pitch * zoom) / 100
      return
    case 'copyStyle': {
      if ((savedRange.collapsed && !tables.active()) || !formatCopy) {
        formatCopy = {
          font: get('font').firstChild.textContent,
          size: fontSize,
          foreColor: s.color,
          bold: +s.fontWeight >= 600,
          italic: s.fontStyle === 'italic',
        }
        return toast('글자 모양을 복사했습니다.')
      }
      for (const k of ['font', 'size', 'foreColor']) act(k, null, formatCopy[k])
      for (const k of ['bold', 'italic']) if (document.queryCommandState(k) !== formatCopy[k]) act(k)
      return
    }
    case 'chars':
      return forms.character()
    case 'para':
      return forms.paragraph()
    case 'margin':
      return forms.paper()
    case 'header':
      return forms.story('header')
    case 'number':
      return forms.story('footer')
    default:
      toast('아직 준비중입니다')
  }
}

function toast(msg) {
  clearTimeout(timer)
  $('#toast').textContent = msg
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), 2600)
}
function title() {
  $('#filename span').textContent = (dirty ? '• ' : '') + fileName
  document.title = (dirty ? '* ' : '') + fileName + ' - 세종대왕'
}
function modal(name, body, ok = '확인', cancel = false) {
  if (dialog.open) dialog.close()
  $('#modal').innerHTML = '<h2>' + escape(name) + '</h2>' + body
  $('#actions').innerHTML =
    (cancel ? '<button value="cancel">취소</button>' : '') + '<button value="yes">' + ok + '</button>'
  dialog.returnValue = ''
  dialog.showModal()
  dialog.querySelector('input')?.select()
  return new Promise((res) => (dialog.onclose = () => res(dialog.returnValue === 'yes')))
}
$('#actions').onclick = (e) => {
  if (e.target.value) dialog.close(e.target.value)
}
dialog.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) dialog.close('yes')
}
function tableHTML(data, widths, meta = false) {
  const rows = data
    .map(
      (row, r) =>
        '<tr>' +
        row
          .map(([s, span = 1], c) => {
            const th = meta ? c % 2 === 0 : r === 0
            return (
              '<td colspan="' +
              span +
              '" style="width:' +
              widths.slice(c, c + span).reduce((a, b) => a + b) +
              '%;' +
              (th ? 'background:#edf3fb;font-weight:700;color:#203d61;' : '') +
              'text-align:' +
              (th || (!meta && c > 0) ? 'center' : 'left') +
              '">' +
              (s || '<br>') +
              '</td>'
            )
          })
          .join('') +
        '</tr>',
    )
    .join('')
  return '<table><tbody>' + rows + '</tbody></table>'
}
function sample() {
  const details = tableHTML(
    [
      [['일 시'], ['2026년 6월 15일 (월) 10:00'], ['장 소'], ['본사 3층 회의실']],
      [['참석자'], ['김민준, 이서연, 박지훈, 최유진'], ['작성자'], ['이서연']],
      [['안 건'], ['신규 서비스 출시 준비 현황 및 부서별 업무 일정 점검', 3]],
    ],
    [15, 45, 15, 25],
    true,
  )
  const plan = tableHTML(
    [
      [['업무 내용'], ['담당자'], ['완료 기한'], ['진행 상태']],
      [['메인 화면 디자인 확정'], ['이서연'], ['6월 17일'], ['진행 중']],
      [['회원 가입 기능 테스트'], ['박지훈'], ['6월 19일'], ['예정']],
      [['출시 안내문 작성'], ['최유진'], ['6월 22일'], ['예정']],
    ],
    [42, 17, 22, 19],
  )
  const heading = (n, t) =>
    '<p style="margin:26px 0 9px;font-size:14pt;font-weight:700;color:#162b48"><span style="color:#1767c9">' +
    n +
    '.</span> ' +
    t +
    '</p>'
  const bullet = (t) => '<p style="margin:4px 0 4px 5px;line-height:1.8">•&nbsp; ' + t + '</p>'
  return (
    '<p style="text-align:center;font-size:24pt;font-weight:700;letter-spacing:2px;color:#13263e;margin:0 0 25px;line-height:1.4">주간 업무 회의록</p>' +
    details +
    heading(1, '주요 논의 사항') +
    bullet('신규 서비스의 주요 기능 개발을 마치고 내부 테스트를 진행한다.') +
    bullet('사용자 의견을 반영하여 메인 화면과 회원 가입 절차를 개선한다.') +
    bullet('부서별 진행 상황과 남은 과제를 정리해 금요일까지 공유한다.') +
    heading(2, '업무별 추진 일정') +
    plan +
    heading(3, '다음 회의') +
    bullet('일시 및 장소 : 2026년 6월 22일 (월) 오전 10시, 본사 3층 회의실') +
    bullet('논의 안건 : 테스트 결과 검토 및 최종 출시 일정 확정') +
    '<p><br></p>'
  )
}
function selectRange(r) {
  const s = getSelection()
  s.removeAllRanges()
  s.addRange(r)
  savedRange = r.cloneRange()
}
function caret(node = ed, end = false) {
  const r = document.createRange()
  r.selectNodeContents(node)
  r.collapse(!end)
  selectRange(r)
}
function restore() {
  if (locked) return
  ed.focus({ preventScroll: true })
  if (savedRange && ed.contains(savedRange.startContainer)) selectRange(savedRange)
  else caret(ed, true)
}
function current() {
  const live = getSelection().anchorNode
  const n = ed.contains(live) ? live : savedRange?.startContainer
  return n && ed.contains(n) ? (n.nodeType === 3 ? n.parentElement : n) : ed
}
const block = () => current().closest('p,li,td,div:not(#paper,#desk,#scroll,#stage)') || ed
function setMode(read) {
  pictures.clear()
  tables.clear()
  locked = read
  ed.contentEditable = String(!read)
  ed.classList.toggle('readonly', read)
  const id = read ? 'read' : 'edit'
  $('#mode').innerHTML = button('mode', icon(id, 15) + labels[id] + icon('down', 14))
  $('#inputMode').textContent = read ? '읽기 전용' : '삽입'
  if (!read) reader.close()
}
function load(doc, name, html, token) {
  if (bridge) bridge.postMessage(token ? 'accepted\n' + token : 'untitled')
  for (const img of ed.querySelectorAll('img'))
    if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src)
  $('#query').value = $('#replacement').value = $('#matches').textContent = ''
  $('#toast').hidden = true
  revision++
  previous = []
  future = []
  typing = 0
  lastSnapshot = null
  pages.page = { ...defaultPage, ...doc?.page }
  source = doc
  fileName = name
  dirty = false
  title()
  setMode(false)
  $('#panel').hidden = $('#find').hidden = true
  get('outline').classList.remove('on')
  get('info').classList.remove('on')
  ed.replaceChildren()
  if (typeof html === 'string') ed.innerHTML = html
  else ed.append(html)
  scroll.scrollTo(0, 0)
  ed.focus({ preventScroll: true })
  caret(ed.querySelector('p') || ed)
  document.execCommand('defaultParagraphSeparator', false, 'p')
  pages.reflow()
  stats()
  sync()
  ruler()
  lastSnapshot = snapshot()
}
async function confirmChange() {
  return (
    !dirty ||
    (await modal(
      '편집한 내용이 있습니다',
      '<p>계속하면 저장하지 않은 변경 사항이 사라집니다.</p>',
      '저장하지 않고 계속',
      true,
    ))
  )
}
async function openFile(f, token) {
  if (!f || pendingSave) return
  if (!/\.hwpx$/i.test(f.name)) return toast('한글 표준 문서(.hwpx)를 선택해 주세요.')
  if (f.size > 50 * 1024 * 1024) return toast('50 MB 이하의 문서를 열 수 있습니다.')
  try {
    const doc = readHwpx(new Uint8Array(await f.arrayBuffer()))
    if ((await confirmChange()) && !pendingSave) {
      load(doc, f.name, doc.body, token)
      if (doc.complex) toast('일부 개체는 간략하게 표시됩니다. 저장 후 문서를 확인해 주세요.')
    }
  } catch (err) {
    console.error(err)
    toast('문서를 열 수 없습니다. 파일 형식이나 암호 설정을 확인해 주세요.')
  }
}
$('#file').onchange = (e) => {
  openFile(e.target.files[0])
  e.target.value = ''
}
function download(name, bytes, type) {
  if (bridge) return nativeSave(name, bytes)
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([bytes], { type }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
async function rename() {
  if (
    !(await modal(
      '파일 이름',
      '<label><input id="name" aria-label="파일 이름" maxlength="120">.hwpx</label>'.replace(
        'maxlength',
        'value="' + escape(fileName.replace(/\.hwpx$/i, '')) + '" maxlength',
      ),
      '확인',
      true,
    ))
  )
    return false
  const v = $('#name')
    .value.trim()
    .replace(/\.hwpx$/i, '')
    .replace(/[\\/:*?"<>|]/g, '_')
  if (!v) {
    toast('파일 이름을 입력해 주세요.')
    return false
  }
  if (bridge && fileName !== v + '.hwpx') bridge.postMessage('untitled')
  fileName = v + '.hwpx'
  title()
  return true
}
function save(as = false) {
  try {
    pages.reflow()
    const out = writeHwpx(ed, source, fileName, pages.page)
    if (bridge) return nativeSave(fileName, out, as)
    download(fileName, out, 'application/hwp+zip')
    dirty = false
    title()
    toast('HWPX 파일 다운로드를 요청했습니다.')
  } catch (e) {
    console.error(e)
    modal(
      '저장할 수 없습니다',
      '<p>이 문서의 구조를 변환하지 못했습니다. 편집 내용은 화면에 남아 있습니다.</p><p>' +
        escape(e.message) +
        '</p>',
    )
  }
}
function stats() {
  const n = ed.innerText.replace(/\n/g, '').length
  $('#count').textContent = n.toLocaleString() + '자'
  pageCount()
  if (!$('#panel').hidden) panelContents()
}
function sync() {
  if (!ed.contains(getSelection().anchorNode) || !getSelection().rangeCount) return
  const range = getSelection().getRangeAt(0)
  savedRange = range.cloneRange()
  const el = current(),
    p = block(),
    cs = getComputedStyle(el)
  get('font').firstChild.textContent = cs.fontFamily.split(',')[0].replace(/["']/g, '')
  get('size').firstChild.textContent = Math.round(parseFloat(cs.fontSize) * 7.5) / 10 + ' pt'
  const pc = getComputedStyle(p),
    points = parseFloat(pc.fontSize) * 0.75
  get('styles').firstChild.textContent =
    p.dataset.style || (points > 19 ? '제목' : points > 13 ? '소제목' : '바탕글')
  get('spacing').querySelector('span').textContent =
    (Math.round((100 * parseFloat(pc.lineHeight)) / parseFloat(pc.fontSize)) || 160) + '%'
  for (const id of 'bold italic underline strikeThrough insertOrderedList insertUnorderedList'.split(' '))
    get(id).classList.toggle('on', document.queryCommandState(id))
  const align =
    { left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull' }[
      getComputedStyle(p).textAlign
    ] || 'justifyLeft'
  for (const id of ['justifyLeft', 'justifyRight', 'justifyCenter', 'justifyFull'])
    get(id).classList.toggle('on', id === align)
  const pre = document.createRange()
  pre.selectNodeContents(p)
  if (p.contains(range.startContainer)) pre.setEnd(range.startContainer, range.startOffset)
  const index = [...ed.querySelectorAll('p,li,td')].indexOf(p)
  $('#pos').textContent = Math.max(1, index + 1) + ' 문단  ' + (pre.toString().length + 1) + ' 칸'
}
document.addEventListener('selectionchange', sync)
function changed(e) {
  if (e?.inputType === 'insertParagraph') {
    const el = getSelection()?.anchorNode
    const p = (el?.nodeType === 1 ? el : el?.parentElement)?.closest('p')
    if (p?.matches('.pageBreak') && p.previousElementSibling?.matches('.pageBreak'))
      p.classList.remove('pageBreak')
  }
  pages.schedule(!!e?.inputType)
  revision++
  remember(e)
  dirty = true
  title()
  clearTimeout(updateTimer)
  updateTimer = setTimeout(stats, 100)
}
ed.addEventListener('input', changed)
ed.addEventListener('beforeinput', (e) => {
  if (e.inputType === 'insertFromDrop') e.preventDefault()
  if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
    e.preventDefault()
    historyStep(e.inputType === 'historyRedo')
  }
})
ed.addEventListener('paste', (e) => {
  e.preventDefault()
  const text = e.clipboardData.getData('text/plain')
  if (!tables.paste(text)) document.execCommand('insertText', false, text)
})
paper.onmousedown = (e) => {
  if (e.target === paper) {
    e.preventDefault()
    ed.focus()
    caret(ed.lastChild || ed, true)
  }
}
window.onbeforeunload = (e) => {
  if (!bridge && dirty) {
    e.preventDefault()
    e.returnValue = ''
  }
}
function ruler() {
  const scale = zoom / 100
  const left = paper.getBoundingClientRect().left - scroll.getBoundingClientRect().left
  const top =
    paper.getBoundingClientRect().top -
    scroll.getBoundingClientRect().top +
    (pages.currentPage() - 1) * pages.pitch * scale
  for (const [vertical, el, len, margin, tail] of [
    [false, $('#ruler'), pages.width, pages.page.left * mm, pages.page.right * mm],
    [true, $('#vrule'), pages.height, pages.page.top * mm, pages.page.bottom * mm],
  ]) {
    const l = len * scale,
      m = margin * scale,
      g =
        'linear-gradient(to ' +
        (vertical ? 'bottom' : 'right') +
        ',#c9d1db ' +
        m +
        'px,white ' +
        m +
        'px,white ' +
        (l - tail * scale) +
        'px,#c9d1db ' +
        (l - tail * scale) +
        'px)'
    el.style.cssText =
      (vertical ? 'top:' + top + 'px;height:' : 'left:' + left + 'px;width:') + l + 'px;background:' + g
    const step = 37.795 * scale,
      axis = vertical ? 'top' : 'left',
      suffix = vertical ? 'V' : ''
    let marks = ''
    for (let i = Math.ceil((-m / step) * 4); (i * step) / 4 < l - m; i++) {
      if (!i) continue
      const at = axis + ':' + (m + (i * step) / 4) + 'px;'
      if (i % 4 === 0)
        marks += '<span class="num' + suffix + '" style="' + at + '">' + Math.abs(i / 4) + '</span>'
      else
        marks +=
          '<span class="tick' +
          suffix +
          '" style="' +
          at +
          (vertical ? 'width' : 'height') +
          ':' +
          (i % 2 ? 3 : 5) +
          'px"></span>'
    }
    if (!vertical)
      marks +=
        '<i class="marker" style="left:' +
        m +
        'px"></i><i class="marker first" style="left:' +
        m +
        'px"></i><i class="marker" style="right:' +
        (tail * scale - 10) +
        'px"></i>'
    el.innerHTML = marks
  }
}
function setZoom(v) {
  if (reader.enabled) return reader.zoom(v === 'fit' ? 100 : +v)
  fit = v === 'fit'
  zoom = Math.max(
    30,
    Math.min(
      200,
      fit ? Math.floor(((scroll.clientWidth - (innerWidth < 850 ? 22 : 54)) * 100) / pages.width) : +v,
    ),
  )
  paper.style.zoom = zoom + '%'
  pages.schedule()
  get('zoom').textContent = zoom + '%'
  $('#slider').value = zoom
  get('fit').classList.toggle('on', fit)
  get('page').classList.toggle('on', !fit)
  ruler()
  stats()
}
$('#slider').oninput = (e) => setZoom(e.target.value)
new ResizeObserver(() => {
  if (!reader.enabled) fit ? setZoom('fit') : ruler()
}).observe(scroll)
new ResizeObserver(ruler).observe(paper)
scroll.onscroll = () => {
  const y = paper.getBoundingClientRect()
  const s = scroll.getBoundingClientRect()
  $('#ruler').style.left = y.left - s.left + 'px'
  $('#vrule').style.top = y.top - s.top + ((pages.currentPage() - 1) * pages.pitch * zoom) / 100 + 'px'
  pageCount()
}
function closePop() {
  pop.hidden = true
  pop.innerHTML = ''
  $('#menus .on')?.classList.remove('on')
  $('#menus [data-act="편집"]').classList.add('selected')
}
function popup(anchor, html) {
  pop.innerHTML = html
  pop.hidden = false
  const r = anchor.getBoundingClientRect()
  pop.style.left = Math.max(5, Math.min(innerWidth - pop.offsetWidth - 6, r.left)) + 'px'
  pop.style.top = Math.max(4, Math.min(innerHeight - pop.offsetHeight - 5, r.bottom + 3)) + 'px'
}
function menuItems(list) {
  return list
    .split(' ')
    .map((id) =>
      id === '-'
        ? '<hr>'
        : button(
            id,
            (icon(id, 16) || '<i style="width:16px"></i>') +
              labels[id] +
              '<small>' +
              (keys[id] || '') +
              '</small>',
          ),
    )
    .join('')
}
function choices(id, values, label = (v) => v) {
  return values
    .map((v, i) =>
      button(
        id,
        escape(label(v)),
        '',
        'data-value="' + escape(v) + '"' + (id === 'font' ? ' style="font-family:' + v + '"' : ''),
      ),
    )
    .join('')
}
function panelContents() {
  const key = $('#panel').dataset.key,
    body = $('#panelBody')
  $('#panel b').textContent = labels[key]
  if (key === 'outline') {
    const blocks = $$('#editor p,#editor h1,#editor h2,#editor h3').filter(
      (p) => parseFloat(getComputedStyle(p).fontSize) >= 17 && p.innerText.trim() && !p.closest('table'),
    )
    body.innerHTML = blocks.length ? '' : '<p>13pt 이상의 문단을 여기에 표시합니다.</p>'
    for (const p of blocks) {
      const b = document.createElement('button')
      b.textContent = p.innerText.slice(0, 65)
      b.onclick = () => {
        p.scrollIntoView({ block: 'center' })
        caret(p)
      }
      body.append(b)
    }
  } else
    body.innerHTML =
      '<p>' +
      escape(fileName) +
      '</p><p>글자 수　' +
      ed.innerText.length.toLocaleString() +
      '자</p><p>표　' +
      ed.querySelectorAll('table').length +
      '개</p><p>그림　' +
      ed.querySelectorAll('img').length +
      '개</p><p>용지　' +
      nameOf(pages.page) +
      (pages.width > pages.height ? ' 가로' : ' 세로') +
      '</p>'
}
function findText(dir = 1) {
  const val = $('#query').value,
    needle = val.toLowerCase(),
    hits = []
  if (!needle) {
    $('#matches').textContent = ''
    return
  }
  const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
  while (w.nextNode()) {
    const node = w.currentNode,
      t = node.data.toLowerCase()
    for (let i = t.indexOf(needle); i >= 0; i = t.indexOf(needle, i + needle.length)) {
      const r = document.createRange()
      r.setStart(node, i)
      r.setEnd(node, i + val.length)
      hits.push(r)
    }
  }
  if (!hits.length) {
    $('#matches').textContent = '0 / 0'
    return
  }
  let idx = hits.findIndex(
    (r) => r.startContainer === savedRange?.startContainer && r.startOffset === savedRange.startOffset,
  )
  idx = idx < 0 ? 0 : (idx + dir + hits.length) % hits.length
  const active = document.activeElement
  selectRange(hits[idx])
  if (reader.enabled) reader.reveal(hits[idx])
  else hits[idx].startContainer.parentElement.scrollIntoView({ block: 'center', behavior: 'instant' })
  $('#matches').textContent = idx + 1 + ' / ' + hits.length
  if (active.matches('#find input')) active.focus({ preventScroll: true })
  return hits
}
$('#query').oninput = () => findText(0)
$('#find').onkeydown = (e) => {
  if (e.key === 'Enter') findText(e.shiftKey ? -1 : 1)
}
function cmd(id, v = null) {
  restore()
  document.execCommand('styleWithCSS', false, true)
  document.execCommand(id, false, v)
  sync()
}
function sizeText(pt) {
  if (savedRange?.collapsed) {
    const p = block()
    if (p !== ed && !p.innerText.trim()) {
      p.style.fontSize = pt + 'pt'
      restore()
      caret(p)
    } else cmd('insertHTML', '<span style="font-size:' + pt + 'pt">\u200b</span>')
    changed()
    sync()
    return
  }
  const old = [...ed.querySelectorAll('span')].filter((e) => e.style.fontSize === 'xxx-large')
  cmd('fontSize', 7)
  ed.querySelectorAll('span').forEach((e) => {
    if (e.style.fontSize === 'xxx-large' && !old.includes(e)) e.style.fontSize = pt + 'pt'
  })

  changed()
  sync()
}
function formatBlock(action) {
  restore()
  if (block() === ed && savedRange.collapsed) cmd('formatBlock', 'p')
  const ps = $$('#editor p,#editor li,#editor td,#editor div').filter(
    (p) =>
      (tables.active() ? tables.targets().includes(p.closest('td')) : savedRange.intersectsNode(p)) &&
      !p.querySelector('p,div,li,table'),
  )
  for (const p of ps) action(p)
  changed()
  sync()
}
const native =
  'bold italic underline strikeThrough justifyLeft justifyCenter justifyRight justifyFull insertOrderedList insertUnorderedList indent outdent undo redo cut copy removeFormat'.split(
    ' ',
  )
async function act(id, anchor = get(id), v) {
  if (pendingSave && ['open', 'new', 'sample', 'save', 'saveAs', 'rename'].includes(id))
    return toast('저장 중입니다.')
  if (menus[id]) {
    $('#menus .selected')?.classList.remove('selected')
    anchor.classList.add('on')
    return popup(anchor, menuItems(menus[id]))
  }
  if (
    locked &&
    [
      ...native.filter((n) => n !== 'copy'),
      'size',
      'font',
      'spacing',
      'styles',
      'foreColor',
      'hiliteColor',
      'table',
      'rows',
      'break',
      'symbol',
      'paste',
      'replaceOne',
      'replaceAll',
    ].includes(id)
  )
    return toast('편집 모드로 전환해 주세요.')
  if (tables.handle(id, v)) return
  if (id === 'undo' || id === 'redo') return special(id, v)
  if (native.includes(id)) return cmd(id)
  if (v === undefined) {
    const options = {
      mode: ['edit', 'read'],
      styles: Object.keys(styles),
      size: sizes,
      font: fonts,
      spacing: [100, 120, 140, 150, 160, 180, 200, 250, 300],
      zoom: [50, 75, 90, 100, 110, 125, 150, 175, 200],
    }
    if (id === 'mode') return popup(anchor, menuItems('edit read'))
    if (options[id])
      return popup(
        anchor,
        choices(
          id,
          options[id],
          (x) => x + (id === 'size' ? ' pt' : ['zoom', 'spacing'].includes(id) ? '%' : ''),
        ),
      )
    if (['foreColor', 'hiliteColor'].includes(id))
      return popup(
        anchor,
        '<div class="palette">' +
          colors
            .map(
              (c) =>
                '<button title="' +
                c +
                '" data-act="' +
                id +
                '" data-value="' +
                c +
                '" style="background:' +
                c +
                '"></button>',
            )
            .join('') +
          '</div>' +
          button(
            id,
            id === 'foreColor' ? '기본 색' : '형광펜 지우기',
            '',
            'data-value="' + (id === 'foreColor' ? '#000000' : 'transparent') + '"',
          ),
      )
    if (id === 'symbol')
      return popup(
        anchor,
        '<div class="palette">' + choices(id, [...'○●◎◇◆□■△▲▶※★☆→←↑↓✓✔☎①②③④⑤⑥⑦⑧⑨⑩']) + '</div>',
      )
  }
  switch (id) {
    case 'new':
    case 'sample':
      if (await confirmChange())
        load(
          null,
          id === 'new' ? '빈 문서 1.hwpx' : '주간 업무 회의록.hwpx',
          id === 'new' ? '<p><br></p>' : sample(),
        )
      break
    case 'open':
      if (bridge) bridge.postMessage('open')
      else $('#file').click()
      break
    case 'save':
      save()
      break
    case 'saveAs':
      if (bridge || (await rename())) save(true)
      break
    case 'rename':
      await rename()
      break
    case 'print':
      if (bridge) bridge.postMessage('print')
      else window.print()
      break
    case 'text':
      download(fileName.replace(/\.hwpx$/i, '.txt'), '\ufeff' + ed.innerText, 'text/plain')
      break
    case 'edit':
    case 'read':
      setMode(id === 'read')
      if (id === 'read') reader.open()
      else ed.focus({ preventScroll: true })
      break
    case 'all': {
      const r = document.createRange()
      r.selectNodeContents(ed)
      selectRange(r)
      break
    }
    case 'paste':
      try {
        cmd('insertText', await navigator.clipboard.readText())
      } catch {
        toast('Ctrl+V로 붙여 넣어 주세요.')
      }
      break
    case 'font':
      cmd('fontName', v)
      break
    case 'size':
      sizeText(v)
      break
    case 'spacing':
      formatBlock((p) => (p.style.lineHeight = v / 100))
      break
    case 'styles':
      formatBlock((p) => {
        p.dataset.style = v
        p.style.fontSize = styles[v] + 'pt'
        p.style.fontWeight = styles[v] > 11 ? '700' : '400'
      })
      break
    case 'foreColor':
    case 'hiliteColor':
      get(id).style.setProperty('--ink', v)
      cmd(id, v)
      break
    case 'symbol':
      cmd('insertText', v)
      break
    case 'image':
      return pictures.choose()
    case 'table': {
      if (
        !(await modal(
          '표 만들기',
          '<label>줄 수<input id="nrow" type="number" min="1" max="50" value="3"></label><label>칸 수<input id="ncol" type="number" min="1" max="15" value="4"></label>',
          '만들기',
          true,
        ))
      )
        return
      const r = +$('#nrow').value,
        c = +$('#ncol').value
      if (!Number.isInteger(r) || r < 1 || r > 50 || !Number.isInteger(c) || c < 1 || c > 15)
        return toast('줄 수는 1~50, 칸 수는 1~15로 입력해 주세요.')
      cmd(
        'insertHTML',
        tableHTML(
          Array.from({ length: r }, () => Array.from({ length: c }, () => [''])),
          Array(c).fill(100 / c),
        ) + '<p><br></p>',
      )
      break
    }
    case 'break':
      manualBreak()
      break
    case 'find':
    case 'replace':
      $('#find').hidden = false
      $('#replaceRow').hidden = id === 'find'
      if (savedRange?.toString()) $('#query').value = savedRange.toString().slice(0, 120)
      $('#query').select()
      findText(0)
      break
    case 'showReplace':
      $('#replaceRow').hidden = !$('#replaceRow').hidden
      break
    case 'closeFind':
      $('#find').hidden = true
      restore()
      break
    case 'next':
    case 'prev':
      findText(id === 'next' ? 1 : -1)
      break
    case 'replaceOne':
    case 'replaceAll': {
      const ranges = findText(0)
      if (!ranges) return
      for (const r of id === 'replaceAll' ? ranges.reverse() : [savedRange]) {
        selectRange(r)
        cmd('insertText', $('#replacement').value)
      }
      findText(0)
      break
    }
    case 'ruler':
      $('#horizontal').hidden = $('#vertical').hidden = !$('#horizontal').hidden
      $('#stage').style.setProperty('--ruler', $('#horizontal').hidden ? '0px' : '23px')
      break
    case 'full':
      try {
        await (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen())
      } catch {
        toast('F11로 전체 화면을 사용해 주세요.')
      }
      break
    case 'minus':
    case 'plus':
      setZoom((reader.enabled ? reader.percent : zoom) + (id === 'minus' ? -10 : 10))
      break
    case 'zoom':
    case 'fit':
    case 'page':
      setZoom(v || (id === 'fit' ? 'fit' : 100))
      break
    case 'outline':
    case 'info':
    case 'closePanel': {
      const el = $('#panel')
      el.hidden = id === 'closePanel' || (!el.hidden && el.dataset.key === id)
      el.dataset.key = id
      for (const key of ['outline', 'info']) get(key).classList.toggle('on', !el.hidden && key === id)
      if (!el.hidden) panelContents()
      break
    }
    case 'recent':
      return recentMenu()
    case 'recentFile':
      if (!pendingSave) bridge?.postMessage('recent:' + v)
      return
    case 'clearRecent':
      bridge?.postMessage('recent:clear')
      toast('최근 문서 목록을 지웠습니다.')
      return
    case 'light':
    case 'dark':
      theme(id)
      return
    case 'settings':
      settingsMenu(anchor)
      break
    case 'help':
      modal(
        '세종대왕 도움말',
        '<p>F7 편집 용지　Alt+T 문단 모양　Alt+L 글자 모양<br>Ctrl+N 다음 H 머리말 / 꼬리말<br>용지의 위·아래 여백을 두 번 눌러도 됩니다.</p><p>Alt+N 새 문서　Alt+O 불러오기<br>Alt+S 저장　Alt+V 다른 이름으로 저장<br>Ctrl+Z 되돌리기　Ctrl+Shift+Z 다시 실행</p><p>기존 파일에서 Ctrl+S를 누르면 원본에 저장합니다. 사본은 Alt+V로 저장하세요.</p><p>Ctrl+N을 누른 뒤 T를 누르면 표를 만듭니다. 표 테두리나 모서리를 끌어 크기를 바꾸세요.</p><p>셀을 드래그하거나 F5를 누르면 오른쪽에서 테두리와 배경을 바꿀 수 있습니다. F5 두 번은 범위 확장, 세 번은 표 전체 선택입니다. 화살표로 이동하거나 확장하고 Esc로 해제합니다. F7은 칸, F8은 줄을 선택합니다.</p><p>셀 선택 후 H와 W는 높이와 너비 맞춤, M은 합치기, S는 병합 해제, P는 크기, C는 테두리와 배경입니다.</p><p>복잡한 개체나 서식은 달라질 수 있습니다. 원본은 별도로 보관하세요.</p>',
      )
      break
    case 'about':
      modal(
        '세종대왕 ' + __APP_VERSION__,
        '<p>오프라인 HWPX 문서 편집기 · MIT License</p><p>문서는 이 기기에서만 처리합니다. 한글과컴퓨터와 독립된 오픈소스 프로젝트입니다.</p>',
      )
      break
    case 'license':
      modal(labels.license, '<pre>' + escape($('#licenses').textContent) + '</pre>')
      break
    default:
      return special(id, v)
  }
}
document.addEventListener('mousedown', (e) => {
  if (e.target.closest('button') && !e.target.closest('dialog')) e.preventDefault()
  if (!e.target.closest('#popup,button')) closePop()
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]')
  if (!b) return
  const already = b.matches('#menus .on')
  const { act: id, value } = b.dataset
  const anchor = pop.contains(b)
    ? get(id) && !pop.contains(get(id))
      ? get(id)
      : $('#menus .on') || get('settings')
    : b
  closePop()
  if (!already) act(id, anchor, value)
})
window.ondragover = (e) => {
  e.preventDefault()
  if (e.dataTransfer.types.includes('Files')) document.body.classList.add('drag')
}
window.ondragleave = (e) => {
  if (!e.relatedTarget) document.body.classList.remove('drag')
}
window.ondrop = (e) => {
  e.preventDefault()
  document.body.classList.remove('drag')
  if (dialog.open || pendingSave) return
  const file = e.dataTransfer.files[0]
  if (!file) return
  if (bridge) bridge.postMessageWithAdditionalObjects('drop', [file])
  else openFile(file)
}
load(null, '주간 업무 회의록.hwpx', sample())
if (innerWidth < 900) setZoom('fit')
