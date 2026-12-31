import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { zipSync } from 'fflate'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const txt = (path) => read(path, 'utf8')
const version = process.argv[2] || '0.0.0'
if (!/^\d+\.\d+\.\d+$/.test(version) || version.split('.').some((n) => +n > 65534))
  throw new Error('Expected X.Y.Z with components in 0..65534')
const dist = 'dist'
mkdirSync(dist, { recursive: true })
write(
  dist + '/Version.cs',
  [
    'using System.Reflection;',
    '[assembly: AssemblyVersion("' + version + '.0")]',
    '[assembly: AssemblyFileVersion("' + version + '.0")]',
    '[assembly: AssemblyInformationalVersion("v' + version + '")]',
  ].join('\n'),
)
const result = await build({
  define: { __APP_VERSION__: JSON.stringify(version === '0.0.0' ? '로컬 빌드' : 'v' + version) },
  absWorkingDir: process.cwd(),
  entryPoints: ['./app.js'],
  bundle: true,
  write: false,
  minify: true,
  loader: { '.hwpx': 'base64' },
  legalComments: 'inline',
})
const html = txt('index.html')
  .replace('/*STYLE*/', () => txt('app.css') + '\n' + txt('picture.css') + '\n' + txt('reader.css'))
  .replace('/*SCRIPT*/', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!--LICENSES-->', () =>
    [txt('LICENSE'), txt('NOTICE.txt')].join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  )
write(dist + '/세종대왕.html', html)
const files = [
  'app.js',
  'reader.js',
  'reader.css',
  'reader-test.mjs',
  'pictures.js',
  'picture-format.js',
  'picture.css',
  'picture-test.mjs',
  'hwpx.js',
  'index.html',
  'app.css',
  'build.mjs',
  'package.json',
  'package-lock.json',
  'README.md',
  'README.dev.md',
  'scripts/plan.mjs',
  'scripts/plan.test.mjs',
  'scripts/publish.ps1',
  '.github/workflows/release.yml',
  'MAJOR',
  'AGENTS.md',
  '.gitignore',
  '.gitattributes',
  'docs/index.html',
  'docs/.nojekyll',
  'docs/editor.png',
  'LICENSE',
  'NOTICE.txt',
  'Skeleton.hwpx',
  'test.mjs',
  'layout-test.mjs',
  'table.js',
  'cell-inspector.js',
  'cells-test.mjs',
  'pages.js',
  'dialogs.js',
  'keys.js',
  'Desktop.cs',
  'build-windows.ps1',
  'sejong.ico',
]
const src = {}
for (const name of files) src['sejong/' + name] = new Uint8Array(read(name))
write(dist + '/세종대왕-소스.zip', zipSync(src))
console.log('세종대왕.html', Buffer.byteLength(html), 'bytes')
