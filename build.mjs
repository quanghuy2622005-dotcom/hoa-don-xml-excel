// Mỗi công cụ là một file HTML độc lập: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const src = (n) => readFileSync(new URL('src/' + n, import.meta.url), 'utf8');
const js = (n) => src(n).replace(/<\/script/gi, '<\\/script');
const core = js('core.js');
function build(page, style, app, output) {
  let html = src(page);
  for (const [mark, text] of [['/*STYLE*/', src(style)], ['/*CORE*/', core], ['/*APP*/', js(app)]]) {
    if (!html.includes(mark)) throw new Error('Thiếu dấu ' + mark);
    html = html.replace(mark, () => text);
  }
  writeFileSync(new URL('docs/' + output, import.meta.url), html);
  if (page === 'index.html') writeFileSync(new URL('dist/index.html', import.meta.url), html);
  console.log('docs/' + output, Buffer.byteLength(html), 'byte');
}
mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
build('index.html', 'style.css', 'app.js', 'index.html');
build('xem.html', 'xem.css', 'xem.js', 'xem-hoa-don.html');
