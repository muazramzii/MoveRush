// Collects a built game with its server in release/, and the notes of its version. Usage: node scripts/release.mjs [tag]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path => fileURLToPath(new URL(`../${path}`, import.meta.url));
const { version } = JSON.parse(readFileSync(here('package.json'), 'utf8'));
const tag = process.argv[2];
if (tag && tag !== `v${version}`) throw new Error(`The tag ${tag} does not belong to version ${version} in package.json`);

const changelog = readFileSync(here('../CHANGELOG.md'), 'utf8').replaceAll('\r\n', '\n');
const [, notes] = changelog.split(new RegExp(`^## ${version.replaceAll('.', '\\.')}\\b.*$`, 'm'));
if (tag && !notes) throw new Error(`CHANGELOG.md has no entry for ${version}`);

const name = `moverush-${version}`;
const folder = here(`release/${name}`);
rmSync(here('release'), { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
for (const file of ['dist', 'server.mjs', 'headers.mjs', 'proxy.mjs', 'package.json']) cpSync(here(file), `${folder}/${file}`, { recursive: true });
cpSync(here('../THIRD_PARTY_NOTICES.md'), `${folder}/THIRD_PARTY_NOTICES.md`);
writeFileSync(
  `${folder}/START.txt`,
  `MoveRush ${version}

1. Install Node.js 22.12 or later from https://nodejs.org
2. Open a terminal in this folder and run: node server.mjs
3. Open http://localhost:8080 in Chrome or Edge

The camera pictures stay in the browser. Nothing is recorded or sent.
The weekly challenge needs the game server: https://github.com/muazramzii/MoveRush/blob/v${version}/Documentation/DOCKER_DEPLOYMENT.md
`
);
writeFileSync(here('release/notes.md'), (notes ?? 'Not a release.').split(/^## /m)[0].trim() + '\n');
console.log(name);
