// Converts the bundled Chakra Petch .woff into the typeface JSON that
// three.js needs for extruded text. Re-run with `npm run font` only if you
// change the font or need characters outside Latin-1.
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'

const src = 'node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff'
const buf = readFileSync(src)
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const r = Math.round
const glyphs = {}
for (let code = 32; code < 256; code++) {
  const ch = String.fromCharCode(code)
  const g = font.charToGlyph(ch)
  if (!g || (g.index === 0 && ch !== ' ')) continue
  let o = ''
  for (const c of g.path.commands) {
    if (c.type === 'M') o += `m ${r(c.x)} ${r(c.y)} `
    else if (c.type === 'L') o += `l ${r(c.x)} ${r(c.y)} `
    else if (c.type === 'Q') o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `
    else if (c.type === 'C') o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `
  }
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: g.xMin ?? 0, x_max: g.xMax ?? 0, o }
}
writeFileSync(
  'src/data/hero-font.json',
  JSON.stringify({
    glyphs,
    familyName: 'Chakra Petch',
    ascender: font.ascender,
    descender: font.descender,
    underlinePosition: -100,
    underlineThickness: 50,
    boundingBox: { xMin: font.tables.head.xMin, xMax: font.tables.head.xMax, yMin: font.tables.head.yMin, yMax: font.tables.head.yMax },
    resolution: font.unitsPerEm,
  }),
)
console.log(`wrote ${Object.keys(glyphs).length} glyphs`)
