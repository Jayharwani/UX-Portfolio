// Run once with: node scripts/build-glyphs.mjs
// Needs the dev dependency opentype.js and the font file, saved as scripts/Shrikhand-Regular.ttf from
// https://raw.githubusercontent.com/google/fonts/main/ofl/shrikhand/Shrikhand-Regular.ttf (SIL Open Font License).
import fs from 'node:fs';
import opentype from 'opentype.js';

const SIZE = 100;
const file = fs.readFileSync('scripts/Shrikhand-Regular.ttf');
const font = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const unit = SIZE / font.unitsPerEm;

const run = (text) => {
  let x = 0;
  const glyphs = font.stringToGlyphs(text).map((g, i, all) => {
    const path = g.getPath(0, 0, SIZE);
    const b = path.getBoundingBox();
    const out = { ch: text[i], x: +x.toFixed(2), d: path.toPathData(1), bb: [b.x1, b.y1, b.x2, b.y2].map((v) => +v.toFixed(1)) };
    x += g.advanceWidth * unit + (all[i + 1] ? font.getKerningValue(g, all[i + 1]) * unit : 0);
    return out;
  });
  return { width: +x.toFixed(2), glyphs };
};

fs.writeFileSync('src/hero3d/glyphs.json', JSON.stringify({ title: run('Make it pop.'), hull: run('by Friday.') }));
