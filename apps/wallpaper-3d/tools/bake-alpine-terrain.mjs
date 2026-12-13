import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeAlpineAtlas} from '../web/src/planet/alpine-atlas.js';
import {bakeAlpineTerrain} from '../web/src/planet/alpine-terrain-render.js';

const dest=process.argv[2]??fileURLToPath(new URL('../public/alpine/terrain-v1.bin',import.meta.url));
const bytes=bakeAlpineTerrain(makeAlpineAtlas());
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,bytes);
console.log(dest,bytes.length,'bytes');
