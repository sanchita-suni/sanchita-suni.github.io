// The word vectors behind the semantic site search, as small files the browser can load.
//
//   npm run search:model                      (default: minishlab/potion-base-2M, what ships)
//   npm run search:model -- potion-base-4M    (bigger, a little more accurate)
//
// Downloads a Model2Vec static model (MIT licence) from Hugging Face and writes, in public/search/:
//   vocab.txt   the word pieces, one per line
//   vectors.bin one float32 scale per piece, then each piece's vector as int8 (8-bit, 4x smaller)
//   model.json  { model, dim, size } (read by vite.config.ts and src/sections/search.ts)
// Run it once; the files are committed. See src/data/embed.ts for how they're used.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const name = process.argv[2] ?? 'potion-base-2M';
const repo = `https://huggingface.co/minishlab/${name}/resolve/main`;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'search');

const get = async (file) => {
  const res = await fetch(`${repo}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res;
};

const vocab = await (await get('vocab.txt')).text();
const st = Buffer.from(await (await get('model.safetensors')).arrayBuffer());

// safetensors: an 8-byte header length, a JSON header, then the raw tensors.
const headerLen = Number(st.readBigUInt64LE(0));
const header = JSON.parse(st.toString('utf8', 8, 8 + headerLen));
const key = Object.keys(header).find((k) => k !== '__metadata__');
const { dtype, shape, data_offsets: [from, to] } = header[key];
if (dtype !== 'F32' || shape.length !== 2) throw new Error(`unexpected tensor ${key}: ${dtype} ${shape}`);
const [n, dim] = shape;
const words = vocab.split('\n').filter((w, i, a) => !(i === a.length - 1 && w === ''));
if (words.length !== n) throw new Error(`vocab has ${words.length} entries, vectors have ${n}`);

const data = st.subarray(8 + headerLen + from, 8 + headerLen + to);
const floats = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));

// Per-row symmetric 8-bit quantisation.
const packed = Buffer.alloc(n * 4 + n * dim);
for (let i = 0; i < n; i++) {
  let max = 0;
  for (let j = 0; j < dim; j++) max = Math.max(max, Math.abs(floats[i * dim + j]));
  const scale = max / 127 || 1;
  packed.writeFloatLE(scale, i * 4);
  for (let j = 0; j < dim; j++) packed.writeInt8(Math.round(floats[i * dim + j] / scale), n * 4 + i * dim + j);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'vocab.txt'), words.join('\n') + '\n');
writeFileSync(join(out, 'vectors.bin'), packed);
writeFileSync(join(out, 'model.json'), JSON.stringify({ model: `minishlab/${name}`, dim, size: n }) + '\n');
console.log(`Wrote ${name}: ${n} pieces x ${dim} dims, ${(packed.length / 1e6).toFixed(2)} MB, to ${out}`);
