// Kiểm phần đối chiếu chữ ký số trên Edge thật, mở đúng bản HTML sẽ đưa lên web.
// Chạy: PLAYWRIGHT=<thư mục chứa node_modules/playwright-core> node tests/chu-ky.mjs [thư mục xuất]
// Mẫu trong fixtures/chu-ky là dữ liệu giả, chứng thư tự tạo, ký bằng libxmlsec1 và .NET SignedXml (tên bắt đầu bằng net).
import { createRequire } from 'node:module';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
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
  assert.equal(await page.locator('#proof').innerText(), 'Đối chiếu chữ ký số (thử nghiệm): 1 khớp · 1 KHÔNG khớp · 1 không kiểm được. Khớp chưa có nghĩa là hóa đơn thật.');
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
// ---- CL1: file tự ký ngay lúc chạy. Khóa và chứng thư giả tạo trong bộ nhớ, không lưu vào đâu. ----
const NS = 'http://www.w3.org/2000/09/xmldsig#', C10 = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315', SHA = 'http://www.w3.org/2001/04/xmlenc#sha256';
const der = (tag, ...list) => { const b = Buffer.concat(list.map((x) => Buffer.from(x))), n = b.length; return Buffer.concat([Buffer.from(n < 128 ? [tag, n] : n < 256 ? [tag, 0x81, n] : [tag, 0x82, n >> 8, n & 255]), b]); };
function signerOf(uid, cn) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const alg = der(0x30, der(6, [42, 134, 72, 134, 247, 13, 1, 1, 11]), [5, 0]), part = (id, v) => der(0x31, der(0x30, der(6, id), der(12, v)));
  const name = der(0x30, ...(uid ? [part([9, 146, 38, 137, 147, 242, 44, 100, 1, 1], uid)] : []), part([85, 4, 3], cn));
  const body = der(0x30, der(0xa0, der(2, [2])), der(2, [1]), alg, name, der(0x30, der(23, '250101000000Z'), der(23, '300101000000Z')), name, publicKey.export({ type: 'spki', format: 'der' }));
  return { key: privateKey, cert: der(0x30, body, alg, der(3, [0, 0])).toString('base64') }; // ky.js chỉ đọc chứng thư, không kiểm người cấp
}
const digest = (s) => createHash('sha256').update(s).digest('base64');
// refs: [URI, dạng chuẩn của phần được ký]. Viết sẵn ở dạng chuẩn nên không cần bộ chuẩn hóa nào khác.
function seal(who, refs, object = '') {
  const info = `<ds:SignedInfo><ds:CanonicalizationMethod Algorithm="${C10}"></ds:CanonicalizationMethod><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></ds:SignatureMethod>${refs.map(([uri, s]) => `<ds:Reference URI="${uri}"><ds:Transforms><ds:Transform Algorithm="${NS}enveloped-signature"></ds:Transform></ds:Transforms><ds:DigestMethod Algorithm="${SHA}"></ds:DigestMethod><ds:DigestValue>${digest(s)}</ds:DigestValue></ds:Reference>`).join('')}</ds:SignedInfo>`;
  const value = sign('sha256', Buffer.from(info.replace('<ds:SignedInfo>', `<ds:SignedInfo xmlns:ds="${NS}">`)), who.key).toString('base64');
  return `<ds:Signature xmlns:ds="${NS}">${info}<ds:SignatureValue>${value}</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${who.cert}</ds:X509Certificate></ds:X509Data></ds:KeyInfo>${object}</ds:Signature>`;
}
const seller = signerOf('MST:9900000016', 'Công ty Thử Một'), other = signerOf('MST:9900000030', 'Công ty Thử Hai'), office = signerOf('', 'Cơ quan thuế giả');
const data = (nl = '', t = '', d = 0) => ['<DLHDon Id="d">', [1, '<TTChung>'], [2, '<KHMSHDon>1</KHMSHDon>'], [2, '<KHHDon>C26TAA</KHHDon>'], [2, '<SHDon>7</SHDon>'], [2, '<NLap>2026-12-01</NLap>'], [2, '<DVTTe>VND</DVTTe>'], [1, '</TTChung>'], [1, '<NDHDon>'], [2, '<NBan>'], [3, '<Ten>Công ty Thử Một</Ten>'], [3, '<MST>9900000016</MST>'], [3, '<DChi></DChi>'], [2, '</NBan>'],
  [2, '<TToan>'], [3, '<TgTCThue>100000</TgTCThue>'], [3, '<TgTThue>10000</TgTThue>'], [3, '<TgTTTBSo>110000</TgTTTBSo>'], [2, '</TToan>'], [1, '</NDHDon>'], [0, '</DLHDon>']].map((x) => (typeof x === 'string' ? x : nl + t.repeat(d + x[0]) + x[1])).join('');
const bill = (dl, s, extra = '') => `<HDon>${dl}${extra}<DSCKS><NBan>${s}</NBan></DSCKS></HDon>`;
const props = (time) => { const s = `<ds:SignatureProperties Id="p"><ds:SignatureProperty Target="#s"><SigningTime>${time}</SigningTime></ds:SignatureProperty></ds:SignatureProperties>`; return [['#p', s.replace(' Id=', ` xmlns:ds="${NS}" Id=`)], `<ds:Object>${s}</ds:Object>`]; };
const [timeRef, timeObj] = props('2026-12-01T09:00:00'), signed = seal(seller, [['#d', data()], timeRef], timeObj);
await test('CL1 01 bọc file vào thẻ ngoài có khai báo riêng: không báo oan', async () => {
  assert.deepEqual(await states(bill(data(), signed)), ['khop khop']);
  for (const [a, b] of [['<TDiep xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><DLieu>', '</DLieu></TDiep>'], ['<n:Goi xmlns:n="urn:nha-cung-cap">', '</n:Goi>'], ['<G xmlns:a="urn:a"><n:Goi xmlns:n="urn:n">', '</n:Goi></G>']]) {
    assert.deepEqual(await states(a + bill(data(), signed) + b), ['khong khong'], a);
    assert.match(await why(a + bill(data(), signed) + b), /vẫn như lúc ký, chỉ khác khai báo ở thẻ ngoài/);
    assert.deepEqual(await states(a + bill(data().replace('110000', '910000'), signed) + b), ['sai sai'], a);
  }
});
await test('CL1 02 ký lúc file đang dàn trang rồi bị gỡ hoặc đổi kiểu dàn trang: không báo oan', async () => {
  for (const [nl, t, d] of [['\n', '  ', 1], ['&#xD;\n', '  ', 1], ['\n', '\t', 1], ['\n', '    ', 3]]) {
    const s = seal(seller, [['#d', data(nl, t, d)]]);
    assert.deepEqual(await states(bill(data(nl, t, d), s)), ['khop khop']);
    for (const now of [data(), data('\n', '\t', 2)]) {
      assert.deepEqual(await states(bill(now, s)), ['khong khong'], JSON.stringify([nl, t, d]));
      assert.deepEqual(await states(bill(now.replace('<SHDon>7', '<SHDon>8'), s)), ['sai sai']);
    }
  }
});
await test('CL1 03 thêm mã QR sau khi ký cả file: không báo oan', async () => {
  const s = seal(seller, [['', bill(data(), '')]]);
  assert.deepEqual(await states(bill(data(), s)), ['khop khop']);
  assert.deepEqual(await states(bill(data(), s, '<DLQRCode>0002</DLQRCode>')), ['khong khong']);
});
await test('CL1 04 mã cơ quan thuế, biên lai, thời điểm ký không được chữ ký phủ thì phải nói ra', async () => {
  const code = (v, id) => `<MCCQT${id ? ' Id="m"' : ''}>${v}</MCCQT>`, real = code('00AB', 1);
  const cq = (refs) => bill(data(), signed, real).replace('</NBan></DSCKS>', '</NBan><CQT>' + seal(office, refs) + '</CQT></DSCKS>');
  const full = cq([['#d', data()], ['#m', real]]), part = cq([['#d', data()]]);
  const get = async (x) => { const [r] = await check(x); return [r.state, r.code, r.receipts, r.signatures[0].time.signed]; };
  assert.deepEqual(await get(full), ['khop', true, true, true]);
  assert.deepEqual(await get(part), ['khop', false, true, true]);
  assert.deepEqual(await get(full.replace('<MCCQT', code('00GIA') + '<MCCQT')), ['khop', false, true, true]);
  assert.deepEqual(await get(full.replace('<DSCKS>', '<DLBLai><DLBLTPhi><NDBLai><TTPhi>7000</TTPhi></NDBLai></DLBLTPhi></DLBLai><DSCKS>')), ['khop', true, false, true]);
  const fake = '<ds:Object><SigningTime>2025-06-01T00:00:00</SigningTime></ds:Object>';
  const [early] = await check(bill(data(), signed.replace('<ds:Object>', fake + '<ds:Object>'))); assert.match(early.signatures[0].time.raw, /^2026-12-01/);
  assert.equal((await get(bill(data(), seal(seller, [['#d', data()]], fake))))[3], false);
});
await test('CL1 05 bản thật giấu trong chữ ký, thiếu chữ ký người bán: không nói gì có lợi cho dữ liệu đang hiện', async () => {
  const evil = data().replace(' Id="d"', '').replace('110000', '910000');
  const hidden = bill(evil, signed.replace('</ds:Signature>', '<ds:Object>' + data() + '</ds:Object></ds:Signature>'));
  assert.equal((await check(hidden))[0].signatures[0].why.join(), 'Chữ ký này không phủ phần dữ liệu hóa đơn');
  assert.deepEqual(await states(bill(data(), signed).replace(/NBan>(?=<ds:S|<\/DSCKS)/g, 'CCKSKhac>')), ['khong khop']);
});
await test('CL1 06 số định danh cá nhân và mã số thuế là hai loại số, không báo KHÁC', async () => {
  const cmp = (a, b) => page.evaluate(([x, y]) => HoaDonKy.compareTax({ tax: x }, y), [a, b]);
  assert.deepEqual([await cmp(['099000000016'], '9900000016'), await cmp(['9900000016'], '099000000016'), await cmp(['099000000016'], '099000000017'), await cmp(['099000000016', '9900000030'], '9900000016')], ['thieu', 'thieu', 'khac', 'khac']);
});
await test('CL1 07 chữ trên trang không để hiểu nhầm khớp là hóa đơn thật', async () => {
  const cqt = bill(data(), seal(other, [['#d', data()]], '<ds:Object><SigningTime>2025-06-01T00:00:00</SigningTime></ds:Object>'), '<MCCQT>00GIA</MCCQT>').replace('</NBan></DSCKS>', '</NBan><CQT>' + seal(office, [['#d', data()]]) + '</CQT></DSCKS>');
  await page.setInputFiles('#pick', [F('lạ.xml', cqt), F('sửa.xml', bill(data().replace('110000', '910000'), signed))]);
  await page.waitForFunction(() => !document.querySelector('#proof').hidden && /2 hóa đơn/.test(document.querySelector('#status').textContent));
  assert.equal(await page.innerText('#proof'), 'Đối chiếu chữ ký số (thử nghiệm): 1 khớp (1 có chứng thư ghi mã số thuế khác người bán) · 1 KHÔNG khớp · 0 không kiểm được. Khớp chưa có nghĩa là hóa đơn thật.');
  const texts = await page.locator('#list option').evaluateAll((o) => o.map((x) => x.textContent)), at = texts.findIndex((t) => t.includes('lạ.xml'));
  await page.selectOption('#list', { index: at });
  const a = await page.innerText('.signs');
  for (const t of [/khớp chưa có nghĩa là hóa đơn thật/, /Mã cơ quan thuế chưa được kiểm/, /chưa xác nhận được chứng thư này đúng là của cơ quan thuế/, /không được chữ ký bảo vệ/, /KHÁC mã số thuế người bán/]) assert.match(a, t);
  await page.selectOption('#list', { index: 1 - at });
  assert.match(await page.innerText('.signs'), /chưa có nghĩa là người bán làm sai/);
});
await test('Ký 12 không lỗi trang, không gọi mạng', async () => { assert.deepEqual(errors, []); assert.deepEqual(network, []); });
await browser.close();
console.log(`${pass} đạt, ${fail} trượt`);
process.exit(fail ? 1 : 0);
