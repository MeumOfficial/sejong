import { encode } from './third_party/uqr.mjs'

export function qrImage(value) {
  let link
  try {
    const url = new URL(/^[a-z][\w+.-]*:/i.test(value) ? value : 'https://' + value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        (!url.hostname.includes('.') && url.hostname !== 'localhost' && !url.hostname.includes(':')))
      throw Error()
    link = url.href
  } catch {
    throw Error('http 또는 https로 연결되는 웹 주소를 입력해 주세요.')
  }
  let qr
  try {
    qr = encode(link, { border: 4, ecc: 'M' })
  } catch {
    throw Error('주소가 너무 깁니다. 짧은 링크로 다시 시도해 주세요.')
  }
  // Integer modules and an opaque four-module margin survive zoom and dark paper.
  const canvas = document.createElement('canvas')
  const scale = 12
  canvas.width = canvas.height = qr.size * scale
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000'
  qr.data.forEach((row, y) => row.forEach((black, x) => {
    if (black) ctx.fillRect(x * scale, y * scale, scale, scale)
  }))
  const img = document.createElement('img')
  img.dataset.qr = 'true'
  img.alt = 'QR 코드'
  img.width = qr.size * Math.max(3, Math.ceil(144 / qr.size))
  img.src = canvas.toDataURL('image/png')
  return img
}
