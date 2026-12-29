// Opens WineWood in full screen, in the browser this computer already uses, so earlier creations are still there.
import { execFileSync, spawn } from 'node:child_process'
import { basename } from 'node:path'

const url = 'http://localhost:1420'

export function appBrowser(read) {
  try {
    const prog = read('HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice', '/v', 'ProgId').match(/ProgId\s+REG_SZ\s+(\S+)/)[1]
    const exe = read(`HKCR\\${prog}\\shell\\open\\command`, '/ve').match(/REG_(?:EXPAND_)?SZ\s+(?:"([^"]+\.exe)"|(\S+\.exe))/i)
    const path = exe[1] ?? exe[2]
    // Only these can show a page as an app window.
    return /^(chrome|msedge|brave|vivaldi)\.exe$/i.test(basename(path.replaceAll('\\', '/'))) ? path : null
  } catch { return null }
}

async function up() {
  for (let i = 0; i < 240; i++) {
    if (await fetch(url).then(async r => (await r.text()).includes('WineWood'), () => false)) return true
    await new Promise(done => setTimeout(done, 250))
  }
  return false
}

if (process.argv[2] !== 'test' && await up()) {
  const browser = appBrowser((...query) => execFileSync('reg', ['query', ...query], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
  const go = (cmd, args) => new Promise(done => { const p = spawn(cmd, args, { detached: true, stdio: 'ignore' }); p.on('error', () => done(false)); p.on('spawn', () => { p.unref(); done(true) }) })
  if (!browser || !await go(browser, [`--app=${url}`, '--start-fullscreen'])) await go('explorer', [url])
}
