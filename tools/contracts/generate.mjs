// Generate desktop types directly from the installed backend's OpenAPI contract.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import openapiTS, { astToString } from 'openapi-typescript'

const schema = execFileSync(process.env.PYTHON || 'python', ['-c',
  'import json; from backend.main import app; print(json.dumps(app.openapi()))'], { encoding: 'utf8' })
const path = 'src/lib/api.generated.ts'
const types = astToString(await openapiTS(JSON.parse(schema)))
if (process.argv.includes('--check')) {
  if (types !== readFileSync(path, 'utf8').replaceAll('\r\n', '\n')) throw new Error('Regenerate API types with node tools/contracts/generate.mjs')
} else writeFileSync(path, types)
