// Fetches the pose model and copies its runtime next to the page, so that the game loads nothing from
// other servers while somebody plays. Both files are published by Google under the Apache License 2.0.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const MODEL = {
  url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'
};
const root = new URL('../', import.meta.url);
const target = new URL('public/pose/', root);
const runtime = new URL('node_modules/@mediapipe/tasks-vision/', root);

const isRight = bytes => createHash('sha256').update(bytes).digest('hex') === MODEL.sha256;

await mkdir(target, { recursive: true });
const modelFile = new URL('pose_landmarker_lite.task', target);
const present = await readFile(modelFile).catch(() => null);
if (!present || !isRight(present)) {
  const answer = await fetch(MODEL.url);
  if (!answer.ok) throw new Error(`The pose model could not be fetched: ${answer.status}`);
  const bytes = Buffer.from(await answer.arrayBuffer());
  if (!isRight(bytes)) throw new Error('The pose model is not the file that was tested.');
  await writeFile(modelFile, bytes);
  console.log(`Fetched the pose model (${(bytes.length / 1e6).toFixed(1)} MB).`);
}
for (const file of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  await copyFile(new URL(`wasm/${file}`, runtime), new URL(file, target));
}

// Everybody who gets the game gets these texts too.
const PACKAGES = ['three', '@mediapipe/tasks-vision', '@fontsource-variable/bricolage-grotesque', '@fontsource-variable/inter'];
const texts = await Promise.all(
  PACKAGES.map(async name => {
    const folder = new URL(`node_modules/${name}/`, root);
    const { version } = JSON.parse(await readFile(new URL('package.json', folder), 'utf8'));
    return `${name} ${version}\n\n${await readFile(new URL('LICENSE', folder), 'utf8')}`;
  })
);
const model = 'Pose Landmarker Lite by Google, Apache License 2.0, the same text as for @mediapipe/tasks-vision';
await writeFile(new URL('licences.txt', target), [...texts, model].join(`\n${'-'.repeat(80)}\n\n`));
