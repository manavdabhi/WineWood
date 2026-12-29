// Ends with 0 when an up-to-date API is already running, and with 1 when one has to be started.
// The supervised backend drains active jobs and downloads when its files change.

const health = () => fetch('http://127.0.0.1:8000/api/health').then(r => (r.ok ? r.json() : null), () => null)

const api = await health()
if (!api) process.exit(1)
// Something else is using the port, or it is ours and matches the files on disk.
if (api.catalog !== '/api/models/local' || api.current === true) process.exit(0)

console.log('WineWood is finishing active requests before restarting. For older versions, close the API window and start WineWood again.')
process.exit(0)
