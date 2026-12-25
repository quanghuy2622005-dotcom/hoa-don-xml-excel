// Kiểm thử trên Edge thật, dùng dữ liệu giả.
// Chạy: PLAYWRIGHT=<thư mục chứa node_modules/playwright-core> node tests/run.mjs [thư mục xuất]
import { createRequire } from 'node:module';
import { deflateRawSync } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = resolve(process.argv[2] || join(root, 'tests', 'out'));
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(join(resolve(process.env.PLAYWRIGHT || root), 'x.js'))('playwright-core');

// ---- Dữ liệu giả ----
const MST = (nine) => { const s = [31, 29, 23, 19, 17, 13, 7, 5, 3].reduce((a, k, i) => a + k * +nine[i], 0), c = 10 - (s % 11); return c === 10 ? null : nine + c; };
const SELL = MST('019999999'), BUY = MST('039999999') || MST('030123457');
assert.equal(MST('010010910'), '0100109106'); // đối chiếu cách tính số kiểm tra với một MST công khai; hóa đơn thử chỉ dùng số giả SELL, BUY
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function invoice(o = {}) {
  const c = { no: 1, date: '2026-12-01', serial: 'C26TAA', form: '1', cur: 'VND', sell: SELL, buy: BUY, name: 'Công ty Giả Định A', code: '00A1B2C3D4E5F60718293A4B5C6D7E8F90', sig: true, rel: '', extraT: '', wrap: (s) => s, ns: '', ...o };
  const lines = c.lines || [{ q: 2, p: 500000, r: '10%' }, { q: 1, p: 250000, r: '8%' }];
  const by = {}; let net = 0;
  const L = lines.map((l, i) => { const a = l.a ?? (l.q === undefined ? '' : l.q * l.p); if (!['2', '4'].includes(l.k)) { const sgn = l.k === '3' ? -1 : 1; net += sgn * a; by[l.r] = (by[l.r] || 0) + sgn * a; }
    return `<HHDVu><TChat>${l.k || 1}</TChat><STT>${i + 1}</STT><THHDVu>${x(l.n || 'Hàng ' + (i + 1))}</THHDVu><DVTinh>Cái</DVTinh><SLuong>${l.q ?? ''}</SLuong><DGia>${l.p ?? ''}</DGia><ThTien>${a ?? ''}</ThTien><TSuat>${l.r || ''}</TSuat></HHDVu>`; }).join('');
  let tax = 0;
  const R = Object.entries(by).map(([r, a]) => { const t = Math.round(a * (parseFloat(r) || 0)) / 100; tax += t; return `<LTSuat><TSuat>${r}</TSuat><ThTien>${a}</ThTien><TThue>${t}</TThue></LTSuat>`; }).join('');
  const total = c.total ?? net + tax;
  const s = `<HDon${c.ns}><DLHDon Id="d"><TTChung><PBan>2.1.0</PBan><THDon>Hóa đơn giá trị gia tăng</THDon><KHMSHDon>${c.form}</KHMSHDon><KHHDon>${c.serial}</KHHDon><SHDon>${c.no}</SHDon><NLap>${c.date}</NLap><DVTTe>${c.cur}</DVTTe><TGia>${c.fx || 1}</TGia><HTTToan>TM/CK</HTTToan>${c.rel}</TTChung><NDHDon><NBan><Ten>${x(c.name)}</Ten><MST>${c.sell}</MST><DChi>Hà Nội</DChi></NBan><NMua><Ten>Công ty Giả Định B</Ten><MST>${c.buy}</MST></NMua><DSHHDVu>${L}</DSHHDVu><TToan><THTTLTSuat>${R}</THTTLTSuat><TgTCThue>${c.netText ?? net}</TgTCThue><TgTThue>${tax}</TgTThue>${c.extraT}<TgTTTBSo>${total}</TgTTTBSo></TToan></NDHDon></DLHDon>${c.code ? `<MCCQT>${c.code}</MCCQT>` : ''}${c.sig ? '<DSCKS><NBan><Signature xmlns="http://www.w3.org/2000/09/xmldsig#"/></NBan></DSCKS>' : ''}</HDon>`;
  return '<?xml version="1.0" encoding="UTF-8"?>' + c.wrap(s);
}
const crcT = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files, { store = false, breakCrc = false, flags = 0 } = {}) {
  const a = [], d = []; let off = 0;
  for (const [name, body] of files) {
    const n = Buffer.from(name), raw = Buffer.from(body), z = store ? raw : deflateRawSync(raw), h = Buffer.alloc(30), e = Buffer.alloc(46), c = breakCrc ? 1 : crc(raw);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(c, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50); e.writeUInt16LE(flags, 8); e.writeUInt16LE(store ? 0 : 8, 10); e.writeUInt32LE(c, 16); e.writeUInt32LE(z.length, 20); e.writeUInt32LE(raw.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(off, 42);
    a.push(h, n, z); d.push(e, n); off += 30 + n.length + z.length;
  }
  const D = Buffer.concat(d), t = Buffer.alloc(22); t.writeUInt32LE(0x06054b50); t.writeUInt16LE(files.length, 8); t.writeUInt16LE(files.length, 10); t.writeUInt32LE(D.length, 12); t.writeUInt32LE(off, 16);
  return Buffer.concat([...a, D, t]);
}
const F = (name, body) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });

// ---- Trình duyệt ----
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
const page = await ctx.newPage();
const problems = [], requests = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
await page.goto(pathToFileURL(process.env.TEST_HTML || join(root, 'dist', 'index.html')).href);

const read = (files) => page.evaluate(async (fs) => {
  const list = fs.map((f) => new File([Uint8Array.from(atob(f.b), (c) => c.charCodeAt(0))], f.n));
  return HoaDon.readFiles(list);
}, files.map((f) => ({ n: f.name, b: f.buffer.toString('base64') })));
const msgs = (i) => i.issues.map((m) => m[1]).join(' | ');

let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('TRƯỢT ' + name + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); } }

await test('hóa đơn chuẩn: đúng số liệu, không cảnh báo', async () => {
  const r = await read([F('a.xml', invoice())]), i = r.invoices[0];
  assert.deepEqual([i.net, i.tax, i.total, i.date, i.no, i.sellerTax, i.lines.length, i.issues], [1250000, 120000, 1370000, '2026-12-01', '1', SELL, 2, []]);
});
await test('phong bì TDiep, tiền tố namespace, BOM, UTF-16', async () => {
  const t = invoice({ no: 2, wrap: (s) => `<TDiep><TTChung><MLTDiep>200</MLTDiep></TTChung><DLieu>${s}</DLieu></TDiep>` });
  const pre = invoice({ no: 3 }).replace(/<(\/?)(?!\?|Signature)([A-Za-z]+)/g, '<$1inv:$2').replace('<inv:HDon', '<inv:HDon xmlns:inv="urn:x"');
  const r = await read([F('t.xml', t), F('n.xml', pre), F('b.xml', '\uFEFF' + invoice({ no: 4 })), F('u.xml', Buffer.from('\uFEFF' + invoice({ no: 5 }).replace('UTF-8', 'UTF-16'), 'utf16le'))]);
  assert.deepEqual(r.errors, []); assert.deepEqual(r.invoices.map((i) => i.no), ['2', '3', '4', '5']); assert.ok(r.invoices.every((i) => !i.issues.length && i.total === 1370000));
});
await test('tổng sai, dòng sai, thuế sai đều bị báo', async () => {
  const r = await read([F('1.xml', invoice({ no: 1, total: 1370100 })), F('2.xml', invoice({ no: 2 }).replace('<ThTien>250000</ThTien><TSuat>8%</TSuat></HHDVu>', '<ThTien>240000</ThTien><TSuat>8%</TSuat></HHDVu>')), F('3.xml', invoice({ no: 3 }).replace('<TThue>100000</TThue>', '<TThue>80000</TThue>'))]);
  assert.match(msgs(r.invoices[0]), /khác tổng thanh toán/); assert.match(msgs(r.invoices[1]), /Cộng các dòng hàng/); assert.match(msgs(r.invoices[2]), /Thuế 10%/); assert.match(msgs(r.invoices[2]), /Cộng thuế từng/);
});
await test('lệch làm tròn 1 đồng không bị báo', async () => { const r = await read([F('1.xml', invoice({ total: 1370001 }))]); assert.deepEqual(r.invoices[0].issues, []); });
await test('chiết khấu, khuyến mại, ghi chú, phí không gây báo nhầm', async () => {
  const r = await read([F('1.xml', invoice({ lines: [{ q: 1, p: 1000000, r: '10%' }, { k: '3', a: 100000, r: '10%' }, { k: '2', q: 1, p: 50000, r: '10%' }, { k: '4', n: 'Ghi chú' }] })),
    F('2.xml', invoice({ no: 2, total: 1380000, extraT: '<DSLPhi><LPhi><TLPhi>Phí</TLPhi><TPhi>10000</TPhi></LPhi></DSLPhi>' }))]);
  assert.deepEqual(r.invoices.map((i) => i.issues), [[], []]); assert.equal(r.invoices[1].fees, 10000);
});
// ---- CL4: khác biệt so với QĐ 1233/QĐ-CT (phiên bản 2.1.1) ----
const flags = (i) => i.issues.filter(([lv]) => lv !== 'Lưu ý').map((m) => m[1]).join(' | ');
await test('CL4 01 mẫu 8 và 9: báo có biên lai ngoài phần hóa đơn', async () => {
  const slip = '<DLBLai><DLBLTPhi><NDBLai><TPhi><TLPhi>Lệ phí</TLPhi><TPhi>150000</TPhi></TPhi><TTPhi>150000</TTPhi></NDBLai></DLBLTPhi><DLBLTThue><NDBLai><TTThue><TTThue>50000</TTThue></TTThue></NDBLai></DLBLTThue></DLBLai><TTTToan><TgTTTHDBSo>1570000</TgTTTHDBSo></TTTToan>';
  const r = await read(['8', '9'].map((form, k) => F(form + '.xml', invoice({ form, no: k + 1 }).replace('</DLHDon>', '</DLHDon>' + slip))));
  for (const i of r.invoices) { assert.equal(i.total, 1370000); assert.match(flags(i), /tích hợp biên lai .* 200\.000\..* 1\.570\.000/); }
});
await test('CL4 02 thay thế hóa đơn của MST cũ sau sáp nhập', async () => {
  const old = '0108888888', rel = (mst) => `<TTHDLQuan><TCHDon>1</TCHDon>${mst}<KHMSHDCLQuan>1</KHMSHDCLQuan><KHHDCLQuan>C26TAA</KHHDCLQuan><SHDCLQuan>1</SHDCLQuan></TTHDLQuan>`;
  const r = await read([F('goc.xml', invoice({ sell: old })), F('thay.xml', invoice({ no: 2, rel: rel(`<MSTCLQuan>${old}</MSTCLQuan>`) }))]);
  assert.match(flags(r.invoices.find((i) => i.no === '1')), /Đã bị thay thế bởi hóa đơn 1C26TAA - 2/);
  assert.match(flags(r.invoices.find((i) => i.no === '2')), /tổng đang cộng cả hai/);
  const other = await read([F('goc.xml', invoice({ sell: old })), F('thay.xml', invoice({ no: 2, rel: rel('') }))]);
  assert.ok(other.invoices.every((i) => !flags(i))); // khác MST mà không có MSTCLQuan thì không nối bừa
});
await test('CL4 03 thay thế nhiều hóa đơn qua bảng kê', async () => {
  const many = invoice({ no: 3, rel: '<TTHDLQuan><TCHDon>3</TCHDon><SBKCLQuan>BK01</SBKCLQuan></TTHDLQuan>' });
  const both = await read([F('1.xml', invoice()), F('3.xml', many)]), alone = await read([F('3.xml', many)]);
  assert.match(flags(both.invoices.find((i) => i.no === '3')), /không ghi số các bản gốc/); assert.equal(flags(alone.invoices[0]), '');
});
await test('CL4 04 tổng "550.000" không bị đọc thành 550 đồng', async () => {
  const total = (s) => invoice({ lines: [{ q: 1, p: 500000, r: '10%' }] }).replace(/<TgTCThue>.*?<\/TgTCThue><TgTThue>.*?<\/TgTThue><TgTTTBSo>.*?<\/TgTTTBSo>/, s);
  const t = (a, b, c) => `<TgTCThue>${a}</TgTCThue><TgTThue>${b}</TgTThue><TgTTTBSo>${c}</TgTTTBSo>`;
  const [bad, zeros] = (await Promise.all([t('500.000', '50.000', '550.000'), t('500000.000', '50000.000', '550000.000')].map((s) => read([F('a.xml', total(s))])))).map((r) => r.invoices[0]);
  assert.deepEqual([bad.net, bad.tax, bad.total], [null, null, null]); assert.match(flags(bad), /^Không đọc được số: Tổng thanh toán = "550\.000"/);
  assert.deepEqual([zeros.net, zeros.tax, zeros.total, zeros.issues], [500000, 50000, 550000, []]);
});
await test('CL4 05 loại tiền lạ, thiếu tỷ giá, nhiều tỷ giá', async () => {
  const usd = invoice({ no: 2, cur: 'USD' }).replace(/<TGia>.*?<\/TGia>/, '');
  const mix = invoice({ no: 3 }).replace('<DVTTe>VND</DVTTe>', '').replace('<TSuat>8%</TSuat></HHDVu>', '<TSuat>8%</TSuat><DVTTe>EUR</DVTTe></HHDVu>');
  const r = await read([F('1.xml', invoice({ cur: 'VNĐ' })), F('2.xml', usd), F('3.xml', mix)]);
  assert.match(flags(r.invoices[0]), /Loại tiền "VNĐ"/); assert.match(flags(r.invoices[1]), /không ghi tỷ giá/); assert.match(flags(r.invoices[2]), /nhiều tỷ giá/);
  assert.equal(r.invoices[2].lines[1].currency, 'EUR');
});
await test('CL4 06 không báo nhầm: mã thuế suất, yên Nhật, phiếu kho không có tiền', async () => {
  const codes = ['KHAC', 'CTTC', 'KTPVDC', 'KTGTT'].map((r, k) => F(r + '.xml', invoice({ no: k + 1, lines: [{ q: 1, p: 1000000, r }] })));
  const yen = invoice({ no: 8, cur: 'JPY', fx: 165, lines: [{ q: 1, p: 12345, r: '10%' }] }).replaceAll('1234.5', '1235').replace('13579.5', '13580');
  const stock = invoice({ no: 9, form: '6', serial: 'K26NAA', code: '' }).replace(/<TToan>.*<\/TToan>/, '');
  const r = await read([...codes, F('yen.xml', yen), F('kho.xml', stock)]);
  assert.deepEqual(r.errors, []); assert.deepEqual(r.invoices.map(flags), ['', '', '', '', '', '']);
});
await test('CL4 07 mẫu cũ và nội dung mã hóa: nói đúng lý do', async () => {
  const r = await read([F('v.xml', '<inv:invoice xmlns:inv="urn:x"><inv:invoiceData/></inv:invoice>'), F('n.xml', '<Invoice><Content/></Invoice>'), F('m.xml', '<HDon><e:EncryptedData xmlns:e="urn:e"/></HDon>'), F('k.xml', '<a/>')]);
  assert.deepEqual(r.errors.map((e) => e.message.slice(0, 16)), ['Hóa đơn điện tử ', 'Hóa đơn điện tử ', 'Nội dung bị mã h', 'Không thấy dữ li']);
});
await test('mã số thuế', async () => {
  const got = await page.evaluate((s) => [s, s + '-001', '012345678901', '0199999997', '12345', ''].map(HoaDon.taxCodeState), SELL);
  assert.deepEqual(got, ['ok', 'ok', 'ok', 'checksum', 'format', 'format']);
});
await test('số mơ hồ không bị đoán', async () => {
  assert.deepEqual(await page.evaluate(() => ['', '1.5', '-2', '1e3', '1,234,567', '1,234.5'].map(HoaDon.num)), [null, 1.5, -2, 1000, 1234567, 1234.5]);
  assert.ok(await page.evaluate(() => ['1.234.567', '12,5', '1,234', 'abc', '1 000'].map(HoaDon.num).every(Number.isNaN)));
  const r = await read([F('1.xml', invoice({ netText: '1.250.000' }))]); assert.equal(r.invoices[0].net, null); assert.match(msgs(r.invoices[0]), /Không đọc được số/);
});
await test('thiếu mã CQT, thiếu chữ ký, thiếu trường, ngày sai', async () => {
  const r = await read([F('1.xml', invoice({ code: '', sig: false })), F('2.xml', invoice({ no: 2, serial: 'K26TAA', code: '' })), F('3.xml', invoice({ no: '', date: '2026-02-31' }))]);
  const by = (n) => r.invoices.find((i) => i.source === n);
  assert.match(msgs(by('1.xml')), /không thấy mã.*chữ ký số/); assert.deepEqual(by('2.xml').issues, []); assert.match(msgs(by('3.xml')), /số hóa đơn.*2026-02-31/);
});
await test('trùng hoàn toàn bỏ một, trùng số khác nội dung giữ cả hai', async () => {
  const r = await read([F('a.xml', invoice()), F('b.xml', invoice()), F('c.xml', invoice({ no: '0001', lines: [{ q: 1, p: 9000, r: '10%' }] })), F('d.xml', invoice({ no: 1, sell: MST('010010911') || BUY }))]);
  assert.equal(r.duplicates.length, 1); assert.equal(r.invoices.length, 3); assert.equal(r.invoices.filter((i) => /khác nội dung/.test(msgs(i))).length, 2);
});
await test('hóa đơn điều chỉnh được ghi chú', async () => {
  const r = await read([F('1.xml', invoice({ rel: '<TTHDLQuan><TCHDon>2</TCHDon><KHMSHDCLQuan>1</KHMSHDCLQuan><KHHDCLQuan>C26TAA</KHHDCLQuan><SHDCLQuan>99</SHDCLQuan></TTHDLQuan>' }))]);
  assert.equal(r.invoices[0].relNo, '1C26TAA - 99');
});
await test('ZIP nén, không nén, lồng nhau, có file khác', async () => {
  const r = await read([F('a.zip', zip([['thư mục/1.xml', invoice({ no: 1 })], ['x.html', 'x'], ['con.zip', zip([['2.xml', invoice({ no: 2 })]], { store: true })]]))]);
  assert.deepEqual([r.invoices.map((i) => i.no), r.errors, r.ignored], [['1', '2'], [], 1]); assert.equal(r.invoices[0].source, 'a.zip › thư mục/1.xml');
});
await test('file hỏng được báo, không làm mất file tốt', async () => {
  const r = await read([F('ok.xml', invoice()), F('cat.xml', invoice().slice(0, 400)), F('khac.xml', '<a/>'), F('rong.xml', ''), F('crc.zip', zip([['1.xml', invoice()]], { breakCrc: true })), F('khoa.zip', zip([['1.xml', invoice()]], { flags: 1 })), F('do.zip', zip([['1.xml', invoice()]]).subarray(0, 300)),
    F('dtd.xml', '<!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>')]);
  assert.equal(r.invoices.length, 1); assert.deepEqual(r.errors.map((e) => e.source).sort(), ['cat.xml', 'crc.zip › 1.xml', 'do.zip', 'dtd.xml', 'khac.xml', 'khoa.zip › 1.xml', 'rong.xml']);
});
await test('2.000 hóa đơn đọc và xuất trong 20 giây', async () => {
  const t = Date.now(), files = Array.from({ length: 2000 }, (_, i) => [`${i}.xml`, invoice({ no: i + 1 })]);
  const buf = zip(files).toString('base64');
  const [n, size] = await page.evaluate(async (b) => { const r = await HoaDon.readFiles([new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'x.zip')]); return [r.invoices.length, HoaDon.toXlsx(r).size]; }, buf);
  const s = (Date.now() - t) / 1000; assert.equal(n, 2000); assert.ok(size > 1e5); assert.ok(s < 20, s + ' giây'); console.log('  2.000 hóa đơn: ' + s.toFixed(1) + ' giây');
});

// ---- Lỗi do rà soát độc lập tìm ra ----
const one = async (body) => (await read([F('1.xml', body)])).invoices[0];
await test('RS1 cùng số khác tiền tệ, tỷ giá: giữ cả hai và báo', async () => {
  for (const o of [{ cur: 'USD', fx: 25000 }, { fx: 2 }]) for (const flip of [0, 1]) {
    const f = [F('a.xml', invoice()), F('b.xml', invoice(o))]; const r = await read(flip ? f.reverse() : f);
    assert.equal(r.invoices.length, 2); assert.ok(r.invoices.every((i) => /khác nội dung/.test(msgs(i))));
  }
});
await test('RS1b bản thiếu chữ ký: giữ bản đầy đủ, không cộng đôi', async () => {
  for (const flip of [0, 1]) { const f = [F('a.xml', invoice()), F('b.xml', invoice({ sig: false, code: '' }))]; const r = await read(flip ? f.reverse() : f);
    assert.deepEqual([r.invoices.length, r.invoices[0].source, r.duplicates[0].partial], [1, 'a.xml', true]); }
});
await test('RS2 MST khác dấu gạch, khoảng trắng vẫn là một', async () => {
  const r = await read([SELL + '-001', SELL + '001', '019 999 9991-001'].map((sell, i) => F(i + '.xml', invoice({ sell })))); assert.deepEqual([r.invoices.length, r.duplicates.length], [1, 2]);
});
await test('RS3 thiếu loại tiền không tự thành VND', async () => {
  const i = await one(invoice().replace('<DVTTe>VND</DVTTe>', '')); assert.equal(i.currency, ''); assert.match(msgs(i), /loại tiền/);
});
await test('RS5 thiếu tổng thuế vẫn đối chiếu được', async () => {
  const i = await one(invoice({ total: 999999 }).replace(/<TgTThue>.*?<\/TgTThue>/, '')); assert.match(msgs(i), /Thiếu tổng tiền thuế/); assert.match(msgs(i), /khác tổng thanh toán/);
});
await test('RS6 số vô hạn, số quá 15 chữ số', async () => {
  const a = await one(invoice({ total: '1e309' })); assert.equal(a.total, null); assert.match(msgs(a), /Không đọc được số/);
  assert.match(msgs(await one(invoice({ total: '9007199254740993' }))), /15 chữ số/);
});
await test('RS7 nhóm thuế suất lệch với dòng hàng', async () => {
  const i = await one(invoice({ lines: [{ q: 1, p: 100000, r: '10%' }] }).replace('<LTSuat><TSuat>10%</TSuat><ThTien>100000<', '<LTSuat><TSuat>5%</TSuat><ThTien>200000<')); assert.match(msgs(i), /theo thuế suất/); assert.match(msgs(i), /Thuế suất 5%/);
});
await test('RS8 số lượng × đơn giá, dòng thiếu thành tiền', async () => {
  assert.match(msgs(await one(invoice({ lines: [{ q: 3, p: 100000, a: 100000, r: '10%' }] }))), /số lượng × đơn giá/);
  assert.match(msgs(await one(invoice().replace('<ThTien>250000</ThTien><TSuat>8%</TSuat></HHDVu>', '<TSuat>8%</TSuat></HHDVu>'))), /thiếu thành tiền/);
  assert.deepEqual((await one(invoice({ lines: [{ q: 7, p: 14285.71, a: 100000, r: '10%' }, { q: 1.5, p: 33333, a: 50000, r: '10%' }] }))).issues, []); // đơn giá đã làm tròn
});
await test('RS9 một file nhiều hóa đơn, có bản thiếu nội dung', async () => {
  const w = (n) => invoice({ no: n }).replace(/<\?xml.*?\?>/, ''); const r = await read([F('m.xml', '<DS>' + w(21) + w(22).replace(/<NDHDon>.*<\/NDHDon>/, '') + w(23) + '</DS>')]);
  assert.deepEqual(r.invoices.map((i) => i.no), ['21', '23']); assert.match(r.errors[0].message, /số 22/);
});
await test('RS10 mọi ZIP hỏng đều được báo', async () => {
  const r = await read([F('rong.zip', ''), F('chu.zip', 'abc'), F('pk.zip', 'PK'), F('khong-xml.zip', zip([['a.txt', 'x']])), F('me.zip', zip([['con.zip', 'hỏng'], ['1.xml', invoice()]]))]);
  assert.equal(r.invoices.length, 1); assert.deepEqual(r.errors.map((e) => e.source).sort(), ['chu.zip', 'khong-xml.zip', 'me.zip › con.zip', 'pk.zip', 'rong.zip']);
});
await test('RS11 cộng tổng chính xác', async () => {
  assert.deepEqual(await page.evaluate(() => [HoaDon.sum([...Array(10).fill(91e13), 1, ...Array(10).fill(-91e13)]), HoaDon.sum([0.1, 0.2]), HoaDon.sum([-0.5, null, 0.25]), HoaDon.sum([])]), [1, 0.3, -0.25, 0]);
});
await test('RS12 UTF-16BE không BOM, chữ encoding trong chú thích', async () => {
  const be = Buffer.from(invoice({ no: 26 }).replace('UTF-8', 'UTF-16BE'), 'utf16le').swap16(); const r = await read([F('be.xml', be), F('c.xml', invoice({ no: 25 }).replace(' encoding="UTF-8"?>', '?><!-- encoding="la" -->'))]);
  assert.deepEqual([r.errors, r.invoices.map((i) => i.no)], [[], ['25', '26']]);
});
await test('RS14 ngày sai định dạng, ngày có giờ', async () => {
  const f = async (date) => (await one(invoice({ date }))).date; assert.deepEqual([await f('2026-12-12sai'), await f('2026-12-12T08:00:00'), await f('2026-11-30T17:30:00Z'), await f('2026-12-12+07:00')], [null, '2026-12-12', '2026-11-30', '2026-12-12']);
  assert.match(msgs(await one(invoice({ date: '2026-11-30T17:30:00Z' }))), /kèm giờ/);
});
await test('RS4, RS13 khóa chọn file khi đang đọc, hiện nhãn Lưu ý', async () => {
  const many = zip(Array.from({ length: 1500 }, (_, i) => [i + '.xml', invoice({ no: i + 1 })]));
  await page.setInputFiles('#pick', [F('nhieu.zip', many)]); assert.deepEqual(await page.evaluate(() => {
    const locked = ['btnFile', 'btnDir', 'pick', 'pickDir'].every((i) => document.getElementById(i).disabled); const d = new DataTransfer(); d.items.add(new File(['x'], 'x.xml')); dispatchEvent(new DragEvent('drop', { dataTransfer: d })); return locked; }), true);
  await page.waitForFunction(() => !document.getElementById('btnFile').disabled); assert.match(await page.locator('#status').innerText(), /chưa được xử lý/);
  await page.setInputFiles('#pick', [F('dc.xml', invoice({ rel: '<TTHDLQuan><SHDCLQuan>9</SHDCLQuan></TTHDLQuan>' }))]); await page.waitForFunction(() => document.querySelectorAll('#rows tr').length === 1); assert.match(await page.locator('#rows').innerText(), /Lưu ý/);
});

// ---- Đối chiếu Quyết định 1233/QĐ-CT ----
const REL = (k, s) => ({ rel: `<TTHDLQuan><TCHDon>${k}</TCHDon>${s}</TTHDLQuan>` });
const OF = (n) => `<KHMSHDCLQuan>1</KHMSHDCLQuan><KHHDCLQuan>C26TAA</KHHDCLQuan><SHDCLQuan>${n}</SHDCLQuan>`;
await test('QD1 khác số bảng kê thì không coi là trùng', async () => {
  const r = await read(['BK01', 'BK02'].map((b, i) => F(i + '.xml', invoice(REL(3, `<SBKCLQuan>${b}</SBKCLQuan>`))))); assert.equal(r.invoices.length, 2); assert.match(msgs(r.invoices[0]), /Bảng kê BK01/); assert.match(msgs(r.invoices[0]), /khác nội dung/);
});
await test('QD2 số 21 chữ số không làm hỏng hóa đơn khác', async () => {
  const r = await read([F('a.xml', invoice()), F('b.xml', invoice({ no: 2, total: '999999999999999999999' })), F('c.xml', invoice({ no: 3, netText: '12345678901234.123456' }))]); assert.equal(r.invoices.length, 3);
  assert.match(msgs(r.invoices[1]), /Không đọc được số|15 chữ số/); assert.match(msgs(r.invoices[2]), /15 chữ số/); assert.ok(await page.evaluate(async (b) => HoaDon.toXlsx(await HoaDon.readFiles([new File([b], 'b.xml')])).size > 0, invoice({ total: '999999999999999999999' })));
});
await test('QD3 điều chỉnh không có phần tiền', async () => { const i = await one(invoice(REL(2, OF(9))).replace(/<TToan>.*<\/TToan>/, '')); assert.deepEqual([...new Set(i.issues.map((m) => m[0]))], ['Lưu ý']); });
await test('QD4 máy tính tiền: không cần ký, mã M; mã sai dạng bị báo', async () => {
  assert.deepEqual((await one(invoice({ serial: 'C26MAA', code: 'M1-26-ABCDE-00000000001', sig: false }))).issues, []);
  assert.match(msgs(await one(invoice({ code: 'X' }))), /không đúng dạng/); assert.match(msgs(await one(invoice({ code: 'M1-26-ABCDE-00000000001' }))), /không đúng dạng/);
  assert.match(msgs(await one(invoice().replace('<DSCKS><NBan>', '<DSCKS><NMua>').replace('</NBan></DSCKS>', '</NMua></DSCKS>'))), /chữ ký số của người bán/);
});
await test('QD5 MST đuôi 000, toàn số 0; năm và dạng ký hiệu', async () => {
  assert.deepEqual(await page.evaluate((s) => [s + '-000', '000000000000', '0000000000'].map(HoaDon.taxCodeState), SELL), ['format', 'format', 'format']);
  assert.match(msgs(await one(invoice({ date: '2025-12-01' }))), /Năm trong ký hiệu/); assert.match(msgs(await one(invoice({ serial: 'AA/26E' }))), /không đúng dạng/);
});
await test('QD6 bản gốc và bản thay thế cùng lô đều bị báo', async () => {
  const r = await read([F('goc.xml', invoice({ no: '0000005' })), F('moi.xml', invoice({ no: 6, ...REL(1, OF(5)) }))]); assert.ok(r.invoices.every((i) => /cộng cả hai/.test(msgs(i))));
});
await test('QD7 điều chỉnh giảm số âm, hóa đơn bán hàng không thuế', async () => {
  assert.ok((await one(invoice({ lines: [{ q: -2, p: 50000, r: '10%' }], ...REL(2, OF(9)) }))).issues.every((m) => m[0] === 'Lưu ý'));
  const sale = invoice({ form: '2', lines: [{ q: 2, p: 50000 }] }).replace(/<THTTLTSuat>.*<\/THTTLTSuat><TgTCThue>.*<\/TgTThue>/, '').replace(/<TgTTTBSo>.*?</, '<TgTTTBSo>100000<');
  assert.deepEqual((await one(sale)).issues, []); assert.match(msgs(await one(sale.replace('<TgTTTBSo>100000', '<TgTTTBSo>90000'))), /khác tổng/);
});
await test('QD8 không trừ một khoản chiết khấu hai lần', async () => {
  const i = await one(invoice({ lines: [{ q: 1, p: 100000, r: '10%' }, { k: '3', a: 10000, r: '10%' }], netText: 80000, extraT: '<TTCKTMai>10000</TTCKTMai>' })); assert.match(msgs(i), /Cộng các dòng hàng/);
});
await test('QD9 phiếu xuất kho không cộng vào tổng', async () => {
  const n = await page.evaluate(async ([a, b]) => { const r = await HoaDon.readFiles([new File([a], 'a.xml'), new File([b], 'b.xml')]); return HoaDon.buildSheets(r)[0].rows.at(-1)[14].v; }, [invoice(), invoice({ form: '6', no: 2 })]); assert.equal(n, 1370000);
});

// ---- Kiểm tra các trường hợp dễ bỏ sót số tiền, chứng từ hoặc nguồn gốc ----
await test('C1.01 cùng tệp có HDon thiếu DLHDon phải báo riêng', async () => {
  const r = await read([F('lô.xml', invoice({ wrap: (s) => '<DS>' + s + '<HDon><MCCQT>123</MCCQT></HDon></DS>' }))]);
  assert.equal(r.invoices.length, 1); assert.match(r.errors[0].message, /DLHDon/);
});
await test('C1.02 nhiều khối hàng, thuế và phí không chỉ đọc khối đầu', async () => {
  const i = await one(invoice({ total: 1370000.3, extraT: '<DSLPhi><LPhi><TPhi>0.1</TPhi></LPhi></DSLPhi><DSLPhi><LPhi><TPhi>0.2</TPhi></LPhi></DSLPhi>' })
    .replace('</HHDVu><HHDVu>', '</HHDVu></DSHHDVu><DSHHDVu><HHDVu>')
    .replace('</LTSuat><LTSuat>', '</LTSuat></THTTLTSuat><THTTLTSuat><LTSuat>'));
  assert.deepEqual([i.lines.length, i.rates.length, i.fees], [2, 2, 0.3]);
});
await test('C1.03 báo các trường tiền có nhiều giá trị', async () => {
  for (const x of [invoice().replace('</TToan>', '<TgTTTBSo>10</TgTTTBSo></TToan>'), invoice().replace('</NDHDon>', '<TToan><TgTTTBSo>10</TgTTTBSo></TToan></NDHDon>')])
    assert.match(msgs(await one(x)), /lặp.*TgTTTBSo|lặp.*TToan/);
});
await test('C1.04 chiết khấu đã trừ ở tiền hàng lại trừ lần nữa ở thanh toán', async () => {
  const o = { lines: [{ q: 1, p: 100000, r: '10%' }, { k: '3', a: 10000, r: '10%' }], extraT: '<TTCKTMai>10000</TTCKTMai>' };
  assert.deepEqual((await one(invoice(o))).issues, []);
  assert.match(msgs(await one(invoice({ ...o, total: 89000 }))), /khác tổng thanh toán/);
});
await test('C1.05 ghi chú không làm tăng dung sai tiền', async () => {
  const lines = [{ q: 1, p: 100000, r: '10%' }, ...Array(50).fill({ k: '4', n: 'Ghi chú' })];
  assert.match(msgs(await one(invoice({ lines, total: 110040 }))), /khác tổng thanh toán/);
});
await test('C1.06 KCT, KKKNT khác với thuế suất không đọc được', async () => {
  for (const r of ['KCT', 'KKKNT']) {
    const x = invoice({ lines: [{ q: 1, p: 100000, r }] }).replace('<TgTThue>0</TgTThue>', '');
    assert.deepEqual((await one(x.replace('<TThue>0</TThue>', ''))).issues, []);
    assert.match(msgs(await one(x.replace('<TThue>0', '<TThue>1000').replace('<TgTTTBSo>100000', '<TgTTTBSo>101000'))), /KCT|KKKNT/);
    assert.match(msgs(await one(x.replaceAll(r, 'ABC').replace('<TThue>0</TThue>', ''))), /ABC/);
  }
});
await test('C1.07 một nhóm thiếu tiền hàng hoặc thiếu số thuế', async () => {
  for (const tag of ['<ThTien>250000</ThTien>', '<TThue>20000</TThue>'])
    assert.match(msgs(await one(invoice().replace('<TSuat>8%</TSuat><ThTien>250000</ThTien><TThue>20000</TThue>', (s) => s.replace(tag, '')))), /8%.*thiếu/);
});
await test('C1.08 ZIP hỏng số mục không được coi là đọc đủ', async () => {
  const z = zip([['1.xml', invoice()], ['2.xml', invoice({ no: 2 })]]);
  z.writeUInt16LE(1, z.length - 12); z.writeUInt16LE(1, z.length - 14);
  const r = await read([F('lô.zip', z), F('tốt.xml', invoice({ no: 3 }))]);
  assert.match(r.errors[0].message, /mục lục/i); assert.ok(r.invoices.some((i) => i.no === '3'));
});
await test('C1.09 tên tiếng Việt, ZIP lồng, đường dẫn trùng vẫn phân biệt nguồn', async () => {
  const z = zip([['Tháng mười/đợt 1.ZIP', zip([['đơn.XML', invoice()], ['đơn.XML', invoice({ no: 2 })]])]]);
  const r = await read([F('đầu vào.zip', z), F('đơn.xml', invoice({ no: 3 })), F('đơn.xml', invoice({ no: 4 }))]);
  assert.equal(r.invoices.length, 4); assert.equal(new Set(r.invoices.map((i) => i.source)).size, 4);
  assert.equal(r.invoices[0].source, 'đầu vào.zip › Tháng mười/đợt 1.ZIP › đơn.XML');
});
await test('C1.10 tên bắt đầu ._ vẫn có thể chứa hóa đơn thật trong ZIP', async () => {
  const r = await read([F('a.zip', zip([['._đơn.xml', invoice()], ['__MACOSX/._đơn.xml', Buffer.from([0, 5, 22, 7])], ['b.xml', invoice({ no: 2 })]]))]);
  assert.deepEqual([r.invoices.length, r.ignored, r.errors], [2, 1, []]);
});
await test('C1.11 UTF-16 có khoảng trắng, bảng mã lạ được báo theo từng tệp', async () => {
  const x = ' \r\n' + invoice().replace('UTF-8', 'UTF-16');
  for (const bytes of [Buffer.from(x, 'utf16le'), Buffer.from(x, 'utf16le').swap16()]) {
    const r = await read([F('lạ.xml', invoice().replace('UTF-8', 'X-TEST')), F('tốt.xml', bytes)]);
    assert.equal(r.errors.length, 1); assert.match(r.errors[0].message, /X-TEST/);
    assert.equal(r.invoices[0].seller, 'Công ty Giả Định A');
  }
});
await test('C1.12 tổng ngoại tệ không tự làm tròn từng dòng đến 6 chữ số', async () => {
  assert.deepEqual(await page.evaluate(() => [HoaDon.sum(Array(10).fill(0.0000004)), HoaDon.sum([1.00000049, -1]), HoaDon.sum([1e15, -1e15, 1e-8])]), [0.000004, 0.00000049, 1e-8]);
});
await test('C1.13 cảnh báo quá 15 chữ số có nghĩa kể cả dạng số mũ', async () => {
  for (const total of ['1.234567890123456', '1.234567890123456e2']) assert.match(msgs(await one(invoice({ total }))), /15 chữ số/);
});
await test('C1.14 bản gốc trùng số khác nội dung đều phải có cảnh báo thay thế', async () => {
  const r = await read([F('a.xml', invoice()), F('b.xml', invoice({ name: 'Mẫu B' })), F('c.xml', invoice({ no: 3, ...REL(1, OF(1)) }))]);
  assert.ok(r.invoices.every((i) => /cộng cả hai/.test(msgs(i))));
});

const fixtures = join(root, 'tests', 'fixtures');
const examples = readdirSync(fixtures).filter((f) => /\.xml$/i.test(f)).map((f) => F(f, readFileSync(join(fixtures, f))));
await test('C1.15 đối chiếu lô nhiều thuế suất, ngoại tệ, bán hàng, máy tính tiền và phiếu kho', async () => {
  const r = await read(examples);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.invoices.map((i) => i.total), [235200, -54000, 50.05, 45000, 54000, 200000, 1100.55]);
  assert.deepEqual(r.invoices[0].rates.map((v) => [v.rate, v.tax]), [['8%', 7200], ['10%', 8000], ['KCT', null], ['KKKNT', null]]);
  assert.deepEqual(r.invoices.flatMap((i) => i.issues.filter(([lv]) => lv !== 'Lưu ý')), []);
  const totals = await page.evaluate((res) => HoaDon.buildSheets(res)[0].rows.slice(res.invoices.length + 1).map((a) => [a[15].v, a[14].v]), r);
  assert.deepEqual(totals, [['VND', 281300.55], ['USD', 50.05]]);
});
await test('C1.16 có chiết khấu vẫn phát hiện chuyển nhầm số tiền giữa hai nhóm thuế', async () => {
  const x = examples.find((f) => f.name.startsWith('05-')).buffer.toString();
  const i = await one(x.replace('<DGia>30000</DGia><ThTien>30000', '<DGia>28000</DGia><ThTien>28000')
    .replace('<DGia>20000</DGia><ThTien>20000', '<DGia>22000</DGia><ThTien>22000'));
  assert.match(msgs(i), /Thuế suất KCT.*Thuế suất KKKNT/);
});
await test('C1.17 cùng tên, không có phần mở rộng vẫn bỏ qua và tiếp tục', async () => {
  const r = await read([F('khác', 'a'), F('khác', 'b'), F('đơn.xml', invoice())]);
  assert.deepEqual([r.ignored, r.invoices.length], [2, 1]);
});

await test('C1.18 cùng khoản chiết khấu đã trừ ở STCKhau và bị trừ lần nữa ở tổng', async () => {
  const x = invoice({ lines: [{ q: 1, p: 100000, a: 90000, r: '10%' }], extraT: '<TTCKTMai>10000</TTCKTMai>' })
    .replace('</DGia>', '</DGia><STCKhau>10000</STCKhau>');
  assert.deepEqual((await one(x)).issues, []);
  assert.match(msgs(await one(x.replace('<TgTTTBSo>99000', '<TgTTTBSo>89000'))), /khác tổng thanh toán/);
});
await test('C1.19 số quá nhỏ thành 0 phải báo', async () => {
  const i = await one(invoice({ total: '1e-500' }));
  assert.equal(i.total, null); assert.match(msgs(i), /Không đọc được số/);
});
await test('C1.20 từng hóa đơn dưới 15 chữ số nhưng tổng lô vượt giới hạn Excel', async () => {
  const f = (no, cur = 'VND') => F(no + '.xml', invoice({ no, cur, lines: [{ q: 1, p: 555555555555551, r: '0%' }] }));
  const r = await read([f(1), f(2)]);
  assert.match(r.invoices.map(msgs).join(' '), /Tổng lô VND.*15 chữ số/);
  assert.deepEqual((await read([f(1), f(2, 'USD')])).invoices.map((i) => i.issues), [[], []]);
});
await test('C1.21 tiền lẻ không hiển thị thành số 0 trên màn hình và Excel', async () => {
  await page.setInputFiles('#pick', [F('lẻ.xml', invoice({ no: 150, cur: 'USD', lines: [{ q: 1, p: 0.000004, r: '0%' }] }))]);
  await page.waitForFunction(() => !document.getElementById('btnFile').disabled);
  assert.match(await page.locator('#rows').innerText(), /0,000004/);
  const styles = await page.evaluate(async () => {
    const b = HoaDon.toXlsx({ invoices: [], errors: [], duplicates: [] });
    return (await b.text()).includes('formatCode="#,##0.00######"');
  });
  assert.ok(styles);
});

// ---- Tổng theo người bán và vùng lọc Excel ----
const summary = (r) => page.evaluate((res) => {
  const sheets = HoaDon.buildSheets(res);
  const sellers = sheets.find((s) => s.name === 'Theo người bán');
  return sellers.rows.map((row) => row.map((c) => c.v));
}, r);
await test('C2.01 ngăn cách dữ liệu với tổng, không thừa dòng khi chỉ có phiếu kho', async () => {
  const a = await read(examples);
  const main = await page.evaluate((r) => HoaDon.buildSheets(r)[0], a);
  assert.equal(main.filterRows, a.invoices.length);
  assert.deepEqual(main.rows[main.filterRows], []);
  assert.equal(main.rows.length, main.filterRows + 3);
  const stock = await read([F('kho.xml', invoice({ form: '6' }))]);
  assert.equal(await page.evaluate((r) => HoaDon.buildSheets(r)[0].rows.length, stock), 1);
  assert.deepEqual(await summary(stock), []);
});
await test('C2.02 cùng MST khác cách ghi, nhiều tiền tệ, phiếu kho và bản trùng', async () => {
  const a = invoice({ no: 1 });
  const rows = await summary(await read([F('a.xml', a), F('b.xml', a),
    F('c.xml', invoice({ no: 2, sell: '019 999 9991', total: 999, code: '' })),
    F('usd.xml', invoice({ no: 3, cur: 'USD' })), F('kho.xml', invoice({ no: 4, form: '6' })),
    F('khac.xml', invoice({ no: 5, sell: BUY }))]));
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.find((r) => r[3] === 2).slice(2, 8), ['VND', 2, 2500000, 240000, 1370999, 1]);
  assert.deepEqual(rows.find((r) => r[2] === 'USD').slice(3, 8), [1, 1250000, 120000, 1370000, 0]);
  assert.equal(rows.find((r) => r[0] === BUY)[3], 1);
});
await test('C2.03 thiếu MST tách từng hóa đơn, thiếu tiền tệ không nhập vào VND', async () => {
  const r = await read([F('a.xml', invoice({ sell: '' })), F('b.xml', invoice({ sell: '', no: 2 })),
    F('c.xml', invoice({ no: 3, cur: '' })), F('d.xml', invoice({ no: 4 }))]);
  const rows = await summary(r);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.filter((a) => a[0] === 'Thiếu MST').map((a) => [a[3], a[7], a[8]]), [[1, 1, 'a.xml'], [1, 1, 'b.xml']]);
  assert.equal(rows.find((a) => a[2] === 'Chưa rõ')[7], 1);
});
await test('C2.04 cộng số lẻ, điều chỉnh âm và số nhỏ, không tính Lưu ý vào số cần xem', async () => {
  const r = await read([F('a.xml', invoice())]);
  const first = r.invoices[0];
  r.invoices = [0.1, 0.2, -0.05, 0.0000004].map((v) => ({ ...first, net: v, tax: v, total: v, issues: [['Lưu ý', 'Điều chỉnh']] }));
  assert.deepEqual((await summary(r))[0].slice(3, 8), [4, 0.2500004, 0.2500004, 0.2500004, 0]);
});

// ---- Giao diện, tải file, đối chiếu bằng openpyxl ở check_xlsx.py ----
await test('C2.05 lô 12 file giả đọc ngoại tuyến, 11 hóa đơn và ba cảnh báo', async () => {
  await ctx.setOffline(true);
  try {
    await page.click('#btnDemo');
    await page.waitForSelector('#demoNote');
    assert.equal(await page.locator('#rows tr').count(), 11);
    assert.deepEqual(await page.locator('#facts dd').allTextContents(), ['11', '3', '0', '1', '2.517.270', '36.024.270']);
    assert.match(await page.locator('#notes').innerText(), /HĐ 55.*HĐ 61.*HĐ 118/s);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    assert.match(dl.suggestedFilename(), /^mau-gia-/);
    await dl.saveAs(join(out, 'mau-gia.xlsx'));
  } finally { await ctx.setOffline(false); }
});
await test('C2.06 đổi qua lại giữa lô giả và file riêng không lẫn kết quả', async () => {
  await page.setInputFiles('#pick', [F('rieng.xml', invoice({ no: 7654321 }))]);
  await page.waitForFunction(() => !document.getElementById('btnDemo').disabled);
  assert.equal(await page.locator('#rows tr').count(), 1);
  assert.match(await page.locator('#rows').innerText(), /7654321/);
  assert.ok(await page.locator('#demoNote').isHidden());
  assert.equal(await page.locator('#save').innerText(), 'Tải file Excel');
  await page.click('#btnDemo');
  await page.waitForSelector('#demoNote');
  assert.equal(await page.locator('#rows tr').count(), 11);
  assert.doesNotMatch(await page.locator('#result').innerText(), /7654321/);
});
await test('giao diện: chọn file, xem cảnh báo, tải Excel', async () => {
  await page.setInputFiles('#pick', [F('tot.xml', invoice({ no: '00000012', name: '=HYPERLINK("http://x","bấm") & <b>' })), F('sai.xml', invoice({ no: 13, date: '2026-12-02', total: 999 })),
    F('usd.xml', invoice({ no: 14, date: '2026-12-03', cur: 'USD', fx: 25810, lines: [{ q: 1.5, p: 10.5, r: '0%' }] })), F('hong.xml', '<a>'), F('trung.xml', invoice({ no: 13, date: '2026-12-02', total: 999 }))]);
  await page.waitForSelector('#result:not([hidden])');
  assert.equal(await page.locator('#rows tr').count(), 3);
  assert.match(await page.locator('#facts').innerText(), /Cần kiểm tra\s+1\s+File không đọc được\s+1\s+Bản trùng đã bỏ\s+1/);
  assert.equal(await page.locator('#rows b').count(), 0); assert.ok(await page.locator('#fxNote').isVisible());
  await page.screenshot({ path: join(out, 'sang.png'), fullPage: true });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  assert.match(dl.suggestedFilename(), /^bang-ke-hoa-don-\d{8}-\d{4}\.xlsx$/); await dl.saveAs(join(out, 'ket-qua.xlsx'));
  await page.emulateMedia({ colorScheme: 'dark' }); await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tràn ngang trên điện thoại');
  await page.screenshot({ path: join(out, 'toi-dien-thoai.png'), fullPage: true });
});
await test('không lỗi trang, không gọi mạng', async () => { assert.deepEqual(problems, []); assert.deepEqual(requests, []); });
await test('CSP chặn được việc gửi dữ liệu ra ngoài', async () => {
  const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true)); assert.ok(blocked); assert.deepEqual(requests, []);
});
// ---- Xem và in XML. Mở đúng bản HTML sẽ đưa lên web. ----
const viewer = await ctx.newPage();
const viewErrors = [], viewNetwork = [];
const site = 'https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/';
viewer.on('pageerror', (e) => viewErrors.push(e.message));
viewer.on('console', (m) => { if (m.type() === 'error') viewErrors.push(m.text()); });
viewer.on('request', (req) => { if (!req.url().startsWith('file:')) viewNetwork.push(req.url()); });
await viewer.goto(pathToFileURL(join(root, 'docs', 'xem-hoa-don.html')).href);
const view = (selector) => viewer.locator(selector);
const upload = async (files) => {
  await viewer.setInputFiles('#pick', files);
  await viewer.waitForFunction(() => !document.getElementById('pick').disabled);
};
const fits = () => viewer.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const pdf = async (name) => {
  const buf = await viewer.pdf({ path: join(out, name + '.pdf'), format: 'A4', preferCSSPageSize: true, printBackground: true });
  return (buf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
};
// Chỉ thay hộp thoại chặn trình duyệt. page.pdf vẫn chạy bộ phân trang và sự kiện in thật.
await viewer.evaluate(() => {
  window.printCalls = [];
  window.print = () => window.printCalls.push(document.body.classList.contains('print-all') ? 'all' : 'one');
});
await test('Xem 01 liên kết, mô tả, cảnh báo và CSP độc lập', async () => {
  for (const dir of ['src', 'docs']) {
    assert.ok(readFileSync(join(root, dir, 'index.html'), 'utf8').includes('href="' + site + 'xem-hoa-don.html"'));
  }
  assert.equal(await view('link[rel=canonical]').getAttribute('href'), site + 'xem-hoa-don.html');
  assert.match(await viewer.title(), /Xem và in hóa đơn XML/);
  assert.match(await view('meta[name=description]').getAttribute('content'), /PDF/);
  assert.deepEqual(await view('nav a').evaluateAll((links) => links.map((a) => a.href)), [site, site + 'huong-dan.html', site + 'doi-chieu-so.html', site + 'en/view-invoice.html']);
  assert.equal(await view('meta[http-equiv]').getAttribute('content'), await page.locator('meta[http-equiv]').getAttribute('content'));
  assert.equal(await view('script[src],link[rel=stylesheet]').count(), 0);
  assert.match(await view('#notice').innerText(), /bản xem lại từ dữ liệu XML.*không phải bản thể hiện chính thức.*chỉ đối chiếu nội dung với chữ ký số.*không xác nhận hóa đơn hợp lệ/);
  await viewer.screenshot({ path: join(out, 'xem-mo.png'), fullPage: true });
});
await test('Xem 02 XML và ZIP lồng, đổi hóa đơn, báo trùng và báo lỗi', async () => {
  await upload([F('hộp.zip', zip([['tháng 12/a.xml', invoice({ no: '0001' })], ['hỏng.xml', '<a>'],
    ['con.zip', zip([['b.xml', invoice({ no: 2, total: 1 })]])]])), F('bản sao.xml', invoice({ no: '0001' }))]);
  assert.equal(await view('#list option').count(), 2);
  assert.match(await view('#exceptions').innerText(), /1 mục không đọc được.*1 bản trùng/);
  assert.match(await view('#current').innerText(), /0001/);
  assert.equal(await view('#current .goods tbody tr').count(), 2);
  assert.equal(await view('#current .rates tbody tr').count(), 2);
  assert.match(await view('#current .parties').innerText(), /Công ty Giả Định A[\s\S]*Công ty Giả Định B/);
  assert.match(await view('article footer').innerText(), /00A1B2C3D4E5F60718293A4B5C6D7E8F90[\s\S]*tháng 12\/a.xml/);
  assert.equal(await view('dd.grand').innerText(), '1.370.000 VND');
  await view('#next').click();
  assert.match(await view('#current .warnings').innerText(), /khác tổng thanh toán/);
  assert.ok(await view('#next').isDisabled());
  await view('#prev').click();
  assert.ok(await view('#prev').isDisabled());
  await view('#list').selectOption({ index: 1 });
  assert.equal(await view('dd.grand').innerText(), '1 VND');
});
await test('Xem 03 dữ liệu giả chứa HTML, SVG và script chỉ hiện dạng chữ', async () => {
  const s = '<img src=x onerror="window.injected=1"><svg onload="window.injected=2"></svg><script>window.injected=3</script>';
  const dangerous = invoice({ name: s, lines: [{ q: 1, p: 700, r: '8%', n: s }], code: x(s) });
  await upload([F('thử.xml', dangerous), F('test.zip', zip([['<b>file</b>.xml', invoice({ no: 2 })]]))]);
  assert.ok((await view('#current .parties').textContent()).includes(s));
  assert.ok((await view('#current .goods').textContent()).includes(s));
  assert.ok((await view('#current .warnings').textContent()).includes('<img'));
  assert.equal(await view('#current :is(img,svg,script),#list b').count(), 0);
  assert.equal(await viewer.evaluate(() => window.injected), undefined);
  await view('#next').click();
  assert.ok((await view('article footer').textContent()).includes('<b>file</b>'));
  assert.equal(await view('article b').count(), 0);
});
await test('Xem 04 tệp lỗi hoặc không có hóa đơn phải xóa kết quả cũ', async () => {
  await upload([F('sai.xml', '<a/>')]);
  assert.ok(await view('#controls').isHidden());
  assert.equal(await view('article').count(), 0);
  assert.match(await view('#messages').innerText(), /DLHDon/);
});
await test('Xem 05 điện thoại 390px, sáng tối, thuế đặc biệt, chiết khấu và ngoại tệ', async () => {
  await viewer.setViewportSize({ width: 390, height: 844 });
  await upload(examples);
  assert.ok(await fits());
  assert.match(await view('.goods').innerText(), /Chiết khấu[\s\S]*Khuyến mại[\s\S]*Ghi chú/);
  assert.match(await view('.rates').innerText(), /KCT[\s\S]*KKKNT/);
  await viewer.screenshot({ path: join(out, 'xem-dien-thoai.png'), fullPage: true });
  await viewer.emulateMedia({ colorScheme: 'dark' });
  await view('#list').selectOption({ index: 2 });
  assert.equal(await view('dd.grand').innerText(), '50,05 USD');
  assert.match(await view('article footer').innerText(), /25.400/);
  assert.ok(await fits());
  await viewer.screenshot({ path: join(out, 'xem-toi.png'), fullPage: true });
});
await test('Xem 06 khi in từ giao diện tối, nền trắng và tiêu đề bảng lặp', async () => {
  await viewer.emulateMedia({ media: 'print', colorScheme: 'dark' });
  const css = await viewer.evaluate(() => ['body', 'article', 'thead', '.print-notice', '.screen'].map((s) => {
    const st = getComputedStyle(document.querySelector(s)); return [st.backgroundColor, st.display];
  }));
  assert.equal(css[0][0], 'rgb(255, 255, 255)'); assert.equal(css[1][0], css[0][0]);
  assert.equal(css[2][1], 'table-header-group'); assert.notEqual(css[3][1], 'none'); assert.equal(css[4][1], 'none');
  assert.equal(await view('.print-notice').innerText(), await view('#notice').textContent());
  await viewer.emulateMedia({ media: null, colorScheme: 'dark' });
});
await test('Xem 07 in riêng và in cả lô, một hóa đơn mỗi trang A4', async () => {
  const sample = (file) => F(file, readFileSync(join(root, 'mau-thu', file)));
  await upload([sample('01-binh-thuong.xml'), sample('02-cong-sai-tong.xml'), examples.find((f) => f.name.startsWith('05-'))]);
  await view('#next').click();
  await view('#printOne').click();
  assert.equal(await viewer.evaluate(() => window.printCalls.at(-1)), 'one');
  assert.match(await view('.identity').innerText(), /102/);
  assert.equal(await pdf('xem-rieng'), 1);
  await view('#printAll').click();
  await viewer.waitForFunction(() => window.printCalls.at(-1) === 'all');
  assert.equal(await view('#batch article').count(), 3);
  assert.equal(await pdf('xem-ca-lo'), 3);
  await viewer.waitForFunction(() => !document.querySelector('#batch article'));
  assert.match(await view('.identity').innerText(), /102/);
  await view('#printOne').click();
  assert.equal(await viewer.evaluate(() => window.printCalls.join()), 'one,all,one');
});
await test('Xem 08 bảng dài, tên hàng dài, giữ đủ dòng và phân trang A4', async () => {
  await viewer.emulateMedia({ media: null, colorScheme: 'light' });
  const lines = Array.from({ length: 86 }, (_, k) => ({
    n: 'Mục ' + (k + 1) + ' · ' + (k % 11 === 0 ? 'Bộ hồ sơ đóng quyển kèm phụ lục, mã ' + 'ABC123'.repeat(12) : 'Giấy in A4'),
    q: k + 1, p: 25000, r: k % 2 ? '10%' : '8%',
  }));
  await upload([F('dài.xml', invoice({ no: '0042', sell: '9900000016', buy: '9900000030', name: 'Công ty Mẫu Văn Phòng Phẩm', lines }))]);
  assert.ok(await fits());
  await viewer.setViewportSize({ width: 1200, height: 900 });
  assert.equal(await view('.goods tbody tr').count(), 86);
  assert.ok(await pdf('xem-nhieu-trang') >= 3);
  await upload([examples.find((f) => f.name.startsWith('05-'))]);
  await viewer.screenshot({ path: join(out, 'xem-sang.png'), fullPage: true });
});
await test('Xem 09 lô 300 hóa đơn, chỉ dựng bản đang xem, chuẩn bị in không khóa trang', async () => {
  const z = zip(Array.from({ length: 300 }, (_, k) => [k + '.xml', invoice({ no: k + 1, sell: '9900000016', buy: '9900000030' })]));
  const start = Date.now();
  await upload([F('300.zip', z)]);
  assert.equal(await view('#list option').count(), 300);
  assert.equal(await view('article').count(), 1);
  await view('#list').selectOption({ index: 299 });
  assert.match(await view('.identity').innerText(), /Số 300/);
  await view('#printAll').click();
  await viewer.waitForFunction(() => window.printCalls.at(-1) === 'all', null, { timeout: 10000 });
  assert.equal(await view('#batch article').count(), 300);
  const seconds = (Date.now() - start) / 1000;
  console.log('  Xem 300 hóa đơn và chuẩn bị in: ' + seconds.toFixed(2) + ' giây');
  assert.ok(seconds < 10);
  assert.equal(await pdf('xem-300'), 300);
  await viewer.waitForFunction(() => !document.querySelector('#batch article'));
  await view('#prev').click();
  assert.match(await view('.identity').innerText(), /Số 299/);
  console.log('  Đã xuất 300 trang A4, tổng thời gian: ' + ((Date.now() - start) / 1000).toFixed(2) + ' giây');
});
await test('Xem 10 không lỗi trang, không gửi tệp qua mạng', async () => {
  assert.deepEqual(viewErrors, []); assert.deepEqual(viewNetwork, []);
  assert.ok(await viewer.evaluate(() => fetch('https://example.com/').then(() => false, () => true)));
  assert.deepEqual(viewNetwork, []);
});
await test('trình duyệt quá cũ: báo rõ và khóa nút ở trang gộp, trang xem', async () => {
  const old = { none: () => { delete window.DecompressionStream; },
    gzip: () => { const D = window.DecompressionStream; window.DecompressionStream = function (f) { if (f === 'deflate-raw') throw new TypeError('Unsupported'); return new D(f); }; },
    regexp: () => { const R = window.RegExp; window.RegExp = function (s, f) { if (/\(\?<!/.test(s)) throw new SyntaxError('invalid group'); return new R(s, f); }; } };
  for (const file of ['index.html', 'xem-hoa-don.html']) for (const kind of ['none', 'gzip', 'regexp', 'syntax', 'new']) {
    const c = await browser.newContext(), p = await c.newPage();
    if (old[kind]) await p.addInitScript(old[kind]);
    let html = readFileSync(join(root, 'docs', file), 'utf8');
    // Bản cũ thật không đọc được cú pháp mới: làm hỏng hai khối mã chính, chỉ khối kiểm tra đứng đầu còn chạy.
    if (kind === 'syntax') { let k = 0; html = html.replace(/<script>/g, (tag) => (k++ ? tag + 'var = ;' : tag)); assert.equal(k, 3); }
    if (kind === 'syntax') await p.addInitScript(old.none);
    p.setDefaultTimeout(5000);
    await p.goto('about:blank'); // để hàm giả lập chạy trước trang
    await p.setContent(html);
    const box = p.locator('#quaCu');
    if (kind === 'new') { assert.equal(await box.count(), 0); assert.equal(await p.evaluate(() => window.QUA_CU), undefined); }
    else {
      assert.match(await box.innerText(), /quá cũ.*103.*113.*16\.4/, file + ' ' + kind);
      assert.equal(await p.locator('button:enabled, input:enabled, select:enabled').count(), 0, file + ' ' + kind);
    }
    await c.close();
  }
});
await browser.close();
console.log(`${pass} đạt, ${fail} trượt`);
process.exit(fail ? 1 : 0);
