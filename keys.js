// Use physical keys so the commands work while the Korean IME is selected.
const commands = {
  'A-N': 'new',
  'A-O': 'open',
  'A-S': 'save',
  'A-V': 'saveAs',
  'A-P': 'print',
  'A-X': 'exit',
  'C-F4': 'closeDoc',
  'C-O': 'open',
  'C-S': 'save',
  'CS-S': 'saveAs',
  'C-P': 'print',
  'C-Z': 'undo',
  'CS-Z': 'redo',
  'C-A': 'all',
  'C-E': 'erase',
  'C-T': 'delWord',
  'C-Y': 'delLine',
  'A-Y': 'delRest',
  'A-C': 'copyStyle',
  F2: 'find',
  'C-F': 'find',
  'C-F2': 'replace',
  'C-H': 'replace',
  'C-L': 'next',
  'A-G': 'go',
  F1: 'help',
  F6: 'styles',
  F7: 'margin',
  F8: 'spell',
  F9: 'hanja',
  F10: 'menu',
  'C-F1': 'toolbar',
  'C-F10': 'symbol',
  'A-L': 'chars',
  'A-T': 'para',
  'C-Enter': 'break',
  'C-J': 'break',
  'CS-Insert': 'insertOrderedList',
  'CS-Delete': 'insertUnorderedList',
  'C-Minus': 'removeFormat',
  'C-BracketRight': 'grow',
  'C-BracketLeft': 'shrink',
  'AS-E': 'grow',
  'AS-R': 'shrink',
  'AS-W': 'wide',
  'AS-N': 'narrow',
  'AS-U': 'underline',
  'AS-B': 'bold',
  'AS-I': 'italic',
  'AS-P': 'superscript',
  'AS-S': 'subscript',
  'AS-C': 'removeFormat',
  'AS-F': 'nextFont',
  'AS-G': 'prevFont',
  'CA-A': 'script',
  'CS-L': 'justifyLeft',
  'CS-R': 'justifyRight',
  'CS-C': 'justifyCenter',
  'CS-M': 'justifyFull',
  'AS-A': 'lineDown',
  'AS-Z': 'lineUp',
  'CS-Q': 'lineDown',
  'CS-W': 'lineUp',
  'CS-O': 'hanging',
  'CS-I': 'firstLine',
  'C-F5': 'hanging',
  'C-F6': 'firstLine',
  'C-F7': 'bothMinus',
  'C-F8': 'bothPlus',
  'CA-F5': 'leftMinus',
  'CA-F6': 'leftPlus',
  'CA-F7': 'rightPlus',
  'CA-F8': 'rightMinus',
  'CS-E': 'leftMinus',
  'CS-G': 'leftPlus',
  'CS-D': 'rightPlus',
  'CS-F': 'rightMinus',
  'AS-ArrowUp': 'moveUp',
  'AS-ArrowDown': 'moveDown',
  'A-Home': 'pStart',
  'A-End': 'pEnd',
  'C-PageUp': 'start',
  'C-PageDown': 'end',
  'A-PageUp': 'pgUp',
  'A-PageDown': 'pgDown',
  'S-NumpadAdd': 'plus',
  'S-NumpadSubtract': 'minus',
  'A-Space': 'fixed',
  'CA-Space': 'nbsp',
  'CS-Minus': 'soft',
  'CA-N': 'new',
  'C-NumpadAdd': 'outdent',
  'C-NumpadSubtract': 'indent',
}
const waiting =
  'CA-T CA-V A-F9 AS-F9 C-F3 C-F9 CS-F9 CA-F9 CA-F10 AS-Insert CS-T CS-Enter CA-Enter AS-Enter S-F6 F12 S-F9 C-F12 S-F8 A-F2 A-F1 AS-H AS-X AS-L A-M F11 AS-J AS-K A-I'
for (const key of waiting.split(' ')) commands[key] = 'pending'
const chords = {
  N: { T: 'table', I: 'image', H: 'header', P: 'number', N: 'note' },
  G: { C: 'marks', W: 'fit', Q: 'page', P: 'fitPage', Z: 'full', T: 'showParagraphs', L: 'ruler' },
  Q: { I: 'info', D: 'info', F: 'find', A: 'replace', L: 'prev' },
  K: { B: 'book', D: 'date', N: 'insertOrderedList' },
  M: {
    K: '#000000',
    R: '#ff0000',
    B: '#0000ff',
    D: '#ff00ff',
    G: '#008000',
    Y: '#ffff00',
    C: '#008080',
    W: '#ffffff',
  },
  W: { M: 'minimize' },
}
export function keyboard({
  ed,
  act,
  tables,
  closePop,
  dialog,
  toast,
  hide,
  active,
  caret,
  selectRange,
  locked,
}) {
  let prefix = '',
    timer,
    blockCount = 0,
    blockStart
  const marks = new Map()
  function stop(e) {
    e.preventDefault()
    e.stopPropagation()
  }
  function reset() {
    prefix = ''
    clearTimeout(timer)
    hide()
  }
  function blockKey() {
    const sel = getSelection(),
      el = active().closest('p,td,li,div') || ed
    blockCount = (blockCount % 4) + 1
    if (blockCount === 1) {
      if (sel.rangeCount) blockStart = sel.getRangeAt(0).cloneRange()
      toast('블록 설정 · 방향키로 영역을 선택하세요')
    } else if (blockCount === 2) {
      sel.modify('move', 'backward', 'word')
      sel.modify('extend', 'forward', 'word')
    } else if (blockCount === 3) {
      const r = document.createRange()
      r.selectNodeContents(el)
      selectRange(r)
    } else act('all')
  }
  document.addEventListener(
    'pointerdown',
    () => {
      blockCount = 0
      if (prefix) reset()
    },
    true,
  )
  document.addEventListener(
    'keydown',
    (e) => {
      const key = e.code.replace(/^(Key|Digit)/, '')
      if (key === 'F5' || (e.ctrlKey && key === 'R')) e.preventDefault()
      if (dialog.open || e.target.matches('input,select,textarea')) {
        if (key === 'Escape' && !dialog.open) act('closeFind')
        return
      }
      if (e.isComposing && key !== 'F5' && !e.ctrlKey && !e.altKey) return
      const ctrl = e.ctrlKey || e.metaKey,
        alt = e.altKey,
        shift = e.shiftKey
      const mod = (ctrl ? 'C' : '') + (alt ? 'A' : '') + (shift ? 'S' : '')
      if (/^(Control|Shift|Alt|Meta)/.test(key)) return
      if (prefix) {
        const p = prefix
        reset()
        stop(e)
        if (key === 'Escape') return
        if (/^\d$/.test(key) && ['K', 'Q'].includes(p)) {
          if (p === 'K') {
            if (getSelection().rangeCount) marks.set(key, getSelection().getRangeAt(0).cloneRange())
            toast('위치 ' + key + ' 기억')
          } else {
            const r = marks.get(key)
            if (!r || !ed.contains(r.startContainer) || r.startContainer === ed)
              toast('기억한 위치가 없습니다.')
            else {
              selectRange(r)
              active().scrollIntoView({ block: 'center' })
            }
          }
          return
        }
        const id = chords[p][key] || 'pending'
        if (id.startsWith('#')) act('foreColor', null, id)
        else act(id)
        return
      }
      const popup = document.querySelector('#popup')
      if (!popup.hidden && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(key)) {
        const options = [...popup.querySelectorAll('button')],
          idx = options.indexOf(document.activeElement)
        if (!options.length) return
        stop(e)
        if (key === 'Enter') {
          ;(options[idx] || options[0]).click()
          if (!dialog.open && popup.hidden && !document.activeElement.matches('input'))
            ed.focus({ preventScroll: true })
          return
        }
        if (document.querySelector('#menus .on') && ['ArrowLeft', 'ArrowRight'].includes(key)) {
          const menus = [...document.querySelectorAll('#menus button')],
            i = menus.indexOf(document.querySelector('#menus .on'))
          menus[(i + menus.length + (key === 'ArrowLeft' ? -1 : 1)) % menus.length].click()
          return
        }
        const step = ['ArrowUp', 'ArrowLeft'].includes(key) ? -1 : 1
        options[
          idx < 0 ? (step === 1 ? 0 : options.length - 1) : (idx + step + options.length) % options.length
        ].focus()
        return
      }
      if (tables.key(e)) {
        stop(e)
        blockCount = 0
        closePop()
        return
      }
      if (key === 'Escape') {
        stop(e)
        closePop()
        hide()
        if (blockCount && blockStart && ed.contains(blockStart.startContainer)) selectRange(blockStart)
        blockCount = 0
        act('closeFind')
        return
      }
      if (key === 'F3' && !mod) {
        stop(e)
        blockKey()
        return
      }
      if (blockCount && key.startsWith('Arrow')) {
        stop(e)
        getSelection().modify(
          'extend',
          key === 'ArrowLeft' || key === 'ArrowUp' ? 'backward' : 'forward',
          ctrl ? 'word' : key === 'ArrowLeft' || key === 'ArrowRight' ? 'character' : 'line',
        )
        return
      }
      blockCount = 0
      if (key === 'F5' && !mod) {
        stop(e)
        toast('표 안에 커서를 놓고 F5를 눌러 주세요.')
        return
      }
      if (mod === 'C' && chords[key]) {
        stop(e)
        prefix = key
        toast('Ctrl+' + key + '  ·  다음 키를 누르세요')
        timer = setTimeout(reset, 3500)
        return
      }
      if (key === 'Tab' && !locked() && ed.contains(e.target)) {
        stop(e)
        if (shift) act('hanging')
        else document.execCommand('insertText', false, '\t')
        return
      }
      if (ctrl && /^\d$/.test(key) && !shift) {
        stop(e)
        act('styleIndex', null, Number(key))
        return
      }
      if (mod === 'AS' && ['ArrowLeft', 'ArrowRight'].includes(key)) {
        stop(e)
        getSelection().modify('move', key === 'ArrowLeft' ? 'backward' : 'forward', 'word')
        return
      }
      if (!mod && key === 'F4') {
        stop(e)
        blockKey()
        return
      }
      if (['A', 'AS'].includes(mod) && /^\d$/.test(key)) {
        stop(e)
        act('pending')
        return
      }
      const id = commands[mod ? mod + '-' + key : key]
      if (!id) return
      stop(e)
      closePop()
      act(id)
    },
    true,
  )
}
