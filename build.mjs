// Mỗi công cụ là một file HTML độc lập: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const src = (n) => readFileSync(new URL('src/' + n, import.meta.url), 'utf8');
const js = (n) => src(n).replace(/<\/script/gi, '<\\/script');
const core = js('core.js');
// Chỉ trang đối chiếu cần đủ từng bản XML, bộ đọc ZIP và cách đóng gói các trang tùy chọn.
function compareCore() {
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
function viewCore() {
  const before = 'invoices.push(readInvoice(n, source))';
  if (core.split(before).length !== 2) throw new Error('Kiểm tra lại điểm nối chữ ký: ' + before);
  return core.replace(before, () => 'invoices.push(Object.assign(readInvoice(n, source), { dl: n }))');
}
function build(page, style, app, output) {
  let html = src(page);
  const compare = page === 'doi-chieu.html';
  const link = '<a href="https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/doi-chieu-so.html">Đối chiếu với sổ kế toán</a>';
  if (!compare && !html.includes('doi-chieu-so.html')) {
    if (page === 'xem.html') html = html.replace('</nav>', link + '</nav>');
    if (page === 'index.html') html = html.replace('</main>', '  <p>' + link + '</p>\n</main>');
  }
  const script = (compare ? js('doc-xlsx.js') + '\n' : page === 'xem.html' ? js('ky.js') + '\n' : '') + js(app);
  for (const [mark, text] of [['/*STYLE*/', src(style)], ['/*OLD*/', js('cu.js')], ['/*CORE*/', compare ? compareCore() : page === 'xem.html' ? viewCore() : core], ['/*APP*/', script]]) {
    if (!html.includes(mark)) throw new Error('Thiếu dấu ' + mark);
    html = html.replace(mark, () => text);
  }
  writeFileSync(new URL('docs/' + output, import.meta.url), html);
  if (page === 'index.html') writeFileSync(new URL('dist/index.html', import.meta.url), html);
  console.log('docs/' + output, Buffer.byteLength(html), 'byte');
}
if (!process.argv.includes('--doi-chieu')) {
  mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
  build('index.html', 'style.css', 'app.js', 'index.html');
  build('xem.html', 'xem.css', 'xem.js', 'xem-hoa-don.html');
}
build('doi-chieu.html', 'doi-chieu.css', 'doi-chieu.js', 'doi-chieu-so.html');
