import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
const mp = JSON.parse(readFileSync('node_modules/@mediapipe/tasks-vision/package.json', 'utf8')).version;
export default defineConfig({ base: './', define: { __MP__: JSON.stringify(mp) }, build: { outDir: 'dist' } });
