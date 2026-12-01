// Person segmentation, run as its own process by make-about.mjs:
//   node scripts/lib/segment.mjs <in.png> <out-cutout.png>
// It's separate because @imgly/background-removal-node bundles its own (older) sharp, and two
// sharp/libvips builds in one Node process crash on Windows.
import { readFileSync, writeFileSync } from 'node:fs';
import { removeBackground } from '@imgly/background-removal-node';

const [, , input, output] = process.argv;
const blob = await removeBackground(new Blob([readFileSync(input)], { type: 'image/png' }), {
  model: 'medium',
  output: { format: 'image/png' },
});
writeFileSync(output, Buffer.from(await blob.arrayBuffer()));
