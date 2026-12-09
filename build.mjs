import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const result = await build({
  entryPoints: ['scene.js'], bundle: true, minify: true, format: 'iife', write: false,
  legalComments: 'inline',
});
const template = await readFile('template.html', 'utf8');
const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', template.replace('/* SCENE_BUNDLE */', () => script));
