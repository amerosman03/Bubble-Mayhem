// Produce one self-contained document. The source site also works as-is over HTTP.
import { build, transform } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = (file) => readFile(file, 'utf8');
const target = ['safari16', 'chrome105', 'firefox110'];
const js = await build({
  entryPoints: ['main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  minify: true,
  write: false,
  target,
});
const css = await transform(await read('style.css'), { loader: 'css', minify: true, target });
let html = (await read('index.html'))
  .replace(/<link rel="preload"[^>]*>/g, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css.code}</style>`)
  .replace('<script type="module" src="main.js"></script>', '<script></script>');

for (const file of new Set(html.match(/assets\/[\w-]+\.(?:woff2|svg)/g))) {
  const mime = file.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2';
  html = html.replaceAll(file, 'data:' + mime + ';base64,' + (await readFile(file)).toString('base64'));
}
// A missed inline replacement would break a project site served under a subpath.
if (
  !html.includes('<script></script>') ||
  /<(?:script|img|link)\b[^>]*\b(?:src|href)=["'](?!data:)/i.test(html) ||
  /url\((?!["']?(?:data:|#))/i.test(html)
) {
  throw new Error('Release contains an external or unbundled asset');
}
html = html.replace('<script></script>', () => `<script>${js.outputFiles[0].text}</script>`);
// Include OFL notices alongside the embedded typefaces.
const licenses = await Promise.all(
  ['nunito', 'lilita-one', 'titan-one'].map((n) => read('assets/' + n + '-LICENSE.txt')),
);
html += '\n<!--\n' + licenses.join('\n') + '\n-->\n';
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
console.log('Built dist/index.html (' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB)');
