// Mỗi công cụ là một file HTML độc lập: node build.mjs
// Bản tiếng Anh (docs/en/) sinh từ cùng mã nguồn, chỉ thay chuỗi theo src/en.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import * as EN from './src/en.mjs';
const src = (n) => readFileSync(new URL('src/' + n, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SITE = 'https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/';
const VIET = /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u1ef9]/; // chữ có dấu, trừ × và ÷

// ---------- Bản tiếng Anh ----------
const stop = (name, what, text) => { throw new Error('src/en.mjs, ' + name + ': ' + what + ': ' + text.trim().slice(0, 160)); };
function swap(text, pairs, name) {
  for (const [before, after] of pairs) {
    if (text.split(before).length !== 2) stop(name, 'đoạn này phải có đúng một lần', before);
    text = text.replace(before, () => after);
  }
  return text;
}
const quote = (s) => "'" + s.replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
function translate(name, code) {
  const { code: pairs = [], heads = {}, words = {}, keep = [] } = EN.js[name];
  code = swap(code, pairs, name);
  const used = new Set();
  code = code.replace(/\['([^'\n]*)', (\d+)\]/g, (all, key, width) => {
    if (!Object.hasOwn(heads, key)) return all;
    used.add(key);
    return '[' + quote(heads[key]) + ', ' + Math.max(+width, Math.min(26, Math.ceil(heads[key].length * 0.8))) + ']';
  });
  // Thay một lượt để bản dịch của chuỗi này không bị thay tiếp.
  const table = new Map(Object.keys(words).map((k) => [quote(k), k]));
  code = code.replace(/'(?:[^'\\\n]|\\.)*'/g, (text) => {
    if (!table.has(text)) return text;
    used.add(text);
    return quote(words[table.get(text)]);
  });
  for (const key of Object.keys(heads)) if (!used.has(key)) stop(name, 'tiêu đề thừa', key);
  for (const [text, key] of table) if (!used.has(text)) stop(name, 'chuỗi thừa', key);
  let rest = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/ .*$/gm, '');
  for (const k of [...keep, ...Object.values(heads)]) rest = rest.split(k).join('');
  for (const line of rest.split('\n')) if (VIET.test(line)) stop(name, 'chưa dịch', line);
  return code;
}

const js = (n, lang) => (lang === 'en' ? translate(n, src(n)) : src(n)).replace(/<\/script/gi, '<\\/script');
const cores = { vi: js('core.js', 'vi'), en: js('core.js', 'en') };

// Hai bản trỏ sang nhau: hreflang cho máy tìm kiếm, liên kết ở đầu trang cho người đọc.
const address = (output, lang) => (SITE + (lang === 'en' ? 'en/' + EN.pages[output] : output)).replace(/\/index\.html$/, '/');
function bilingual(html, output, lang) {
  if (lang === 'en') {
    html = swap(html, [['<html lang="vi">', '<html lang="en">']], output).replaceAll(SITE + '"', SITE + 'index.html"');
    for (const vi of Object.keys(EN.pages)) html = html.replaceAll(SITE + vi + '"', address(vi, 'en') + '"');
  }
  const other = lang === 'en' ? 'vi' : 'en';
  const alternates = [['vi', 'vi'], ['en', 'en'], ['x-default', 'en']].map(([code, l]) => '<link rel="alternate" hreflang="' + code + '" href="' + address(output, l) + '">\n').join('');
  return html.replace(/<link rel="canonical"[^>]*>\n/, (tag) => tag + alternates)
    .replace('</nav>', '<a href="' + address(output, other) + '" lang="' + other + '" hreflang="' + other + '">' + (other === 'en' ? 'English' : 'Tiếng Việt') + '</a></nav>');
}

// Chỉ trang đối chiếu cần đủ từng bản XML, bộ đọc ZIP và cách đóng gói các trang tùy chọn.
function compareCore(core) {
  let code = core;
  for (const [before, after] of [
    ['root.HoaDon = { ', 'root.HoaDon = { listZip, readEntry, col, S, '],
    ['return { invoices: kept,', 'return { originals: invoices, invoices: kept,'],
    ['const sheets = buildSheets(res)', 'const sheets = res.sheets || buildSheets(res)'],
  ]) {
    if (code.split(before).length !== 2) throw new Error('Kiểm tra lại điểm nối đối chiếu: ' + before);
    code = code.replace(before, () => after);
  }
  return code;
}
// Trang xem cần giữ thẻ DLHDon gốc để kiểm chữ ký số. Các trang khác không cần nên không giữ.
function viewCore(core) {
  const before = 'invoices.push(readInvoice(n, source))';
  if (core.split(before).length !== 2) throw new Error('Kiểm tra lại điểm nối chữ ký: ' + before);
  return core.replace(before, () => 'invoices.push(Object.assign(readInvoice(n, source), { dl: n }))');
}
function build(page, style, app, output, lang) {
  let html = src(page);
  const core = cores[lang], compare = page === 'doi-chieu.html';
  const link = '<a href="' + SITE + 'doi-chieu-so.html">Đối chiếu với sổ kế toán</a>';
  if (!compare && !html.includes('doi-chieu-so.html')) {
    if (page === 'xem.html') html = html.replace('</nav>', link + '</nav>');
    if (page === 'index.html') html = html.replace('</main>', '  <p>' + link + '</p>\n</main>');
  }
  if (lang === 'en') {
    html = swap(html, EN.html[page], page);
    const rest = html.replaceAll('hóa đơn điện tử', '').split('\n').find((l) => VIET.test(l));
    if (rest) stop(page, 'chưa dịch', rest);
  }
  html = bilingual(html, output, lang);
  const script = (compare ? js('doc-xlsx.js', lang) + '\n' : page === 'xem.html' ? js('ky.js', lang) + '\n' : '') + js(app, lang);
  for (const [mark, text] of [['/*STYLE*/', src(style)], ['/*OLD*/', js('cu.js', lang)], ['/*CORE*/', compare ? compareCore(core) : page === 'xem.html' ? viewCore(core) : core], ['/*APP*/', script]]) {
    if (!html.includes(mark)) throw new Error('Thiếu dấu ' + mark);
    html = html.replace(mark, () => text);
  }
  const file = lang === 'en' ? 'docs/en/' + EN.pages[output] : 'docs/' + output;
  writeFileSync(new URL(file, import.meta.url), html);
  if (page === 'index.html' && lang === 'vi') writeFileSync(new URL('dist/index.html', import.meta.url), html);
  console.log(file, Buffer.byteLength(html), 'byte');
}
mkdirSync(new URL('docs/en/', import.meta.url), { recursive: true });
for (const lang of ['vi', 'en']) {
  if (!process.argv.includes('--doi-chieu')) {
    mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
    build('index.html', 'style.css', 'app.js', 'index.html', lang);
    build('xem.html', 'xem.css', 'xem.js', 'xem-hoa-don.html', lang);
  }
  build('doi-chieu.html', 'doi-chieu.css', 'doi-chieu.js', 'doi-chieu-so.html', lang);
}
