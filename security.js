// Hancom OWPML Document.cpp, Zip/encrypt.cpp and Zip/zip.cpp.
// These parameters are fixed by the file format, not defaults for new protocols.
import { deflateSync, inflateSync, strFromU8, strToU8, zipSync } from 'fflate'

const odf = 'urn:oasis:names:tc:opendocument:xmlns:manifest:1.0'
const config = 'urn:oasis:names:tc:opendocument:xmlns:config:1.0'
const manifest = 'META-INF/manifest.xml'
const settings = 'settings.xml'
const aes = 'http://www.w3.org/2001/04/xmlenc#aes256-cbc'
const sha = 'http://www.w3.org/2000/09/xmldsig#sha256'
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>'
const random = () => crypto.getRandomValues(new Uint8Array(16))
const hash = async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', data))
const checksum = (bytes) => hash(bytes.subarray(0, 1024))
const base64 = (data) => btoa(String.fromCharCode(...data))
const all = (node, name) => [...node.getElementsByTagNameNS('*', name)]
const serialize = (doc) => strToU8(declaration + new XMLSerializer().serializeToString(doc.documentElement))
const attr = (el, name) => el?.getAttribute(name) ?? el?.getAttributeNS(el.namespaceURI, name)
function check(valid) {
  if (!valid) throw Error('지원하지 않거나 손상된 HWPX 암호 설정입니다.')
}
function parse(bytes) {
  const text = strFromU8(bytes)
  check(!/<!DOCTYPE|<!ENTITY/i.test(text))
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  check(!all(doc, 'parsererror').length)
  return doc
}
function decode(value, size) {
  check(value && value.length < 256)
  const data = Uint8Array.from(atob(value), c => c.charCodeAt(0))
  check(data.length === size)
  return data
}
function equal(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}
function rounds(value) {
  const count = Number(value)
  check(Number.isSafeInteger(count) && count > 0 && count <= 1000000)
  return count
}
const kdf = (salt, iterations) => ({ name: 'PBKDF2', hash: 'SHA-1', salt, iterations })
const importKey = (bytes, usage) => crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, [usage])
export async function openingKey(password) {
  check(password && crypto.subtle)
  return importKey(await hash(strToU8(password)), 'deriveKey')
}
function entryKey(key, salt, iterations) {
  return crypto.subtle.deriveKey(kdf(salt, iterations), key, { name: 'AES-CBC', length: 256 },
    false, ['encrypt', 'decrypt'])
}
export async function writingKey(password, salt = random(), iterations = 1024) {
  check(password && crypto.subtle)
  const key = await importKey(strToU8(password), 'deriveBits')
  const bits = await crypto.subtle.deriveBits(kdf(salt, iterations), key, 128)
  return { salt, iterations, verifier: new Uint8Array(bits) }
}
export async function canEdit(password, write) {
  if (!password) return false
  const result = await writingKey(password, write.salt, write.iterations)
  return equal(result.verifier, write.verifier)
}

function writeSets(doc) {
  return all(doc, 'config-item-set').filter(el => attr(el, 'name') === 'ModifyPasswordInfo')
}
export function writeInfo(files) {
  if (!files[settings]) return null
  const doc = parse(files[settings])
  const sets = writeSets(doc)
  if (!sets.length) return null
  check(sets.length === 1)
  const items = all(sets[0], 'config-item')
  const values = Object.fromEntries(items.map(el => [attr(el, 'name'), el.textContent.trim()]))
  check(items.length === 4 && values['algorithm-name'] === 'PBKDF2')
  return { salt: decode(values.salt, 16), iterations: rounds(values['iteration-count']),
    verifier: decode(values.hash, 16) }
}
function updateWrite(files, write) {
  if (!files[settings] && !write) return
  const doc = parse(files[settings] || strToU8('<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app"/>'))
  const sets = writeSets(doc)
  if (!sets.length && !write) return
  for (const el of sets) el.remove()
  if (write) {
    const set = doc.createElementNS(config, 'config:config-item-set')
    set.setAttribute('name', 'ModifyPasswordInfo')
    for (const [name, type, value] of [
      ['algorithm-name', 'string', 'PBKDF2'], ['salt', 'base64Binary', base64(write.salt)],
      ['iteration-count', 'int', write.iterations], ['hash', 'base64Binary', base64(write.verifier)],
    ]) {
      const item = doc.createElementNS(config, 'config:config-item')
      item.setAttribute('name', name)
      item.setAttribute('type', type)
      item.textContent = value
      set.append(item)
    }
    doc.documentElement.append(set)
  }
  files[settings] = serialize(doc)
}

// Web Crypto always adds a full PKCS#7 block to aligned input. HWPX uses
// zero-fill instead, so adapt just that terminal block at the API boundary.
async function encrypt(data, key, iv) {
  const raw = deflateSync(data)
  const aligned = new Uint8Array(Math.ceil(raw.length / 16) * 16)
  aligned.set(raw)
  const result = await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, aligned)
  return new Uint8Array(result, 0, aligned.length)
}
async function decrypt(data, key, iv, size) {
  const tail = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: data.subarray(-16) }, key, new Uint8Array())
  const blocks = new Uint8Array(data.length + 16)
  blocks.set(data)
  blocks.set(new Uint8Array(tail), data.length)
  const raw = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, blocks)
  const bytes = inflateSync(new Uint8Array(raw), { out: new Uint8Array(size + 1) })
  check(bytes.length === size)
  return bytes
}

// Validate the entire manifest before asking for a password or allocating output.
export function encryptedEntries(files) {
  if (!files[manifest]) return []
  const doc = parse(files[manifest])
  const seen = new Set()
  let total = Object.values(files).reduce((sum, bytes) => sum + bytes.length, 0), work = 0
  const entries = all(doc, 'encryption-data').map(enc => {
    const entry = enc.parentElement
    const path = attr(entry, 'full-path')
    const size = Number(attr(entry, 'size'))
    const data = files[path]
    const [alg] = all(enc, 'algorithm')
    const [derive] = all(enc, 'key-derivation')
    const [start] = all(enc, 'start-key-generation')
    check(entry.localName === 'file-entry' && !seen.has(path) && data instanceof Uint8Array &&
      data.length > 0 && data.length % 16 === 0 && Number.isSafeInteger(size) &&
      size >= 0 && size <= 65 * 1024 * 1024 && (total += Math.max(0, size - data.length)) <= 160 * 1024 * 1024)
    seen.add(path)
    check(attr(enc, 'checksum-type') === odf + '#sha256-1k' &&
      attr(alg, 'algorithm-name') === aes && attr(derive, 'key-derivation-name') === odf + '#pbkdf2' &&
      attr(derive, 'key-size') === '32' && attr(start, 'start-key-generation-name') === sha &&
      attr(start, 'key-size') === '32')
    const iterations = rounds(attr(derive, 'iteration-count'))
    check((work += iterations) <= 8000000)
    return { path, size, iterations, salt: decode(attr(derive, 'salt'), 16),
      iv: decode(attr(alg, 'initialisation-vector'), 16), digest: decode(attr(enc, 'checksum'), 32) }
  })
  return entries
}
export async function unlock(files, entries, key) {
  const result = { ...files }
  for (const { path, size, iterations, salt, iv, digest } of entries) {
    const bytes = await decrypt(files[path], await entryKey(key, salt, iterations), iv, size)
    check(equal(await checksum(bytes), digest))
    result[path] = bytes
  }
  return result
}

async function protect(files, doc, key) {
  function add(parent, name, attrs) {
    const el = doc.createElementNS(odf, 'odf:' + name)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    parent.append(el)
    return el
  }
  const types = new Map(all(parse(files['Contents/content.hpf']), 'item')
    .map(el => [attr(el, 'href'), attr(el, 'media-type')]))
  const container = 'META-INF/container.xml'
  if (files[container]) {
    const xml = parse(files[container])
    for (const el of all(xml, 'rootfile')) if (/^Preview\//i.test(attr(el, 'full-path'))) el.remove()
    files[container] = serialize(xml)
  }
  for (const [path, bytes] of Object.entries(files)) {
    if (/^Preview\//i.test(path)) { delete files[path]; continue }
    if (['mimetype', 'version.xml', 'Contents/content.hpf', container, 'META-INF/container.rdf', manifest].includes(path) || path.endsWith('/')) continue
    const salt = random(), iv = random()
    const entry = add(doc.documentElement, 'file-entry', { 'full-path': path,
      'media-type': types.get(path) || (path.endsWith('.xml') ? 'application/xml' : 'application/octet-stream'),
      size: bytes.length })
    const enc = add(entry, 'encryption-data', { 'checksum-type': odf + '#sha256-1k',
      checksum: base64(await checksum(bytes)) })
    add(enc, 'algorithm', { 'algorithm-name': aes, 'initialisation-vector': base64(iv) })
    add(enc, 'key-derivation', { 'key-derivation-name': odf + '#pbkdf2', 'key-size': 32,
      'iteration-count': 1024, salt: base64(salt) })
    add(enc, 'start-key-generation', { 'start-key-generation-name': sha, 'key-size': 32 })
    files[path] = [await encrypt(bytes, await entryKey(key, salt, 1024), iv), { level: 0 }]
  }
}

export async function securePackage(files, { open, write } = {}) {
  updateWrite(files, write)
  if (open || files[manifest]) {
    const doc = parse(files[manifest] || strToU8('<odf:manifest xmlns:odf="' + odf + '"/>'))
    const old = all(doc, 'encryption-data')
    for (const node of old) node.parentElement.remove()
    if (open) await protect(files, doc, open)
    if (open || old.length) files[manifest] = serialize(doc)
  }
  const mime = files.mimetype || strToU8('application/hwp+zip')
  delete files.mimetype
  if (files['version.xml']) files['version.xml'] = [files['version.xml'], { level: 0 }]
  const archive = zipSync({ mimetype: [mime, { level: 0 }], ...files }, { level: 5 })
  if ((open || write) && archive.length > 50 * 1024 * 1024)
    throw Error('보호한 문서가 세종에서 열 수 있는 50 MB를 초과합니다.')
  return archive
}
