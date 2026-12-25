// Kiểm bản tiếng Anh trên Edge thật, dữ liệu giả: số liệu bằng bản tiếng Việt, không lọt chữ tiếng Việt, đọc được sổ tiếng Anh.
// Chạy: PLAYWRIGHT=<thư mục chứa node_modules/playwright-core> node tests/en.mjs [thư mục có bộ lớn do tests/doi_chieu.py tạo]
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import * as EN from '../src/en.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), docs = (p) => join(root, 'docs', p);
const out = join(root, 'tests', 'out'); mkdirSync(out, { recursive: true });
const big = process.argv[2] && resolve(process.argv[2]);
const { chromium } = createRequire(join(resolve(process.env.PLAYWRIGHT || root), 'x.js'))('playwright-core');
const SITE = 'https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/';
const VIET = /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u1ef9]/;
// Chữ tiếng Việt không dấu, để bắt chỗ mà VIET bỏ sót.
const PLAIN = /\b(trang|trong|theo|khong|cho|hay|dong|ghi|xem|tien|thue|ngay|chua|MST|STT)\b/;
const strip = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const F = (name, body) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
ctx.setDefaultTimeout(15000);
const problems = [], requests = [];
async function open(path, context = ctx) {
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(path + ': ' + e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(path + ': ' + m.text()));
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
  await page.goto(pathToFileURL(docs(path)).href);
  return page;
}
let pass = 0, fail = 0;
const lanes = {};
// Các bài cùng nhánh dùng chung trang nên chạy lần lượt; các nhánh chạy song song.
function test(lane, name, fn) { lanes[lane] = (lanes[lane] || Promise.resolve()).then(() => run(name, fn)); }
async function run(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('TRƯỢT ' + name + '\n  ' + String(e.message).split('\n').slice(0, 14).join('\n  ')); } }
// Mọi chữ người dùng đọc được hoặc nghe được trên trang, kể cả phần đang ẩn. Bỏ liên kết sang bản tiếng Việt.
const words = (page) => page.evaluate(() => {
  const list = [document.title, document.querySelector('meta[name=description]')?.content || ''];
  for (const el of document.querySelectorAll('*')) {
    if (el.closest('script,style,code,[lang=vi]')) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'data-label']) if (el.hasAttribute(a)) list.push(el.getAttribute(a));
    for (const c of el.childNodes) if (c.nodeType === 3 && c.data.trim()) list.push(c.data.trim());
  }
  return list;
});
const leaks = (list, allow = []) => [...new Set(list)].filter((t) => !/^[A-Z]+ · /.test(t)).filter((t) => { // "A · Tên cột" là tên cột trong sổ của người dùng
  const s = ['(MST)', ...allow].reduce((a, k) => a.split(k).join(''), t); return VIET.test(s) || PLAIN.test(s); });

// Hóa đơn giả không có chữ nào có dấu: chữ có dấu nào hiện ra đều là của công cụ.
const folder = (p) => readdirSync(join(root, p)).filter((n) => n.endsWith('.xml')).map((n) => F(n.slice(0, 2) + '.xml', strip(readFileSync(join(root, p, n), 'utf8')).replace('Giao trong ngay', 'Same day')));
const samples = [...folder('mau-thu'), ...folder('tests/fixtures')];
const edit = (n, ...pairs) => pairs.reduce((s, [a, b]) => { assert.ok(s.includes(a), a); return s.replace(a, b); }, samples.find((f) => f.name.startsWith(n)).buffer.toString());
const broken = [
  F('dup.xml', edit('01')), F('clash.xml', edit('01', ['<THHDVu>', '<THHDVu>Other '])), F('no-tax.xml', edit('03', [/<MST>\d+<\/MST>/.exec(edit('03'))[0], ''], [/<SHDon>\d+/.exec(edit('03'))[0], '<SHDon>900'])),
  F('bad-number.xml', edit('01', [/<SHDon>\d+/.exec(edit('01'))[0], '<SHDon>901'], [/<TgTTTBSo>[^<]*/.exec(edit('01'))[0], '<TgTTTBSo>12,5'])),
  F('no-currency.xml', edit('01', [/<SHDon>\d+/.exec(edit('01'))[0], '<SHDon>902'], ['<DVTTe>VND</DVTTe>', ''])),
  F('malformed.xml', '<HDon><'), F('other.xml', '<a/>'), F('old.xml', '<Invoice><Content/></Invoice>'), F('doctype.xml', '<!DOCTYPE a><a/>'), F('not-a-zip.zip', 'x'), F('note.txt', 'x'),
];
const HEADS = { ...EN.js['core.js'].heads, ...EN.js['doi-chieu.js'].heads };
const sameCells = (vi, en, at) => {
  assert.equal(en.length, vi.length, at + ' số trang');
  vi.forEach((v, s) => {
    const e = en[s], spot = at + ', trang ' + v.name;
    assert.equal(e.filterRows, v.filterRows, spot); assert.equal(e.rows.length, v.rows.length, spot); assert.equal(e.cols.length, v.cols.length, spot);
    v.rows.forEach((row, r) => { assert.equal(e.rows[r].length, row.length, spot); row.forEach((c, k) => {
      const d = e.rows[r][k], where = spot + ', dòng ' + (r + 2) + ', cột ' + v.cols[k][0];
      assert.equal(!d, !c, where); if (!c) return;
      assert.equal(d.s, c.s, where); assert.equal(typeof d.v, typeof c.v, where);
      if (typeof c.v === 'number') assert.equal(d.v, c.v, where);
      if (/^(Mẫu số|Ký hiệu|Số HĐ|MST|Người|Tiền tệ|Mã|Tên hàng|ĐVT|File gốc$|Dòng trong sổ)/.test(v.cols[k][0]) && !/^(Thiếu MST|CỘNG MỌI)/.test(c.v) && c.v !== 'Chưa rõ') assert.equal(d.v, c.v, where);
    }); });
  });
};
const textOf = (sheets) => sheets.flatMap((s) => [s.name, ...s.cols.map((c) => c[0].replace(/ \([^)]*\)$/, '')), ...s.rows.flatMap((r) => r.filter((c) => typeof c?.v === 'string').map((c) => c.v))]);

const merge = [await open('index.html'), await open('en/index.html')];
test('gop', 'EN01 bảng Excel: cùng số, cùng dạng ô, không lọt tiếng Việt', async () => {
  const get = (page) => page.evaluate(async (fs) => {
    const r = await HoaDon.readFiles(fs.map((f) => new File([Uint8Array.from(atob(f.b), (c) => c.charCodeAt(0))], f.n)));
    return { sheets: HoaDon.buildSheets(r), n: [r.invoices.length, r.errors.length, r.duplicates.length, r.ignored], levels: r.invoices.map((i) => i.issues.length) };
  }, [...samples, ...broken].map((f) => ({ n: f.name, b: f.buffer.toString('base64') })));
  const [vi, en] = await Promise.all(merge.map(get));
  assert.ok(vi.n[0] > 12 && vi.n[1] >= 5 && vi.n[2] === 1, JSON.stringify(vi.n));
  assert.deepEqual(en.n, vi.n); assert.deepEqual(en.levels, vi.levels);
  sameCells(vi.sheets, en.sheets, 'gộp');
  assert.deepEqual(leaks(textOf(en.sheets)), []);
  assert.deepEqual(en.sheets.map((s) => s.name), ['Invoices', 'Line items', 'By tax rate', 'To review', 'By seller']);
  for (const s of en.sheets) assert.equal(new Set(s.cols.map((c) => c[0])).size, s.cols.length, 'trùng tên cột ở ' + s.name);
});
test('gop', 'EN02 trang gộp: thao tác thật, tải Excel, chữ trên trang', async () => {
  const page = merge[1];
  assert.deepEqual(leaks(await words(page), ['hóa đơn điện tử']), []);
  await page.setInputFiles('#pick', [...samples, ...broken]);
  await page.waitForFunction(() => !document.querySelector('#result').hidden);
  assert.deepEqual(leaks(await words(page), ['hóa đơn điện tử']), []);
  await page.click('#btnDemo'); await page.waitForFunction(() => !document.querySelector('#demoNote').hidden && !document.querySelector('#result').hidden);
  assert.deepEqual(await page.locator('#facts dd').allInnerTexts(), ['11', '3', '0', '1', '2,517,270', '36,024,270']);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  assert.match(d.suggestedFilename(), /^sample-invoice-list-\d{8}-\d{4}\.xlsx$/); await d.saveAs(join(out, 'en-sample.xlsx'));
});
test('xem', 'EN03 trang xem: chữ, số tiền, ngày, chữ ký', async () => {
  const signed = readdirSync(join(root, 'tests/fixtures/chu-ky')).map((n) => F(n, readFileSync(join(root, 'tests/fixtures/chu-ky', n), 'utf8').replace(/\r\n/g, '\n')));
  const seen = [];
  for (const p of ['xem-hoa-don.html', 'en/view-invoice.html']) {
    const page = await open(p), shown = [];
    if (p.startsWith('en')) assert.deepEqual(leaks(await words(page), ['hóa đơn điện tử']), []);
    await page.setInputFiles('#pick', [...samples, ...broken, ...signed]);
    await page.waitForFunction(() => !document.querySelector('#proof').hidden);
    const n = await page.locator('#list option').count(); let bad = [];
    for (let i = 0; i < n; i++) {
      await page.selectOption('#list', { index: i }); await page.waitForFunction(() => !/Đang|Checking/.test(document.querySelector('.signs').innerText));
      if (p.startsWith('en')) bad.push(...leaks(await page.evaluate(() => {
        const a = document.querySelector('#current').cloneNode(true); // dữ liệu của file chữ ký có dấu, chỉ xét nhãn của công cụ
        return [...a.querySelectorAll('h3,caption,th,dt,.label,.identity,.advice,.limit,.warnings,.signs strong,footer p')].map((e) => e.textContent).filter((t) => !t.startsWith('Source file'));
      })));
      shown.push(await page.evaluate(() => [...document.querySelectorAll('#current td,#current dd,#current .sign')].map((e) => e.classList.contains('sign') ? e.className : e.textContent.replace(/\D/g, ''))));
    }
    assert.deepEqual([...new Set(bad)], []);
    seen.push({ n, shown, proof: (await page.locator('#proof').innerText()).match(/\d+/g) });
    await page.close();
  }
  assert.ok(seen[0].n > 15, 'chỉ có ' + seen[0].n + ' hóa đơn'); assert.deepEqual(seen[1], seen[0]);
});

// ---------- Đối chiếu ----------
const S = '0199999991', T = '0198888872';
const xml = (no, mst, net, tax, date = '2026-12-01') => F('hd' + no + '.xml', `<HDon><DLHDon><TTChung><KHMSHDon>1</KHMSHDon><KHHDon>C26TAA</KHHDon><SHDon>${no}</SHDon><NLap>${date}</NLap><DVTTe>VND</DVTTe></TTChung><NDHDon><NBan><Ten>A</Ten><MST>${mst}</MST></NBan><NMua><MST>0399999999</MST></NMua><TToan><TgTCThue>${net}</TgTCThue><TgTThue>${tax}</TgTThue><TgTTTBSo>${net + tax}</TgTTTBSo></TToan></NDHDon></DLHDon></HDon>`);
async function compare(page, left, right, { mode = 'seller', set = {} } = {}) {
  await page.reload();
  await page.evaluate(() => { const real = HoaDon.toXlsx; HoaDon.toXlsx = (r) => { window.sheets = r.sheets; return real(r); }; });
  await page.selectOption('#mode', mode);
  for (const [id, files] of [['left', left], ['right', right]]) {
    await page.setInputFiles('#' + id, files);
    await page.waitForFunction((k) => { const t = document.querySelector(k + ' .info').textContent; return t && !/^(Đang|Reading)/.test(t); }, id === 'left' ? '#a' : '#b', { timeout: 60000 });
  }
  for (const [k, v] of Object.entries(set)) await page.selectOption(`#b [data-key=${k}]`, v);
  const columns = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#b .fields select')].map((e) => [e.dataset.key, e.selectedOptions[0].textContent.replace(/^[A-Z]+ · /, '')])));
  await page.click('#compare');
  const groups = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#groups button')].map((b) => [b.dataset.group, +b.textContent.replace(/\D/g, '')]).filter((x) => x[1])));
  let sheets = null;
  if (await page.locator('#save').isVisible()) { await Promise.all([page.waitForEvent('download'), page.click('#save')]); sheets = await page.evaluate(() => window.sheets); }
  return { columns, groups, sheets, status: await page.locator('#status').innerText(), caution: await page.locator('#caution').innerText() };
}
const rec = [await open('doi-chieu-so.html'), await open('en/reconcile.html')], en = await open('en/reconcile.html');
const left = [xml(1, S, 1000000, 100000), xml(2, S, 2000000, 200000), xml(3, T, 300000, 24000), xml(4, T, 500000, 40000)];
const viLedger = F('so.csv', '\uFEFF' + ['So hoa don;MST nguoi ban;Ky hieu;Ngay hoa don;Tien chua thue;Tien thue;Tong tien', `1;${S};C26TAA;01/12/2026;1.000.000;100.000;1.100.000`, `2;${S};C26TAA;01/12/2026;2.000.000;150.000;2.150.000`, `3;${T};C26TAA;03/12/2026;300.000;24.000;324.000`, `9;${T};C26TAA;03/12/2026;700.000;56.000;756.000`, ';;;;4.000.000;330.000;4.330.000'].join('\r\n'));
test('so', 'EN04 cùng một sổ: hai bản ra cùng nhóm, cùng số, không lọt tiếng Việt', async () => {
  const [a, b] = await Promise.all(rec.map((p) => compare(p, [...left, ...samples, ...broken.filter((f) => !f.name.endsWith('.txt'))], viLedger)));
  assert.deepEqual(b.groups, a.groups); assert.ok(a.groups.ok && a.groups.diff && a.groups.left && a.groups.right && a.groups.none && a.groups.skip, JSON.stringify(a.groups));
  sameCells(a.sheets, b.sheets, 'đối chiếu');
  assert.deepEqual(leaks(textOf(b.sheets)), []);
  for (const g of Object.keys(b.groups)) { await rec[1].click(`#groups [data-group=${g}]`); assert.deepEqual(leaks(await words(rec[1]), ['hóa đơn điện tử']), []); }
});
const heads = [
  ['Invoice No.', 'Supplier Tax ID', 'Series', 'Invoice Date', 'Net Amount', 'VAT Amount', 'Total Amount'],
  ['Invoice Number', 'Vendor Tax Code', 'Invoice Series', 'Issue Date', 'Amount before tax (VND)', 'Input VAT', 'Gross Amount'],
  ['Inv. No', 'Seller VAT No.', 'Symbol', 'Date of invoice', 'Pre-tax amount', 'Tax', 'Amount incl. VAT'],
  ['VAT invoice number', 'Tax ID', 'Invoice serial', 'Date', 'Subtotal', 'VAT', 'Grand Total'],
  Object.values({ a: HEADS['Số HĐ'] + ' (Số HĐ)', b: 'Tax ID of seller (MST người bán)', c: 'Series (Ký hiệu)', d: 'Invoice date (Ngày lập)', e: 'Pre-tax amount (Tiền chưa thuế)', f: 'Tax amount (Tiền thuế)', g: 'Total payable (Tổng thanh toán)' }),
];
const day = ['2026-12-01', '01-Dec-2026', '1 December 2026', 'Dec 1, 2026', '01/12/2026'];
const enLedger = (h, d, extra = []) => F('ledger.csv', [h.map((x) => '"' + x + '"').join(','), `1,${S},C26TAA,"${d}","1,000,000","100,000","1,100,000"`, `2,${S},C26TAA,"${d}","2,000,000","150,000","2,150,000"`, `3,${T},C26TAA,"${d}","300,000.00","24,000.00","324,000.00"`, `9,${T},C26TAA,"${d}","700,000","56,000","756,000"`, 'Total for December 2026,,,,"4,000,000","330,000","4,330,000"', ...extra].join('\r\n'));
test('soAnh', 'EN05 sổ tiếng Anh: tự chọn đủ cột, đọc số, ngày có tên tháng, dòng tổng', async () => {
  for (const [i, h] of heads.entries()) {
    const r = await compare(en, left, enLedger(h, day[i]));
    const c = r.columns;
    assert.deepEqual([c.no, c.mst, c.serial, c.date, c.net, c.tax, c.total], h, 'bộ tên cột ' + (i + 1));
    assert.equal(c.decimal, '1,234.56');
    assert.deepEqual(r.groups, { diff: 1, left: 1, right: 1, none: 1, ok: 2 }, h[0] + ': ' + JSON.stringify(r.groups));
    assert.ok(!JSON.stringify(r.sheets).includes('Could not read the date') && !JSON.stringify(r.sheets).includes('ledger date differs'), day[i]);
    assert.ok(JSON.stringify(r.sheets).includes('Total row'));
  }
});
test('soAnh', 'EN06 tên cột dễ nhầm không bị chọn, cột số chứng từ có nhắc', async () => {
  const r = await compare(en, left, F('a.csv', ['No.,Voucher No.,Tax ID,Due date,Net payable to staff,VAT %,VAT rate,Tax authority code,Amount paid,Total paid', `1,1,${S},x,5,10%,10%,z,1,1`].join('\n')));
  assert.deepEqual([r.columns.no, r.columns.mst, r.columns.date, r.columns.net, r.columns.tax, r.columns.total], ['Voucher No.', 'Tax ID', 'Not selected', 'Not selected', 'Not selected', 'Not selected']);
  assert.match(r.status, /On the ledger side, no amount column is selected/);
  const v = await compare(en, left, F('a.csv', ['Voucher No.,Tax ID,Total', `1,${S},1100000`].join('\n')));
  assert.match(v.caution, /internal voucher numbers/);
  const buyer = await compare(en, left, F('a.csv', ['Invoice no,Supplier tax ID,Customer tax ID,Total', '1,0199999991,0399999999,1100000'].join('\n')), { mode: 'buyer' });
  assert.equal(buyer.columns.mst, 'Customer tax ID'); assert.equal(buyer.groups.ok, 1);
});
test('soAnh', 'EN07 trạng thái và dòng tổng tiếng Anh', async () => {
  const row = (n, st) => `${n},${S},"1,100,000",${st}`;
  const invoices = [1, 2, 3, 4, 5, 6].map((n) => xml(n, S, 1000000, 100000));
  const r = await compare(en, invoices, F('a.csv', ['Invoice no,Tax ID,Total amount,Status', row(1, 'Cancelled'), row(2, 'Replaced by 1C26TAA-9'), row(3, 'Not cancelled'), row(4, 'Replacement invoice'), row(5, 'Voided'), row(6, 'Active'), ',Grand total,"6,600,000",'].join('\n')));
  assert.deepEqual(r.groups, { unsure: 3, none: 1, skip: 3, ok: 3 });
});
test('soAnh', 'EN08 sổ 1331 tiếng Anh: tự lấy cột Debit làm tiền thuế', async () => {
  const r = await compare(en, left, F('a.csv', ['Account 1331 ledger,,,', 'Invoice no,Tax ID,Debit,Credit', `1,${S},"100,000",`, `2,${S},"150,000",`].join('\n')));
  assert.equal(r.columns.tax, 'Debit'); assert.deepEqual([r.groups.ok, r.groups.diff, r.groups.left], [1, 1, 2]);
});
test('so', 'EN09 file Excel của bản tiếng Anh đọc lại được ở trang đối chiếu của cả hai bản', async () => {
  const b64 = await merge[1].evaluate(async (fs) => {
    const r = await HoaDon.readFiles(fs.map((f) => new File([f.t], f.n)));
    const b = new Uint8Array(await HoaDon.toXlsx(r).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s);
  }, left.map((f) => ({ n: f.name, t: f.buffer.toString() })));
  const list = { name: 'invoice-list.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(b64, 'base64') };
  for (const page of rec) assert.deepEqual((await compare(page, left, list)).groups, { none: 1, ok: 4 });
});
test('soAnh', 'EN10 dữ liệu giả và các thông báo lỗi khi chọn sai', async () => {
  await en.reload(); assert.deepEqual(leaks(await words(en), ['hóa đơn điện tử']), []);
  await en.click('#demo'); await en.waitForFunction(() => !document.querySelector('#results').hidden);
  assert.deepEqual(await en.locator('#groups button:not([disabled])').allInnerTexts(), ['Amounts differ 1', 'Only in invoices 2', 'Only in ledger 1', 'Uncertain 1', 'No invoice number 1', 'Matched 1']);
  const [d] = await Promise.all([en.waitForEvent('download'), en.click('#save')]);
  assert.match(d.suggestedFilename(), /^reconciliation-\d{8}-\d{4}\.xlsx$/); await d.saveAs(join(out, 'en-reconcile.xlsx'));
  assert.deepEqual(leaks(await words(en), ['hóa đơn điện tử']), []);
  for (const f of [F('a.xls', 'x'), F('a.xlsx', 'x'), F('a.pdf', 'x'), F('a.csv', ''), F('a.csv', '"x'), F('a.csv', Buffer.from([0xc3, 0x28]))]) {
    await en.setInputFiles('#right', f); await en.waitForFunction(() => document.querySelector('#b .info.error'));
    assert.deepEqual(leaks(await words(en), ['hóa đơn điện tử']), []);
  }
});
if (big) test('so', 'EN11 bộ lớn: sổ gốc và sổ đổi sang tên cột tiếng Anh cho cùng kết quả', async () => {
  const csv = readFileSync(join(big, 'so.csv'), 'utf16le'), zip = join(big, 'hoa-don.zip');
  const [a, b] = await Promise.all(rec.map((p) => compare(p, zip, join(big, 'so.csv'))));
  assert.deepEqual(b.groups, a.groups); sameCells(a.sheets, b.sheets, 'bộ lớn'); console.log('  Bộ lớn: ' + JSON.stringify(b.groups));
  const picked = Object.fromEntries(Object.entries(b.columns).filter(([k, v]) => v !== 'Not selected' && !['sheet', 'delim', 'decimal'].includes(k)));
  const name = { no: 'Invoice number', mst: 'Supplier tax code', serial: 'Series', date: 'Invoice date', net: 'Net amount', tax: 'VAT amount', total: 'Total amount', currency: 'Currency', status: 'Status', kind: 'Invoice type', form: 'Form no.' };
  let text = csv; for (const [k, v] of Object.entries(picked)) { assert.ok(text.includes(v), v); text = text.replace(v, name[k]); }
  assert.deepEqual((await compare(rec[1], zip, F('ledger.csv', Buffer.from(text, 'utf16le')))).groups, a.groups);
});

// ---------- Hai ngôn ngữ trỏ sang nhau ----------
test('tinh', 'EN12 hreflang hai chiều, canonical, sitemap, nút đổi ngôn ngữ', async () => {
  const map = readFileSync(docs('sitemap.xml'), 'utf8'), url = (p) => SITE + p.replace(/(^|\/)index\.html$/, '$1');
  for (const p of ['index.html', 'xem-hoa-don.html', 'doi-chieu-so.html', 'huong-dan.html']) {
    const pair = { vi: p, en: 'en/' + EN.pages[p] };
    for (const [lang, file] of Object.entries(pair)) {
      const html = readFileSync(docs(file), 'utf8'), other = lang === 'vi' ? 'en' : 'vi';
      assert.ok(html.includes(`<html lang="${lang}">`), file);
      assert.equal(/<link rel="canonical" href="([^"]+)"/.exec(html)[1], url(file));
      assert.deepEqual([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]), [['vi', url(pair.vi)], ['en', url(pair.en)], ['x-default', url(pair.en)]], file);
      assert.ok(html.includes(`<a href="${url(pair[other])}" lang="${other}" hreflang="${other}">`), file + ' thiếu nút đổi ngôn ngữ');
      assert.ok(map.includes('<loc>' + url(file) + '</loc>'), file + ' thiếu trong sitemap');
      if (lang === 'en') for (const [, href] of html.matchAll(/<a [^>]*href="([^"#]+)/g)) {
        if (href.startsWith(SITE) && href !== url(pair.vi)) assert.ok(href.startsWith(SITE + 'en/'), file + ' trỏ sang bản tiếng Việt: ' + href);
        if (href.startsWith(SITE)) readFileSync(docs(href.slice(SITE.length).replace(/(^|\/)$/, '$1index.html')));
      }
    }
  }
});
test('tinh', 'EN13 trang hướng dẫn: không lọt tiếng Việt ngoài bảng thuật ngữ, vừa màn hình điện thoại', async () => {
  const phone = await browser.newContext({ viewport: { width: 360, height: 740 } });
  for (const p of Object.values(EN.pages).filter((x) => !x.includes('#'))) {
    const page = await open('en/' + p, phone);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p + ' tràn ngang');
    assert.deepEqual(leaks(await words(page), ['hóa đơn điện tử']), [], p);
    assert.match(await page.locator('body').innerText(), /not (been )?tested on real invoices|not on real ones/i, p);
  }
  await phone.close();
});
await Promise.all(Object.values(lanes));
await run('EN14 không lỗi trang, không gọi mạng', async () => { assert.deepEqual(problems, []); assert.deepEqual(requests, []); });
await browser.close();
console.log(pass + ' đạt, ' + fail + ' trượt');
process.exit(fail ? 1 : 0);
