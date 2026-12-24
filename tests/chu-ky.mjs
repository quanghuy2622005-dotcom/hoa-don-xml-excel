// Kiểm phần đối chiếu chữ ký số trên Edge thật, mở đúng bản HTML sẽ đưa lên web.
// Chạy: PLAYWRIGHT=<thư mục chứa node_modules/playwright-core> node tests/chu-ky.mjs [thư mục xuất]
// Mẫu trong fixtures/chu-ky là dữ liệu giả, chứng thư tự tạo, ký bằng libxmlsec1 và .NET SignedXml (tên bắt đầu bằng net).
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = resolve(process.argv[2] || join(root, 'tests', 'out'));
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(join(resolve(process.env.PLAYWRIGHT || root), 'x.js'))('playwright-core');
const samples = join(root, 'tests', 'fixtures', 'chu-ky');
// Luôn đưa về LF như trong kho git, dù máy đang mở file bằng CR LF.
const load = (n) => readFileSync(join(samples, n + '.xml'), 'utf8').replace(/\r\n/g, '\n');
const F = (name, body) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });
const swap = (s, a, b) => { assert.ok(s.includes(a), 'mẫu thiếu ' + a); return s.replace(a, () => b); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [], network = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('request', (r) => { if (!r.url().startsWith('file:')) network.push(r.url()); });
await page.goto(pathToFileURL(join(root, 'docs', 'xem-hoa-don.html')).href);

const check = (xml) => page.evaluate(async (b) => {
  const r = HoaDon.parseInvoices(HoaDon.decodeXml(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))), 'thử.xml');
  const all = [];
  for (const i of r.invoices) all.push(await HoaDonKy.check(i.dl));
  return all;
}, Buffer.from(xml).toString('base64'));
const states = async (xml) => (await check(xml)).map((r) => [r.state, ...r.signatures.map((s) => s.state)].join(' '));
const why = async (xml) => (await check(xml)).map((r) => r.signatures.map((s) => s.why.join('; ')).join(' | ')).join(' || ');
let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('TRƯỢT ' + name + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); } }

await test('Ký 01 file đúng phải khớp: XMLDSig, XAdES, RSA-PSS, ba chữ ký, .NET, thẻ bọc ngoài, xml:lang', async () => {
  for (const n of ['dsig', 'xades', 'phong-bi', 'ca-file', 'net']) assert.deepEqual(await states(load(n)), ['khop khop'], n);
  assert.deepEqual(await states(load('ba-chu-ky')), ['khop khop khop khop']);
  assert.deepEqual(await states(load('hai-hoa-don')), ['khop khop', 'khop khop']);
});
await test('Ký 02 đổi BOM, UTF-16, CR LF, cách viết ký tự, nháy và thứ tự thuộc tính không làm hỏng chữ ký', async () => {
  const s = load('xades');
  assert.deepEqual(await states('\uFEFF' + s), ['khop khop']);
  assert.deepEqual(await states(Buffer.from('\uFEFF' + s.replace(/encoding=['"]UTF-8['"]/, 'encoding="UTF-16"'), 'utf16le')), ['khop khop']);
  // Git có thể đổi LF và CR LF: mọi mẫu phải cho cùng kết quả ở cả hai bản.
  const names = readdirSync(samples).filter((n) => n.endsWith('.xml'));
  assert.equal(names.length, 11);
  for (const n of names) {
    const lf = load(n.slice(0, -4)), crlf = lf.replace(/\n/g, '\r\n');
    assert.ok(lf !== crlf || !lf.includes('\n'), n);
    assert.deepEqual(await check(crlf), await check(lf), n);
  }
  assert.deepEqual(await states(swap(s, 'Công ty Mẫu A', 'Công ty M&#7851;u &#x41;')), ['khop khop']);
  assert.deepEqual(await states(swap(swap(s, 'Id="data"', "Id  = 'data' "), '<DChi/>', '<DChi></DChi>')), ['khop khop']);
  assert.deepEqual(await states(swap(s, '<TToan>', '<TToan><!-- ghi chú không thuộc phần được ký -->')), ['khop khop']);
});
await test('Ký 03 sửa một ký tự phải báo không khớp', async () => {
  for (const n of ['dsig', 'xades', 'phong-bi']) {
    for (const [a, b] of [['1100000<', '1100001<'], ['Công ty Mẫu A', 'Công ty Mẩu A'], ['9900000030', '9900000031'], ['Hóa đơn giá trị', 'Hóa đơn  giá trị'], ['</TToan>', '<X/></TToan>'], ['Id="data"', 'Id="data" x="1"']]) {
      assert.deepEqual(await states(swap(load(n), a, b)), ['sai sai'], n + ' ' + a);
    }
  }
  assert.match(await why(swap(load('xades'), '1100000<', '1100001<')), /^Phần không khớp: dữ liệu hóa đơn$/);
  assert.deepEqual(await states(swap(load('ba-chu-ky'), '1100000<', '1100001<')), ['sai sai sai sai']);
  assert.deepEqual(await states(swap(load('hai-hoa-don'), '1100000<', '1100001<')), ['sai sai', 'khop khop']);
});
await test('Ký 04 sửa thời điểm ký hoặc mã cơ quan thuế: chỉ rõ phần không khớp', async () => {
  const s = swap(load('xades'), 'T09:00:00', 'T09:00:01');
  assert.deepEqual(await states(s), ['sai sai']);
  assert.match(await why(s), /thông tin và thời điểm ký; Riêng dữ liệu hóa đơn vẫn khớp/);
  const t = swap(load('ba-chu-ky'), '00A1B2', '00A1B3');
  assert.deepEqual(await states(t), ['sai khop khop sai']); assert.match(await why(t), /mã cơ quan thuế/);
});
await test('Ký 05 sửa nội dung rồi tính lại mã băm vẫn bị phát hiện', async () => {
  const s = load('dsig').replace(/\r/g, ''), old = s.slice(s.indexOf('<DLHDon'), s.indexOf('</DLHDon>') + 9);
  const digest = (x) => createHash('sha256').update(x).digest('base64');
  const plain = old.replace('<DChi/>', '<DChi></DChi>').replace(/"(?=[^<>]*<)/g, '"');
  assert.ok(s.includes(digest(plain)), 'mẫu phải ở sẵn dạng chuẩn hóa');
  const forged = plain.replace('1100000<', '9100000<');
  const x = swap(swap(s, old, forged), digest(plain), digest(forged));
  assert.deepEqual(await states(x), ['sai sai']); assert.match(await why(x), /không khớp với khóa trong chứng thư/);
});
await test('Ký 06 file bị dàn trang, bọc ngoài hoặc đổi khai báo thẻ ngoài: không báo bị sửa', async () => {
  for (const n of ['net-luu-lai', 'net-boc-ngoai', 'net-xml-lang']) assert.deepEqual(await states(load(n)), ['khong khong'], n);
  assert.match(await why(load('net-luu-lai')), /vẫn như lúc ký, chỉ khác khoảng trắng dàn trang/);
  const s = load('dsig');
  assert.deepEqual(await states(s.replace(/></g, '>\n <')), ['khong khong']);
  assert.deepEqual(await states(swap(s, '<HDon>', '<HDon xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">')), ['khong khong']);
  // Dàn trang mà có sửa số thì vẫn là không khớp.
  assert.deepEqual(await states(swap(load('net-luu-lai'), '1100000<', '1100001<')), ['sai sai']);
});
await test('Ký 07 ký cả file có mã cơ quan thuế: đúng thì khớp, lệch thì không kết luận', async () => {
  assert.deepEqual(await states(swap(load('ca-file'), '1100000<', '1100001<')), ['khong khong']);
});
await test('Ký 08 tráo phần được ký, trùng định danh hoặc không phủ hóa đơn: không bao giờ báo khớp', async () => {
  const s = load('dsig'), signed = s.slice(s.indexOf('<DLHDon'), s.indexOf('</DLHDon>') + 9), fake = signed.replace('1100000<', '9100000<');
  // Hóa đơn giả đứng ngoài, bản thật giấu trong file.
  assert.equal((await states(swap(s, signed, fake.replace('Id="data"', 'Id="khac"') + '<An>' + signed + '</An>')))[0], 'khong khong');
  assert.equal((await states(swap(s, signed, fake + '<An>' + signed + '</An>')))[0], 'khong khong');
  assert.deepEqual(await states(swap(s, 'Id="data"', 'Id="khac"')), ['khong khong']);
});
await test('Ký 09 thiếu hoặc chưa hỗ trợ thì nêu lý do, không báo không khớp', async () => {
  const s = swap(load('dsig'), '1100000<', '1100001<'); // nội dung đã sửa, nhưng không đủ căn cứ để kết luận
  for (const [a, b, reason] of [
    [/<X509Certificate>[^<]*<\/X509Certificate>/, '', /không kèm chứng thư/], [/(<X509Certificate>)[^<]*/, '$1REVNTw==', /không đọc được/],
    [/(<SignatureValue>)[^<]*/, '$1', /trống hoặc hỏng/], [/(<SignatureValue>)[^<]*/, '$1REVNTw==', /Độ dài chữ ký/],
    [/xmldsig-more#rsa-sha256/, 'xmldsig-more#ecdsa-sha256', /thuật toán chữ ký chưa hỗ trợ: ecdsa-sha256/i],
    [/REC-xml-c14n-20010315/, 'la', /chuẩn hóa XML chưa hỗ trợ/], [/<Signature [\s\S]*<\/Signature>/, '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"/>', /trống/],
  ]) {
    const x = s.replace(a, b); assert.notEqual(x, s, String(a));
    assert.deepEqual(await states(x), ['khong khong'], String(a)); assert.match(await why(x), reason);
  }
  // Chữ ký thật dùng phép biến đổi XPath, công cụ chưa hỗ trợ.
  for (const x of [load('xpath'), swap(load('xpath'), '1100000<', '1100001<')]) {
    assert.deepEqual(await states(x), ['khong khong']); assert.match(await why(x), /Phép biến đổi dữ liệu chưa hỗ trợ: REC-xpath/);
  }
  const none = await check(s.replace(/<Signature [\s\S]*<\/Signature>/, ''));
  assert.deepEqual([none[0].state, none[0].seller, none[0].signatures.length], ['khong', false, 0]);
});
await test('Ký 10 đọc tên, MST, thời hạn trong chứng thư và so MST', async () => {
  const [r] = await check(load('ba-chu-ky')), [ban, mua, cqt] = r.signatures;
  assert.deepEqual([ban.cert.name, ban.cert.tax, ban.who, ban.inTerm], ['Công ty Mẫu A', ['9900000016'], 'Người bán', true]);
  assert.deepEqual([mua.who, mua.cert.tax, cqt.who, cqt.cert.tax], ['Người mua', ['9900000030'], 'Cơ quan thuế', []]);
  assert.equal(new Date(ban.cert.from).toISOString().slice(0, 10), '2025-01-01');
  assert.deepEqual(await page.evaluate(() => [['9900000016', '9900000016'], ['9900000016', '9900000016-001'], ['9900000016', '9900000030'], ['012345678901', '012345678902'], ['', '9900000016']]
    .map(([c, t]) => HoaDonKy.compareTax({ tax: c ? [c] : [] }, t))), ['giong', 'nhanh', 'khac', 'khac', 'thieu']);
});
await test('Ký 11 giao diện: đếm cả lô, đánh dấu trong danh sách, không nói hóa đơn hợp lệ', async () => {
  const bad = swap(swap(load('xades'), '<SHDon>1<', '<SHDon>77<'), 'Công ty Mẫu A', '&lt;img src=x onerror=alert(1)&gt;');
  await page.setInputFiles('#pick', [F('dung.xml', load('ba-chu-ky')), F('sua.xml', bad), F('luu-lai.xml', load('net-luu-lai'))]);
  await page.waitForSelector('#proof:not([hidden])');
  assert.equal(await page.locator('#proof').innerText(), 'Đối chiếu chữ ký số (thử nghiệm): 1 khớp · 1 KHÔNG khớp · 1 không kiểm được.');
  assert.deepEqual(await page.locator('#list option').evaluateAll((o) => o.map((x) => x.textContent.includes('KHÔNG khớp chữ ký'))), [false, false, true]);
  const box = page.locator('#current .signs');
  assert.match(await box.innerText(), /Người bán · Nội dung khớp chữ ký[\s\S]*trùng mã số thuế người bán[\s\S]*01\/01\/2025 đến 01\/01\/2028[\s\S]*Người mua[\s\S]*Cơ quan thuế[\s\S]*Chưa kiểm chứng thư là thật hay giả/);
  assert.doesNotMatch(await box.innerText(), /hợp lệ|Mã cơ quan thuế chưa được kiểm/);
  await page.screenshot({ path: join(out, 'ky-dung.png'), fullPage: true });
  await page.locator('#list').selectOption({ index: 2 });
  assert.match(await box.innerText(), /Nội dung KHÔNG khớp chữ ký[\s\S]*xin lại file gốc/);
  assert.equal(await page.locator('#current .signs img').count(), 0);
  await page.screenshot({ path: join(out, 'ky-sai.png'), fullPage: true });
  await page.click('#prev');
  assert.match(await box.innerText(), /Không kiểm được[\s\S]*vẫn như lúc ký/);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tràn ngang trên điện thoại');
  await page.screenshot({ path: join(out, 'ky-dien-thoai.png'), fullPage: true });
});
await test('Ký 12 không lỗi trang, không gọi mạng', async () => { assert.deepEqual(errors, []); assert.deepEqual(network, []); });
await browser.close();
console.log(`${pass} đạt, ${fail} trượt`);
process.exit(fail ? 1 : 0);
