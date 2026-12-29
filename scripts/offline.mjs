import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, join } from 'node:path'
const mime = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp3': 'audio/mpeg' }
const read = (name) => readFileSync(join('dist', name), 'utf8')
const data = (name) =>
  'data:' + mime[extname(name)] + ';base64,' + readFileSync(join('dist/assets', name)).toString('base64')
let page = read('index.html')
page = page
  .replace(/<link rel="stylesheet"[^>]+href="([^"]+)">/g, (_, path) => {
    const css = read(path).replace(/url\(\.\/([^)]+)\)/g, (_, name) => 'url(' + data(name) + ')')
    return '<style>' + css + '</style>'
  })
  .replace(/\.\/assets\/([\w.-]+\.svg)/g, (_, name) => data(name))
page = page.replace(/<script type="module"[^>]+src="([^"]+)"><\/script>/g, (_, path) => {
  const js = read(path)
    .replace(/new URL\("([^"]+\.mp3)",\s*import\.meta\.url\)\.href/g, (_, name) => JSON.stringify(data(name)))
    .replace(/<\/script/gi, '<\\/script')
  if (js.includes('import.meta.url') || !js.includes('data:audio/mpeg')) throw Error('Audio was not embedded')
  return '<script type="module">' + js + '</script>'
})
if (page.includes('./assets/')) throw Error('Unresolved assets')
mkdirSync('offline', { recursive: true })
page = page.replace(
  '</body>',
  () =>
    '<template id=third-party-notices>' +
    read('NOTICE.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
)
writeFileSync('offline/Pinball-Chaos-Engine.html', page)
