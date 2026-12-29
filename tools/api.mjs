// Ends with 0 when an up-to-date API is already running, and with 1 when one has to be started.
// An API from before an update would ignore what the new screens ask for, so it is stopped first.
import { execFileSync } from 'node:child_process'

const health = () => fetch('http://127.0.0.1:8000/api/health').then(r => (r.ok ? r.json() : null), () => null)
const run = (cmd, ...args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return '' } }

const api = await health()
if (!api) process.exit(1)
// Something else is using the port, or it is ours and matches the files on disk.
if (api.catalog !== '/api/models/local' || api.current === true) process.exit(0)

console.log('\n WineWood was updated. Replacing the API that is still running.')
run('taskkill', '/F', '/T', '/FI', 'WINDOWTITLE eq WineWood API*')
for (let i = 0; i < 20 && await health(); i++) {
  // Still there: end the program that listens on the port.
  const line = run('netstat', '-ano', '-p', 'TCP').split(/\r?\n/).map(l => l.trim().split(/\s+/)).find(c => c[1] === '127.0.0.1:8000' && /:0$/.test(c[2]))
  if (line) run('taskkill', '/F', '/T', '/PID', line.at(-1))
  await new Promise(done => setTimeout(done, 500))
}
if (await health()) { console.log(' It could not be stopped. Close the window called WineWood API, then run this again.'); process.exit(0) }
process.exit(1)
