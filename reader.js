// Reuse the real, selectable document. Only the screen viewport moves between
// pages. No second editor, copied document, canvas rasterization or print markup.
export function createReader({scroll, paper, pages, pageCount, getZoom, act}) {
  const $ = s => document.querySelector(s)
  const desk = $('#desk')
  const book = document.createElement('div')
  book.id = 'book'
  desk.before(book)
  book.innerHTML = '<button id="turned" aria-label="앞장으로"></button>' +
    '<button id="remaining" aria-label="다음 장으로"></button>' +
    '<div id="leafBack" aria-hidden="true"></div>'
  book.append(desk)
  const turned = $('#turned'), remaining = $('#remaining')
  const controls = document.createElement('div')
  controls.id = 'turnControls'
  const arrow = (id, label, path) => '<button id="'+id+'" aria-label="'+label+'" title="'+label+'">' +
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="'+path+'"/></svg></button>'
  controls.innerHTML = arrow('turnPrev','이전 쪽','M15 5l-7 7 7 7') +
    '<output aria-live="polite"></output>' + arrow('turnNext','다음 쪽','M9 5l7 7-7 7')
  $('footer').append(controls)
  const prev = $('#turnPrev'), next = $('#turnNext')
  const root = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let enabled = false, current = 1, scale = 1, percent = 100, transition
  let storedTop = 0, storedLeft = 0, entry = 1, generation = 0
  const limit = n => Math.min(pages.count, Math.max(1, Math.round(n)))
  function counter(button, n, label, direction) {
    button.hidden = !n
    const text = label+' '+n+'장'
    button.dataset.count = text
    if (button === remaining) book.dataset.count = text
    button.setAttribute('aria-label',text+' · '+direction)
    const layers = Math.min(6, n)
    const shadows = []
    for (let i=1; i<=layers; i++) {
      const x = (button === remaining ? 1 : -1) * i * 3
      shadows.push(x+'px '+i+'px 0 -0.5px #fefefe', x+'px '+i+'px 0 0.5px #9ca5b2')
    }
    shadows.push('0 3px 10px #29364a26')
    button.style.boxShadow = shadows.join(',')
  }
  function layout() {
    if (!enabled) return
    current = limit(current)
    const vw = scroll.clientWidth, vh = scroll.clientHeight
    const fit = Math.min((vw-52)/pages.width, (vh-40)/pages.height)
    scale = Math.max(0.06,fit*percent/100)
    const w = pages.width*scale, h = pages.height*scale
    const width = Math.max(vw, w+52), height = Math.max(vh, h+40)
    const left = (width-w)/2 + (current > 1 ? Math.min((w+2)/2, (width-w)/2-26) : 0)
    book.style.width = width+'px'
    book.style.height = height+'px'
    for (const [key,v] of Object.entries({
      w, h, left, top:(height-h)/2, offset:-(current-1)*pages.pitch,
    })) book.style.setProperty('--leaf-'+key,v+'px')
    book.style.setProperty('--reading-scale',scale)
    counter(turned,current-1,'넘긴 종이','이전 쪽')
    counter(remaining,pages.count-current,'남은 종이','다음 쪽')
    prev.disabled = current === 1
    next.disabled = current === pages.count
    controls.querySelector('output').textContent = current+' / '+pages.count+' 쪽'
    pageCount()
  }
  function stop() {
    generation++
    transition?.skipTransition()
    transition = null
    delete root.dataset.turn
  }
  function go(n, animate = true) {
    if (!enabled || !Number.isFinite(n)) return
    const target = limit(n)
    if (target === current) return
    stop()
    const token = generation
    const change = () => {
      if (!enabled || generation !== token) return
      current = target
      layout()
      scroll.scrollTop = 0
    }
    if (!animate || reduced.matches || !document.startViewTransition || Math.abs(target-current)>1)
      return change()
    root.dataset.turn = target > current ? 'forward' : 'backward'
    // The browser snapshots only the clipped sheet. A separate blank surface
    // becomes its reverse after the spine has rotated through 90 degrees.
    transition = document.startViewTransition(change)
    transition.finished.finally(() => {
      if (generation === token) {
        transition = null
        delete root.dataset.turn
      }
    })
  }
  function displayZoom(value) {
    $('#slider').value = value
    $('#zoom [data-act=zoom]').textContent = value+'%'
  }
  function zoom(value) {
    percent = Math.max(30,Math.min(200,Math.round(value)))
    displayZoom(percent)
    layout()
    scroll.scrollLeft = Math.max(0,(book.offsetWidth-scroll.clientWidth)/2)
  }
  function open(saved) {
    if (enabled) return
    storedTop = scroll.scrollTop
    storedLeft = scroll.scrollLeft
    current = entry = saved?.page || 1
    enabled = true
    document.body.classList.add('reading')
    $('#find').hidden = true
    $('#replaceRow').hidden = true
    zoom(saved?.zoom || 100)
    scroll.scrollTop = 0
    pages.reflow()
  }
  function close(restorePosition = true) {
    if (!enabled) return
    stop()
    enabled = false
    document.body.classList.remove('reading')
    displayZoom(getZoom())
    if (restorePosition) {
      pages.reflow()
      scroll.scrollTo(storedLeft,current === entry ? storedTop : (current-1)*pages.pitch*getZoom()/100)
    }
  }
  function reveal(range) {
    if (!enabled) return
    const rect = range.getBoundingClientRect()
    const y = (rect.top-paper.getBoundingClientRect().top)/scale
    go(1+Math.floor(y/pages.pitch),false)
    const view = scroll.getBoundingClientRect(), match = range.getBoundingClientRect()
    if (match.bottom > view.bottom || match.top < view.top)
      scroll.scrollTop += match.top - view.top - view.height/2
  }

  prev.onclick = turned.onclick = () => go(current-1)
  next.onclick = remaining.onclick = () => go(current+1)
  new ResizeObserver(layout).observe(scroll)
  window.addEventListener('keydown', e => {
    if (!enabled || e.isComposing || e.altKey || e.metaKey || $('dialog[open]') ||
      !$('#popup').hidden || e.target.closest('input,select,textarea,#find')) return
    if (e.key === 'Escape') {
      if (!$('#find').hidden) return
      e.preventDefault()
      e.stopPropagation()
      return act('edit')
    }
    if (e.shiftKey && e.key !== ' ') return
    if (e.key === ' ' && e.target.closest('button')) return
    const offset = {ArrowLeft:-1, ArrowRight:1, PageUp:-1, PageDown:1, ' ':e.shiftKey ? -1 : 1}[e.key]
    if (offset || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      e.stopPropagation()
      go(offset ? current+offset : e.key === 'Home' ? 1 : pages.count)
    }
  },true)
  let wheel = 0, lastWheel = 0, lastFlip = -Infinity
  scroll.addEventListener('wheel', e => {
    if (!enabled || e.ctrlKey || e.shiftKey || !e.deltaY) return
    if (e.deltaY > 0 ? scroll.scrollTop+scroll.clientHeight < scroll.scrollHeight-1 : scroll.scrollTop>1) return
    e.preventDefault()
    const now = performance.now()
    if (now-lastWheel>180 || Math.sign(wheel)!==Math.sign(e.deltaY)) wheel = 0
    lastWheel = now
    if (now-lastFlip<520) return
    wheel += e.deltaY*(e.deltaMode ? 24 : 1)
    if (Math.abs(wheel)>=55) {
      go(current+Math.sign(wheel))
      wheel = 0
      lastFlip = now
    }
  },{passive:false})
  let touch
  scroll.addEventListener('touchstart',e=>{
    touch = enabled && e.touches.length === 1 && scroll.scrollWidth <= scroll.clientWidth+1 ? e.touches[0] : null
  },{passive:true})
  scroll.addEventListener('touchend',e=>{
    if (!touch || e.touches.length) return
    const last = e.changedTouches[0]
    const dx = touch.clientX-last.clientX, dy = touch.clientY-last.clientY
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5) go(current+Math.sign(dx))
    touch = null
  })
  return {
    open, close, go, layout, reveal, zoom,
    get enabled() { return enabled },
    get current() { return current },
    get scale() { return scale },
    get percent() { return percent },
  }
}
