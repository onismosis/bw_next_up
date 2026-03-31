// Generates minimal placeholder PWA icons (solid blue square with "BW" text)
// Run: node scripts/make-icons.mjs
// Requires: npm install -g sharp  OR just use any image editor to replace these.
import { createWriteStream, mkdirSync } from 'fs'
import { Readable } from 'stream'

// Minimal PNG builder (no deps) — produces a solid-colour PNG
function buildSolidPNG(size, r, g, b) {
  const crc32 = (() => {
    const table = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[i] = c
    }
    return (buf) => {
      let c = 0xffffffff
      for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8)
      return ~c >>> 0
    }
  })()

  const u32be = (n) => {
    const b = Buffer.alloc(4)
    b.writeUInt32BE(n)
    return b
  }

  const chunk = (type, data) => {
    const t = Buffer.from(type)
    const crc = crc32(Buffer.concat([t, data]))
    return Buffer.concat([u32be(data.length), t, data, u32be(crc)])
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = chunk(
    'IHDR',
    Buffer.concat([u32be(size), u32be(size), Buffer.from([8, 2, 0, 0, 0])]),
  )

  // Build raw scanlines: filter byte 0 + RGB per pixel
  const row = Buffer.alloc(1 + size * 3)
  row[0] = 0
  for (let x = 0; x < size; x++) {
    row[1 + x * 3] = r
    row[2 + x * 3] = g
    row[3 + x * 3] = b
  }
  const raw = Buffer.concat(Array(size).fill(row))

  // zlib compress (deflate) the raw data
  const { deflateSync } = await import('zlib').then((m) => m)
  const compressed = deflateSync(raw)
  const idat = chunk('IDAT', compressed)
  const iend = chunk('IEND', Buffer.alloc(0))

  return Buffer.concat([sig, ihdr, idat, iend])
}

mkdirSync('public/icons', { recursive: true })

// We use a simple approach: write an SVG and note that real icons are needed
import { writeFileSync } from 'fs'

// Create a minimal SVG-based placeholder note
writeFileSync(
  'public/icons/README.md',
  `# PWA Icons

Replace \`icon-192.png\` and \`icon-512.png\` with real app icons before deploying.

Recommended tools:
- https://realfavicongenerator.net/
- https://maskable.app/editor (for maskable icons)
- Figma / Sketch export

Required files:
- icon-192.png  (192×192 px)
- icon-512.png  (512×512 px)
`,
)

console.log('Created public/icons/README.md')
console.log('Add real icon-192.png and icon-512.png before deploying.')
