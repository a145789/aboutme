import fs from 'node:fs'
import path from 'node:path'

const clientDir = path.resolve(process.cwd(), 'dist/client')

if (!fs.existsSync(clientDir)) {
  throw new Error(`Expected build output at ${clientDir}`)
}

// TanStack Start prerenders dynamic params using percent-encoded folder names.
// Static hosts like GitHub Pages decode request URLs before disk lookup, so rename them.
for (const entry of fs.readdirSync(clientDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  if (!/%[0-9A-Fa-f]{2}/.test(entry.name)) continue

  let decoded
  try {
    decoded = decodeURIComponent(entry.name)
  } catch {
    continue
  }

  if (!decoded || decoded === entry.name) continue
  if (decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
    console.warn(`Skipping unsafe decoded directory name: ${entry.name} -> ${decoded}`)
    continue
  }

  const from = path.join(clientDir, entry.name)
  const to = path.join(clientDir, decoded)
  if (fs.existsSync(to)) {
    fs.rmSync(to, { recursive: true, force: true })
  }
  fs.renameSync(from, to)
  console.log(`Renamed prerendered folder: ${entry.name} -> ${decoded}`)
}

// GitHub Pages SPA fallback
const indexPath = path.join(clientDir, 'index.html')
const notFoundPath = path.join(clientDir, '404.html')
if (fs.existsSync(indexPath)) {
  fs.copyFileSync(indexPath, notFoundPath)
  console.log('Generated dist/client/404.html')
}
