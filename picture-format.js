// All editing coordinates use CSS pixels. HWPX uses 1/7200 inch.
const unit = (px) => Math.round(px * 75)
const clamp = (n, hi) => Math.max(0, Math.min(n || 0, hi))
const child = (el, name) => el && [...el.children].find((n) => n.localName === name)
const num = (el, name) => Number(el?.getAttribute(name)) || 0
const attr = (el, name) => el?.getAttribute(name)
const defaults = {
  layout: 'inline', border: 0, color: '#25364d', gray: false, shadow: false,
  transparency: 0, left: 0, top: 0, right: 0, bottom: 0,
}
export function pictureState(img) {
  return { ...defaults, width: img.width, height: img.height || img.width,
    ...JSON.parse(img.dataset.picture || '{}') }
}

export function paintPicture(img, state) {
  const p = { ...defaults, ...state }
  img.dataset.picture = JSON.stringify(p)
  img.draggable = false
  img.width = Math.round(p.width)
  img.height = Math.round(p.height)
  const s = img.style
  s.width = p.width + 'px'
  s.height = 'auto'
  s.aspectRatio = p.width + ' / ' + p.height
  s.display = p.layout === 'block' ? 'block' : 'inline-block'
  s.cssFloat = ['left', 'right'].includes(p.layout) ? p.layout : 'none'
  s.margin = { left: '0 10px 5px 0', right: '0 0 5px 10px', block: '6px auto' }[p.layout] || '0'
  s.opacity = 1 - p.transparency / 100
  s.filter = p.gray ? 'grayscale(1)' : 'none'
  s.outline = p.border ? p.border + 'px solid ' + p.color : 'none'
  s.outlineOffset = -p.border + 'px'
  s.boxShadow = p.shadow ? '3px 4px 8px #0005' : 'none'
  s.setProperty('object-view-box', 'inset(' + [p.top, p.right, p.bottom, p.left].join('% ') + '%)')
}

function dimensions(pic) {
  const dim = child(pic, 'imgDim'), org = child(pic, 'orgSz')
  return [num(dim, 'dimwidth') || num(org, 'width'), num(dim, 'dimheight') || num(org, 'height')]
}
function readState(pic) {
  const pos = child(pic, 'pos'), sz = child(pic, 'sz') || child(pic, 'curSz')
  const data = child(pic, 'img'), line = child(pic, 'lineShape'), clip = child(pic, 'imgClip')
  const [w, h] = dimensions(pic)
  const color = attr(line, 'color')
  const layout = ['0', 'false'].includes(attr(pos, 'treatAsChar'))
    ? attr(pic, 'textWrap') === 'TOP_AND_BOTTOM' ? 'block'
      : attr(pos, 'horzAlign') === 'RIGHT' ? 'right' : 'left'
    : 'inline'
  const crop = (side, length, end) => {
    if (!length || !clip?.hasAttribute(side)) return 0
    const v = num(clip, side) / length
    return clamp((end ? 1 - v : v) * 100, 99)
  }
  const p = {
    layout, width: (num(sz, 'width') || w) / 75, height: (num(sz, 'height') || h) / 75,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : defaults.color,
    border: attr(line, 'style') === 'NONE' ? 0 : clamp(num(line, 'width') / 75, 100),
    shadow: !!child(child(pic, 'effects'), 'shadow'),
    gray: ['GRAY_SCALE', 'BLACK_WHITE'].includes(attr(data, 'effect')),
    transparency: clamp(Math.round(num(data, 'alpha') * 100 / 255), 100),
    left: crop('left', w), right: crop('right', w, true),
    top: crop('top', h), bottom: crop('bottom', h, true),
  }
  if (p.left + p.right >= 100) p.left = p.right = 0
  if (p.top + p.bottom >= 100) p.top = p.bottom = 0
  return p
}
export function loadPicture(img, pic) {
  const p = readState(pic)
  if (p.width > 0 && p.height > 0) paintPicture(img, p)
  else if (p.width > 0) img.width = Math.round(p.width)
}

// Keep the original binary and clone XML so unedited fields (including captions,
// transforms, vendor extensions and other effects) stay intact.
export function pictureWriter({ files, manifest, hrefs, nextID, make, attrs }) {
  const items = manifest.getElementsByTagNameNS('*', 'manifest')[0]
  let sequence = 0
  function embed(img) {
    const match = /^data:image\/(png|jpeg|gif|bmp|webp);base64,/.exec(img.src)
    if (!match || !items) throw Error('그림을 문서에 넣을 수 없습니다.')
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1]
    let id, path
    do {
      id = 'sejongImage' + ++sequence
      path = 'BinData/' + id + '.' + ext
    } while (hrefs.has(id) || files[path])
    files[path] = Uint8Array.from(atob(img.src.slice(match[0].length)), c => c.charCodeAt(0))
    const item = manifest.createElementNS(items.namespaceURI, 'opf:item')
    items.append(attrs(item, { id, href: path, 'media-type': 'image/' + match[1], isEmbeded: 1 }))
    return id
  }
  return (img, original, xml) => {
    const node = (tag, values) => make(xml, tag, values)
    const core = (tag, values) => make(xml, tag, values, 'hc')
    const p = pictureState(img)
    const old = original ? readState(original) : {}
    const changed = (...keys) => keys.some(k => p[k] !== old[k])
    const width = Math.max(1, unit(p.width)), height = Math.max(1, unit(p.height))
    let pic = original?.cloneNode(true)
    if (!pic) {
      const id = embed(img)
      const w = unit(img.naturalWidth || p.nativeWidth || p.width)
      const h = unit(img.naturalHeight || p.nativeHeight || p.height)
      const zero = { left: 0, right: 0, top: 0, bottom: 0 }
      pic = node('pic', {
        id: nextID(), zOrder: sequence, numberingType: 'PICTURE', lock: 0,
        dropcapstyle: 'None', href: '', groupLevel: 0, instid: nextID(), reverse: 0,
      })
      const render = node('renderingInfo')
      for (const key of ['transMatrix', 'scaMatrix', 'rotMatrix'])
        render.append(core(key, { e1: 1, e2: 0, e3: 0, e4: 0, e5: 1, e6: 0 }))
      const rect = node('imgRect')
      rect.append(core('pt0', {x:0,y:0}), core('pt1', {x:w,y:0}),
        core('pt2', {x:w,y:h}), core('pt3', {x:0,y:h}))
      const comment = node('shapeComment')
      comment.textContent = img.dataset.qr ? 'QR 코드' : '그림'
      pic.append(
        node('offset', {x:0,y:0}), node('orgSz', {width:w,height:h}), node('curSz'),
        node('flip', {horizontal:0,vertical:0}), node('rotationInfo', {angle:0,rotateimage:1}),
        render, rect, node('imgClip'), node('inMargin', zero), node('imgDim', {dimwidth:w,dimheight:h}),
        core('img', {binaryItemIDRef:id,bright:0,contrast:0}), node('effects'),
        node('sz', {protect:0}), node('pos', {affectLSpacing:0,holdAnchorAndSO:0}),
        node('outMargin', zero), comment,
      )
    }
    const get = tag => child(pic, tag)
    const ensure = (tag, before) => get(tag) || pic.insertBefore(node(tag), get(before) || null)
    const [w, h] = dimensions(pic)
    if (changed('width', 'height')) {
      attrs(ensure('sz', 'pos'), { width, height, widthRelTo:'ABSOLUTE', heightRelTo:'ABSOLUTE' })
      attrs(ensure('curSz', 'flip'), { width, height })
      const rot = get('rotationInfo')
      if (rot && !num(rot, 'angle')) attrs(rot, {centerX:Math.round(width/2), centerY:Math.round(height/2)})
      const scale = child(get('renderingInfo'), 'scaMatrix')
      if (scale) attrs(scale, {
        e1: width / (num(get('orgSz'), 'width') || width),
        e5: height / (num(get('orgSz'), 'height') || height),
      })
    }
    if (changed('top','right','bottom','left') && w && h)
      attrs(ensure('imgClip', 'inMargin'), {
        left: Math.round(w*p.left/100), right: Math.round(w*(1-p.right/100)),
        top: Math.round(h*p.top/100), bottom: Math.round(h*(1-p.bottom/100)),
      })
    if (changed('layout')) {
      const side = ['left','right'].includes(p.layout)
      attrs(pic, {textWrap:side ? 'SQUARE' : 'TOP_AND_BOTTOM', textFlow:'BOTH_SIDES'})
      attrs(ensure('pos', 'outMargin'), {
        treatAsChar: Number(p.layout === 'inline'), flowWithText:1, allowOverlap:0,
        vertRelTo:'PARA', horzRelTo:'COLUMN', vertAlign:'TOP', vertOffset:0, horzOffset:0,
        horzAlign: p.layout === 'block' ? 'CENTER' : p.layout === 'right' ? 'RIGHT' : 'LEFT',
      })
      attrs(ensure('outMargin', 'shapeComment'), {
        left:p.layout === 'right' ? 750 : 0, right:p.layout === 'left' ? 750 : 0,
        top:p.layout === 'block' ? 450 : 0, bottom:side ? 375 : p.layout === 'block' ? 450 : 0,
      })
    }
    if (changed('transparency')) attrs(get('img'), {alpha:Math.round(p.transparency*255/100)})
    if (changed('gray')) attrs(get('img'), {effect:p.gray ? 'GRAY_SCALE' : 'REAL_PIC'})
    if (changed('border','color')) {
      if (!p.border) get('lineShape')?.remove()
      else attrs(ensure('lineShape','imgRect'), {
        color:p.color, width:unit(p.border), style:'SOLID', endCap:'FLAT',
        headStyle:'NORMAL', tailStyle:'NORMAL', headfill:0, tailfill:0,
        headSz:'MEDIUM_MEDIUM', tailSz:'MEDIUM_MEDIUM', outlineStyle:'NORMAL', alpha:0,
      })
    }
    if (changed('shadow')) {
      const effects = ensure('effects','sz')
      child(effects,'shadow')?.remove()
      if (p.shadow) {
        const shadow = node('shadow', {
          style:'OUTSIDE', alpha:0.35, radius:600, direction:53, distance:375,
          alignStyle:'TOP_LEFT', rotationStyle:0,
        })
        const color = node('effectsColor', {type:'RGB', schemeIdx:-1, systemIdx:-1, presetIdx:-1})
        color.append(node('rgb', {r:0,g:0,b:0}))
        shadow.append(node('skew',{x:0,y:0}), node('scale',{x:1,y:1}), color)
        effects.prepend(shadow)
      }
    }
    return pic
  }
}
