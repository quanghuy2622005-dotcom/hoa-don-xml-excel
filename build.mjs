// Ghép src/ thành một file HTML duy nhất: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const src = (n) => readFileSync(new URL('src/' + n, import.meta.url), 'utf8');
const js = (n) => src(n).replace(/<\/script/gi, '<\\/script');
let html = src('index.html');
for (const [mark, text] of [['/*STYLE*/', src('style.css')], ['/*CORE*/', js('core.js')], ['/*APP*/', js('app.js')]]) {
  if (!html.includes(mark)) throw new Error('Thiếu dấu ' + mark);
  html = html.replace(mark, () => text);
}
mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/index.html', import.meta.url), html);
writeFileSync(new URL('docs/index.html', import.meta.url), html); // bản chạy trên GitHub Pages
console.log('dist/index.html', Buffer.byteLength(html), 'byte');
