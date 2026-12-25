// Kiểm thử trang đối chiếu trong Edge, dữ liệu giả hoàn toàn.
// Chạy: PLAYWRIGHT=<thư mục chứa node_modules/playwright-core> node tests/doi-chieu.mjs [thư mục có bộ lớn do tests/doi_chieu.py tạo]
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const big = process.argv[2] && resolve(process.argv[2]);
const { chromium } = createRequire(join(resolve(process.env.PLAYWRIGHT || root), 'x.js'))('playwright-core');
const A = '0199999991', B = '0399999999', C = '0198888872';
const xml = (o = {}) => {
  const c = { no: 1, sell: A, buy: B, serial: 'C26TAA', form: '1', cur: 'VND', date: '2026-12-01', net: 1000000, tax: 100000, total: 1100000, rel: '', extra: '', ...o };
  const tag = (n, v) => (v === null ? '' : `<${n}>${v}</${n}>`);
  return `<?xml version="1.0" encoding="UTF-8"?><HDon><DLHDon><TTChung><KHMSHDon>${c.form}</KHMSHDon><KHHDon>${c.serial}</KHHDon><SHDon>${c.no}</SHDon><NLap>${c.date}</NLap><DVTTe>${c.cur}</DVTTe>${c.rel}</TTChung><NDHDon><NBan><Ten>Công ty Giả</Ten><MST>${c.sell}</MST></NBan><NMua><Ten>Bên mua giả</Ten><MST>${c.buy}</MST></NMua><DSHHDVu><HHDVu><TChat>1</TChat><THHDVu>Hàng ${c.extra}</THHDVu><ThTien>${c.net ?? c.total}</ThTien></HHDVu></DSHHDVu><TToan>${tag('TgTCThue', c.net)}${tag('TgTThue', c.tax)}${tag('TgTTTBSo', c.total)}</TToan></NDHDon></DLHDon></HDon>`;
};
const F = (name, body) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });
const X = (...list) => list.map((o, i) => F((o.file || 'hd' + (i + 1)) + '.xml', xml(o)));
const HEAD = 'Số hóa đơn;Mã số thuế;Ký hiệu;Ngày hóa đơn;Tiền chưa thuế;Tiền thuế;Tổng tiền';
const so = (rows, head = HEAD, name = 'so.csv') => F(name, '\uFEFF' + [head, ...rows].join('\r\n'));
const good = `1;${A};C26TAA;01/12/2026;1.000.000;100.000;1.100.000`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
const page = await ctx.newPage();
const problems = [], requests = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
const url = pathToFileURL(process.env.TEST_HTML || join(root, 'docs', 'doi-chieu-so.html')).href;

async function load(left, right, { mode = 'seller', set = {}, press = true } = {}) {
  await page.goto(url);
  await page.selectOption('#mode', mode);
  for (const [id, files] of [['left', left], ['right', right]]) {
    await page.setInputFiles('#' + id, files);
    await page.waitForFunction((k) => { const t = document.querySelector(k + ' .info').textContent; return t && !t.startsWith('Đang'); }, id === 'left' ? '#a' : '#b', { timeout: 60000 });
  }
  for (const [k, v] of Object.entries(set)) await page.locator(`${v.side || '#b'} [data-key=${k}]`).evaluate((el, x) => {
    el.value = el.tagName === 'SELECT' && !Array.from(el.options).some((o) => o.value === x) ? Array.from(el.options).find((o) => o.textContent.endsWith(x)).value : x;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }, v.value ?? v);
  if (press) await page.click('#compare');
}
const NAMES = { ok: 'Khớp', diff: 'Lệch tiền', left: 'Chỉ có ở hóa đơn', right: 'Chỉ có trong sổ', unsure: 'Không chắc', none: 'Không có số hóa đơn', skip: 'Không đem so' };
async function groups() {
  const text = await page.locator('#status').innerText();
  assert.ok(!(await page.locator('#results').isHidden()), text);
  const out = {};
  for (const b of await page.locator('#groups button').all()) { const n = +(await b.innerText()).match(/[\d.]+$/)[0].replace(/\./g, ''); if (n) out[await b.getAttribute('data-group')] = n; }
  return out;
}
async function rows(g) {
  await page.click(`#groups button[data-group=${g}]`);
  return page.locator('#output tbody tr').evaluateAll((l) => l.map((r) => Object.fromEntries(Array.from(r.cells, (c) => [c.dataset.label, c.textContent]))));
}
const run = async (...a) => { await load(...a); return groups(); };

let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('TRƯỢT ' + name + '\n  ' + String(e.message).split('\n').slice(0, 14).join('\n  ')); } }

await test('DC01 khớp, lệch, thiếu mỗi bên, dòng tổng', async () => {
  const g = await run(X({}, { no: 2 }, { no: 3 }), so([good, `2;${A};C26TAA;01/12/2026;1.000.000;90.000;1.090.000`, `9;${A};C26TAA;01/12/2026;5;1;6`, ';;;Tổng cộng;2.000.005;190.001;2.190.006']));
  assert.deepEqual(g, { diff: 1, left: 1, right: 1, none: 1, ok: 1 });
  const d = (await rows('diff'))[0];
  assert.equal(d['Tiền thuế'], 'HĐ 100.000\nSổ 90.000\nLệch 10.000');
  assert.equal(d['Chưa thuế'], '1.000.000'); assert.equal(d['Dòng sổ'], '3'); assert.equal(d['Hóa đơn'], 'hd2.xml');
  assert.match(await page.locator('#audit').innerText(), /Hóa đơn: 3 bản = 1 lệch tiền \+ 1 chỉ có ở hóa đơn \+ 1 khớp\.\s+Sổ: 4 dòng = /);
});
await test('DC02 bỏ số 0 đầu, dấu gạch, khoảng trắng, MST mất số 0', async () => {
  const g = await run(X({ no: '00000012' }, { no: 13, sell: A + '-001' }, { no: '0014' }), so([
    `12;0199 999 991;1C26TAA;01/12/2026;1000000;100000;1100000`, `0013;${A}001;c26taa;2026-12-01;1 000 000;100.000 đ;1.100.000 VNĐ`, `14;199999991;C26TAA;1/12/2026;1000000;100000;1100000`]));
  assert.deepEqual(g, { ok: 3 });
  assert.match((await rows('ok'))[2]['Ghi chú'], /MST thiếu số 0 đầu/);
});
await test('DC03 gộp nhiều dòng sổ rồi mới so, cảnh báo ghi lặp', async () => {
  const g = await run(X({}, { no: 2 }), so([`1;${A};C26TAA;;600.000;60.000;660.000`, `1;${A};C26TAA;;400.000;40.000;440.000`, good.replace('1;', '2;'), good.replace('1;', '2;')]));
  assert.deepEqual(g, { diff: 1, ok: 1 });
  assert.match((await rows('ok'))[0]['Ghi chú'], /Sổ gộp 2 dòng/);
  assert.match((await rows('diff'))[0]['Ghi chú'], /2 dòng sổ đều ghi tổng thanh toán bằng đúng hóa đơn, có thể ghi lặp/);
});
await test('DC04 cùng số cùng MST, khác ký hiệu', async () => {
  const two = X({}, { serial: 'C26TBB', total: 1200000 });
  assert.deepEqual(await run(two, so([good, good.replace('TAA', 'TBB').replace('1.100.000', '1.200.000')])), { ok: 2 });
  assert.deepEqual(await run(X({}), so([good.replace('TAA', 'TBB')])), { unsure: 1 });
  const g = await run(two, so([`1;${A};;01/12/2026;1.000.000;100.000;1.100.000`]));
  assert.deepEqual(g, { unsure: 1 });
  assert.match((await rows('unsure'))[0]['Ghi chú'], /2 hóa đơn cùng số và MST, thiếu ký hiệu/);
});
await test('DC05 thiếu MST không tự ghép, MST khác nhau được gợi ý', async () => {
  const g = await run(X({}, { no: 2 }, { no: 5 }), so([good.replace(A, ''), good.replace('1;', '2;').replace(A, C), good.replace('1;', '77;').replace(A, '')]));
  assert.deepEqual(g, { unsure: 1, left: 2, right: 2 });
  assert.match((await rows('unsure'))[0]['Ghi chú'], /thiếu MST để ghép chắc, tiền bằng nhau/);
  assert.match((await rows('left')).map((r) => r['Ghi chú']).join(), /Gần giống dòng sổ 3: cùng số, cùng tiền, khác MST/);
  assert.match((await rows('right')).map((r) => r['Ghi chú']).join(), /bên kia không có số này/);
});
await test('DC06 gõ sai số hóa đơn được gợi ý', async () => {
  const g = await run(X({ no: 1234 }), so([good.replace('1;', '1243;')]));
  assert.deepEqual(g, { left: 1, right: 1 });
  assert.match((await rows('left'))[0]['Ghi chú'], /Gần giống dòng sổ 2: cùng MST, cùng tiền, khác số/);
  assert.match((await rows('right'))[0]['Ghi chú'], /Gần giống hóa đơn hd1\.xml \(số 1234\)/);
});
await test('DC07 bản trùng, phiếu kho, ngoại tệ, bản gốc bị thay thế không cộng', async () => {
  const rel = '<TTHDLQuan><TCHDon>1</TCHDon><KHMSHDCLQuan>1</KHMSHDCLQuan><KHHDCLQuan>C26TAA</KHHDCLQuan><SHDCLQuan>5</SHDCLQuan></TTHDLQuan>';
  const g = await run(X({}, {}, { no: 3, form: 6 }, { no: 4, cur: 'USD' }, { no: 5 }, { no: 6, rel }), so([good, good.replace('1;', '4;'), good.replace('1;', '5;'), good.replace('1;', '6;')]));
  assert.deepEqual(g, { unsure: 2, skip: 4, ok: 2 });
  assert.match((await rows('unsure')).map((r) => r['Ghi chú']).join(), /Ngoại tệ USD.*Hóa đơn gốc đã bị thay thế/);
  assert.match((await rows('skip')).map((r) => r['Ghi chú']).join(), /Bản trùng của hd1\.xml/);
});
await test('DC08 hai XML cùng số khác nội dung vào Không chắc', async () => {
  assert.deepEqual(await run(X({}, { total: 1100001, extra: 'khác' }), so([good])), { unsure: 1 });
});
await test('DC09 bán ra: so MST người mua, thiếu MST thì ghép theo số và ký hiệu', async () => {
  const g = await run(X({}, { no: 2, buy: '' }, { no: 3, buy: '' }), so([good.replace(A, B), good.replace('1;', '2;').replace(A, ''), good.replace('1;', '3;').replace(A, '').replace('C26TAA', '')]), { mode: 'buyer' });
  assert.deepEqual(g, { unsure: 1, ok: 2 });
  assert.match((await rows('ok')).map((r) => r['Ghi chú']).join(), /Thiếu MST, ghép theo số và ký hiệu/);
  // Cùng dữ liệu ở chiều mua vào thì không được ghép như vậy.
  assert.deepEqual(await run(X({ no: 2, sell: '' }), so([good.replace('1;', '2;').replace(A, '')])), { unsure: 1 });
});
await test('DC10 khác năm và không có ký hiệu thì không coi là khớp', async () => {
  const noSerial = 'Số hóa đơn;MST;Ngày;Tổng tiền';
  assert.deepEqual(await run(X({}), so([`1;${A};01/12/2025;1.100.000`], noSerial)), { unsure: 1 });
  assert.deepEqual(await run(X({}), so([`1;${A};15/12/2026;1.100.000`], noSerial)), { ok: 1 });
  assert.match((await rows('ok'))[0]['Ghi chú'], /Ngày trong sổ khác ngày lập: 15\/12\/2026/);
});
await test('DC11 kiểu số nước ngoài tự nhận, chữ không đọc được không thành 0', async () => {
  assert.deepEqual(await run(X({}), so([`1;${A};C26TAA;01/12/2026;1,000,000;100,000;1,100,000.00`])), { ok: 1 });
  assert.equal(await page.locator('#b [data-key=decimal]').inputValue(), 'en');
  assert.deepEqual(await run(X({}), so([good.replace('100.000', 'một trăm')])), { unsure: 1 });
  assert.match((await rows('unsure'))[0]['Ghi chú'], /tiền thuế không đọc được: một trăm/);
  assert.deepEqual(await run(X({}), so([good.replace(';100.000;', ';;')])), { unsure: 1 });
  assert.match((await rows('unsure'))[0]['Ghi chú'], /Sổ không có tiền thuế/);
});
await test('DC12 hóa đơn bán hàng không tách thuế', async () => {
  const f = X({ form: 2, net: null, tax: null, total: 500000 });
  assert.deepEqual(await run(f, so([`1;${A};C26TAA;01/12/2026;500.000;0;500.000`])), { ok: 1 });
  assert.deepEqual(await run(f, so([`1;${A};C26TAA;01/12/2026;500.000;50.000;500.000`])), { unsure: 1 });
});
await test('DC13 tên có chữ Tổng công ty không bị coi là dòng tổng', async () => {
  const head = 'Diễn giải;Số hóa đơn;MST;Tổng tiền';
  const g = await run(X({}, { no: 2 }), so([`Mua của Tổng công ty Giả;1;${A};1.100.000`, `Tổng công ty Giả;2;;1.100.000`, `Tổng cộng;2;;2.200.000`, `Cộng phát sinh;;;2.200.000`], head));
  assert.deepEqual(g, { unsure: 1, none: 2, ok: 1 });
});
await test('DC14 hai bên đều là bảng, tiêu đề ở giữa, trạng thái hủy, ngoại tệ', async () => {
  const left = so(['BẢNG KÊ HÓA ĐƠN;;;;', 'Từ ngày 01/12/2026;;;;', 'STT;Ký hiệu hóa đơn;Số hóa đơn;MST người bán;Tổng tiền thanh toán;Đơn vị tiền tệ;Trạng thái hóa đơn',
    `1;C26TAA;1;${A};1100000;VND;Hóa đơn mới`, `2;C26TAA;2;${A};1100000;VND;Hóa đơn đã bị hủy`, `3;C26TAA;3;${A};100;USD;Hóa đơn mới`, `4;C26TAA;4;${A};1100000;VND;Hóa đơn thay thế`], 'CÔNG TY GIẢ;;;;', 'bang.csv');
  const g = await run([left], so([good, good.replace('1;', '2;'), good.replace('1;', '4;')]));
  assert.equal(await page.locator('#a [data-key=header]').inputValue(), '4');
  assert.deepEqual(g, { unsure: 1, skip: 2, ok: 2 });
  assert.match((await rows('ok'))[0]['Hóa đơn'], /bang\.csv, dòng 5/);
});
await test('DC15 số hóa đơn có chữ, dòng thiếu số không mất', async () => {
  const g = await run(X({}), so([good, good.replace('1;', 'HD-7;'), good.replace('1;', ';'), good.replace('1;', 'không số;')]));
  assert.deepEqual(g, { unsure: 1, none: 2, ok: 1 });
});
await test('DC16 chặn chọn thiếu cột, trùng cột, đổi cột thì xóa kết quả cũ', async () => {
  await load(X({}), so([good]), { set: { no: '' } });
  assert.match(await page.locator('#status').innerText(), /Chọn cột Số hóa đơn ở bên sổ/);
  await load(X({}), so([good]), { set: { tax: 'Tổng tiền' } });
  assert.match(await page.locator('#status').innerText(), /một cột đang được chọn cho hai mục/);
  assert.deepEqual(await run(X({}), so([good])), { ok: 1 });
  await page.selectOption('#b [data-key=tax]', '');
  assert.ok(await page.locator('#results').isHidden()); assert.ok(await page.locator('#save').isHidden());
});
await test('DC17 không có cột MST: nói rõ và không coi là khớp', async () => {
  assert.deepEqual(await run(X({}, { no: 2, sell: C }), so(['1;1.100.000', '3;5'], 'Số hóa đơn;Tổng tiền')), { left: 1, right: 1, unsure: 1 });
  assert.match(await page.locator('#caution').innerText(), /không có cột MST/);
});
await test('DC18 chữ trong sổ không thành mã HTML, .xls cũ được báo', async () => {
  await run(X({}), so([good.replace('1;', '<img src=x onerror=alert(1)>8;')]));
  assert.equal(await page.locator('#output img').count(), 0);
  await page.setInputFiles('#right', [F('cu.xls', 'x')]);
  await page.waitForFunction(() => /định dạng \.xls cũ/.test(document.querySelector('#b .info').textContent));
  assert.ok(await page.locator('#compare').isDisabled());
});
await test('DC19 XML hỏng được báo bên cạnh kết quả', async () => {
  await run([...X({}), F('hong.xml', '<a>')], so([good]));
  assert.match(await page.locator('#audit').innerText(), /Còn 1 mục XML không đọc được/);
});
await test('DC22 dữ liệu giả ra đủ các nhóm, chọn tệp riêng thì thay', async () => {
  await page.goto(url); await page.click('#demo'); await page.waitForSelector('#results:not([hidden])');
  assert.deepEqual(await groups(), { diff: 1, left: 2, right: 1, unsure: 1, none: 1, ok: 1 });
  assert.match((await rows('right'))[0]['Ghi chú'], /Gần giống hóa đơn giả-8\.xml \(số 8\)/);
  await page.setInputFiles('#left', X({ no: 1 }));
  await page.waitForFunction(() => /^1 hóa đơn/.test(document.querySelector('#a .info').textContent));
  assert.equal(await page.locator('#b .setup').innerText(), ''); assert.ok(await page.locator('#compare').isDisabled());
  await page.setInputFiles('#right', [so([good])]);
  await page.waitForFunction(() => !document.getElementById('compare').disabled); await page.click('#compare');
  assert.ok(await page.locator('#demoNote').isHidden()); assert.deepEqual(await groups(), { ok: 1 });
});
// Bộ nhỏ ngẫu nhiên có nhiều khóa va nhau. Luật kiểm viết riêng, không gọi mã của trang.
await test('DC23 dữ liệu va khóa ngẫu nhiên: không ghép ẩu, không bỏ sót cặp chắc chắn', async () => {
  let seed = +(process.env.HAT || 7);
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  const pick = (l) => l[rnd(l.length)];
  const uniq = (l) => [...new Set(l)];
  let ok = 0, diff = 0;
  for (let turn = 0; turn < +(process.env.LUOT || 60); turn++) {
    const buyer = turn % 3 === 0;
    const make = () => ({ no: pick(['1', '002', '3', '1', '']), mst: pick([A, A, C, '']), ser: pick(['C26TAA', 'C26TAA', 'C26TBB', '']), v: pick([100, 100, 200]) });
    const L = Array.from({ length: 1 + rnd(5) }, make), R = Array.from({ length: 1 + rnd(7) }, make);
    const csv = (l) => l.map((r) => [r.no, r.mst, r.ser, r.v].join(';'));
    await load([so(csv(L), 'Số hóa đơn;MST;Ký hiệu;Tổng tiền', 'hd.csv')], so(csv(R), 'Số hóa đơn;MST;Ký hiệu;Tổng tiền'), { mode: buyer ? 'buyer' : 'seller' });
    const g = await groups(), where = JSON.stringify({ turn, buyer, L, R });
    const found = [];
    for (const k of ['ok', 'diff']) if (g[k]) for (const r of await rows(k)) found.push([k, r['Hóa đơn'].split('\n').map((s) => +s.match(/dòng (\d+)$/)[1] - 2), r['Dòng sổ'].split('\n').map((s) => +s - 2)]);
    const num = (r) => r.no.replace(/^0+/, '');
    for (const [k, li, ri] of found) {
      assert.equal(li.length, 1, where);
      const l = L[li[0]], rs = ri.map((i) => R[i]), sers = uniq([l, ...rs].map((r) => r.ser).filter(Boolean)), msts = uniq([l, ...rs].map((r) => r.mst));
      assert.ok(num(l) && rs.length && rs.every((r) => num(r) === num(l)), where);
      assert.ok(sers.length < 2, where);
      assert.ok(msts.length === 1 && msts[0] || (buyer && sers.length === 1 && [l, ...rs].every((r) => r.ser) && msts.filter(Boolean).length < 2), where);
      const rivals = L.filter((x) => x !== l && num(x) === num(l) && x.mst === l.mst && (x.ser === l.ser || (!x.ser || !l.ser)));
      assert.equal(rivals.length, 0, where);
      const total = rs.reduce((s, r) => s + r.v, 0);
      assert.equal(k, total === l.v ? 'ok' : 'diff', where);
      k === 'ok' ? ok++ : diff++;
    }
    // Đủ số, MST, ký hiệu, chỉ một hóa đơn và mọi dòng cùng số đều đủ thông tin thì phải ghép được, lấy hết các dòng sổ.
    L.forEach((l, i) => {
      if (!num(l) || !l.mst || !l.ser) return;
      const same = (r) => num(r) === num(l) && r.mst === l.mst;
      if ([...L, ...R].some((r) => num(r) === num(l) && (!r.mst || !r.ser)) || L.filter((x) => same(x) && x.ser === l.ser).length > 1) return;
      const want = R.flatMap((r, j) => (same(r) && r.ser === l.ser ? [j] : []));
      if (want.length) assert.ok(found.some(([, li, ri]) => li[0] === i && ri.join() === want.join()), where);
    });
  }
  assert.ok(ok > 5 && diff > 5, ok + ' khớp, ' + diff + ' lệch');
});
await test('DC25 tên cột thường gặp', async () => {
  const cases = [
    ['STT;Ký hiệu mẫu số;Ký hiệu hóa đơn;Số hóa đơn;Ngày lập;MST người bán/MST người xuất hàng;Tên người bán/Tên người xuất hàng;Tổng tiền chưa thuế;Tổng tiền thuế;Tổng tiền chiết khấu thương mại;Tổng tiền phí;Tổng tiền thanh toán;Đơn vị tiền tệ;Tỷ giá;Trạng thái hóa đơn',
      { form: 'B', serial: 'C', no: 'D', date: 'E', mst: 'F', net: 'H', tax: 'I', total: 'L', currency: 'M', status: 'O' }],
    ['Ngày hạch toán;Ngày chứng từ;Số chứng từ;Ngày hóa đơn;Số hóa đơn;Tên nhà cung cấp;Mã số thuế NCC;Giá trị mua vào chưa có thuế;Thuế suất;Tiền thuế GTGT;TK thuế', { date: 'D', no: 'E', mst: 'G', net: 'H', tax: 'J' }],
    ['Số HĐ;Ngày HĐ;MST;Tiền hàng;VAT;Tổng cộng;Hình thức thanh toán;Đã thanh toán', { no: 'A', date: 'B', mst: 'C', net: 'D', tax: 'E', total: 'F' }],
  ];
  for (const [head, want] of cases) {
    await load(X({}), so([Array(15).fill('1').join(';')], head), { press: false });
    const got = await page.locator('#b .fields select[data-key]').evaluateAll((l) => Object.fromEntries(l.filter((e) => e.value !== '' && !['sheet', 'delim', 'decimal'].includes(e.dataset.key)).map((e) => [e.dataset.key, e.selectedOptions[0].textContent.split(' ')[0]])));
    assert.deepEqual(got, want, head);
  }
});
await test('DC29 cảnh báo về biên lai và bảng kê thay thế hiện ở mục khớp', async () => {
  const slip = xml({ no: 2, form: 8 }).replace('</DLHDon>', '</DLHDon><TTTToan><TgTTTHDBSo>1200000</TgTTTHDBSo></TTTToan>');
  const many = xml({ no: 3, rel: '<TTHDLQuan><TCHDon>3</TCHDon><SBKCLQuan>BK01</SBKCLQuan></TTHDLQuan>' });
  assert.deepEqual(await run([...X({}), F('b.xml', slip), F('k.xml', many)], so([good, good.replace('1;', '2;'), good.replace('1;', '3;')])), { ok: 3 });
  const notes = (await rows('ok')).map((r) => r['Ghi chú']);
  assert.match(notes[1], /tích hợp biên lai/); assert.match(notes[2], /không ghi số các bản gốc/);
});
await test('DC26 cột thuế của mẫu bảng kê, dòng đánh số cột, cảnh báo cột chưa so', async () => {
  const head = 'Ký hiệu;Số hóa đơn;Ngày;Mã số thuế;Giá trị HHDV mua vào chưa có thuế;Thuế GTGT đủ điều kiện khấu trừ thuế';
  const list = so(['[1];[2];[3];[4];[5];[6]', `C26TAA;1;01/12/2026;${A};1.000.000;90.000`], head);
  assert.deepEqual(await run(X({}), list), { diff: 1, none: 1 });
  assert.ok(await page.locator('#caution').isHidden());
  assert.deepEqual(await run(X({}), list, { set: { tax: '' } }), { ok: 1, none: 1 });
  assert.match(await page.locator('#caution').innerText(), /Mới so tiền chưa thuế\. Còn tiền thuế, tổng thanh toán chưa được so/);
});
await test('DC27 sổ 1331 tự chọn phát sinh Nợ, mục khác tiền lên trước, báo số chứng từ nội bộ', async () => {
  const head = 'SỔ CHI TIẾT TÀI KHOẢN 1331;;;;\nNgày hạch toán;Số chứng từ;Diễn giải;Phát sinh Nợ;Phát sinh Có';
  const list = X({}, { no: 2 }, { no: 3 }), line = (no, v) => `01/12/2026;${no};Thuế GTGT;${v};0`;
  assert.deepEqual(await run(list, so([line(1, '100.000'), line(2, '100.000'), line(3, '90.000')], head)), { unsure: 3 });
  assert.equal((await rows('unsure'))[0]['Dòng sổ'], '5');
  assert.deepEqual(await run(list, so([line('MH01', '100.000'), line('MH02', '100.000'), line('MH03', '90.000')], head)), { left: 3, unsure: 3 });
  assert.match(await page.locator('#caution').innerText(), /số chứng từ nội bộ \(ví dụ MH01\)/);
});
await test('DC28 báo khi chọn nhầm mua vào, bán ra; kết quả nhận tiêu điểm', async () => {
  const out = X({ sell: A, buy: B }, { no: 2, sell: A, buy: C }), list = so([good]);
  await run(out, list);
  assert.match(await page.locator('#caution').innerText(), /Cả 2 hóa đơn có vẻ là bán ra/);
  await run(out, list, { mode: 'buyer' }); assert.ok(await page.locator('#caution').isHidden());
  await run([...X({}), F('ban.xml', xml({ no: 5, sell: B, buy: C }))], list);
  assert.match(await page.locator('#caution').innerText(), /Có 1 hóa đơn có vẻ là bán ra/);
  await run(X({ buy: '' }, { no: 2, buy: '' }), list); assert.ok(await page.locator('#caution').isHidden());
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Kết quả đối chiếu');
});
// Sổ .xlsx nhỏ, ghi thẳng XML đúng như Excel lưu. rows là chuỗi các thẻ <row>.
function sach(rows, { d1904 = 0, merge = '' } = {}) {
  const P = 'http://schemas.openxmlformats.org/', R = P + 'officeDocument/2006/relationships', M = P + 'spreadsheetml/2006/main';
  const parts = Object.entries({
    'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><workbookPr date1904="${d1904}"/><sheets><sheet name="So" sheetId="1" r:id="r1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${P}package/2006/relationships"><Relationship Id="r1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${M}"><sheetData>${rows}</sheetData>${merge}</worksheet>`,
  });
  const body = [], dir = []; let at = 0;
  for (const [name, text] of parts) {
    const n = Buffer.from(name), d = Buffer.from(text), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc32(d), 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    body.push(h, n, d); dir.push(c, n); at += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(parts.length, 8); end.writeUInt16LE(parts.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  return F('so.xlsx', Buffer.concat([...body, cd, end]));
}
const chu = (...l) => '<row>' + l.map((v) => (v === null ? '<c/>' : typeof v === 'number' ? `<c><v>${v}</v></c>` : v.startsWith('<') ? v : `<c t="inlineStr"><is><t>${v}</t></is></c>`)).join('') + '</row>';
const NGAY = 'Số hóa đơn;MST;Ngày;Tổng tiền';
await test('DC30 dòng sau để trống số hóa đơn: gợi ý, không tự ghép', async () => {
  const g = await run(X({}, { no: 2 }), so([`1;${A};C26TAA;;600.000;60.000;660.000`, ';;;;300.000;30.000;330.000', ';;;;100.000;10.000;110.000', `2;${A};C26TAA;;600.000;60.000;660.000`, ';;;;1;0;1']));
  assert.deepEqual(g, { diff: 2, none: 3 });
  const notes = (await rows('diff')).map((r) => r['Ghi chú']);
  assert.match(notes[0], /Dòng sổ 3 đến 4 ngay bên dưới để trống số hóa đơn; cộng vào thì khớp/); assert.doesNotMatch(notes[1], /bên dưới/);
});
await test('CL01 ngày kèm giờ, năm hai chữ số, ngày không đọc được: không báo Khớp khi có thể khác năm', async () => {
  for (const d of ['01/12/2025 00:00:00', '01/12/25', 'tháng 12']) assert.deepEqual(await run(X({}), so([`1;${A};${d};1.100.000`], NGAY)), { unsure: 1 }, d);
  for (const d of ['01/12/2026 08:30', '01/12/26', '']) assert.deepEqual(await run(X({}), so([`1;${A};${d};1.100.000`], NGAY)), { ok: 1 }, d);
});
await test('CL02 (500,000) trong ngoặc không bị đọc thành -500', async () => {
  const f = X({ net: null, tax: null, total: -500000 });
  assert.deepEqual(await run(f, so([`1;${A};(500,000)`], 'Số hóa đơn;MST;Tổng tiền')), { ok: 1 });
  assert.deepEqual(await run(f, so([`1;${A};(500.000)`], 'Số hóa đơn;MST;Tổng tiền')), { ok: 1 });
  assert.deepEqual(await run(f, so([`1;${A};(500,000)`], 'Số hóa đơn;MST;Tổng tiền'), { set: { decimal: 'vi' } }), { unsure: 1 });
});
await test('CL03 nhiễu nhị phân của Excel không thành Lệch tiền, lệch 0,01 vẫn báo', async () => {
  const head = chu('Số hóa đơn', 'MST', 'Tổng tiền'), f = X({ total: 3300000 });
  assert.deepEqual(await run(f, sach(head + chu(1, A, '<c><f>3000000*1.1</f><v>3300000.0000000005</v></c>'))), { ok: 1 });
  assert.deepEqual(await run(f, sach(head + chu(1, A, 3300000.01))), { diff: 1 });
});
await test('CL04 công thức cho kết quả rỗng là ô trống, công thức chưa tính vẫn báo', async () => {
  const head = chu('Số hóa đơn', 'MST', 'Tổng tiền'), e = '<c t="str"><f>IF(J9="","",J9)</f><v/></c>', no = '<c><f>J9</f><v/></c>';
  assert.deepEqual(await run(X({}), sach(head + chu(1, A, 1100000) + chu(e, e, e).repeat(20))), { ok: 1 });
  assert.deepEqual(await run(X({}), sach(head + chu(1, A, no))), { unsure: 1 });
});
await test('CL05 ngày để dạng số của Excel, cả hệ 1904', async () => {
  const head = chu('Số hóa đơn', 'MST', 'Ngày', 'Tổng tiền');
  for (const [n, d1904, want] of [[46357, 0, 'ok'], [45992, 0, 'unsure'], [44895, 1, 'ok']]) assert.deepEqual(await run(X({}), sach(head + chu(1, A, n, 1100000), { d1904 })), { [want]: 1 }, n + '/' + d1904);
});
await test('CL06 tiền công, cống không phải dòng cộng; dòng Cộng trong nhóm ô gộp không bị cộng thêm', async () => {
  const head = 'Số hóa đơn;Diễn giải;Tổng tiền';
  assert.deepEqual(await run(X({}, { no: 2 }), so(['1;Công tháng 12;1.100.000', '2;Cống;1.100.000', ';Cộng tháng 12;2.200.000'], head)), { unsure: 2, none: 1 });
  const rows = chu('Số hóa đơn', 'MST', 'Diễn giải', 'Tổng tiền') + chu(1, A, 'Hàng', 600000) + chu(null, null, 'Hàng', 500000) + chu(null, null, 'Cộng', 1100000);
  assert.deepEqual(await run(X({}), sach(rows, { merge: '<mergeCells><mergeCell ref="A2:A4"/><mergeCell ref="B2:B4"/></mergeCells>' })), { none: 1, ok: 1 });
});
await test('CL07 mẫu số 1 và 2 không bị coi là một hóa đơn', async () => {
  const r = (s) => good.replace('C26TAA', s);
  assert.deepEqual(await run(X({}), so([r('2C26TAA')])), { unsure: 1 });
  assert.deepEqual(await run(X({}), so([r('1C26TAA'), r('2C26TAA')])), { right: 1, ok: 1 });
});
await test('CL08 CSV chấm phẩy có tiền kiểu 1,000,000 vẫn tách đúng cột', async () => {
  const l = [1, 2, 3, 4, 5].map((no) => `${no};${A};1,000,000;100,000;1,100,000`);
  assert.deepEqual(await run(X(...[1, 2, 3, 4, 5].map((no) => ({ no }))), so(l, 'Số hóa đơn;MST;Tiền chưa thuế;Tiền thuế;Tổng tiền')), { ok: 5 });
  assert.deepEqual(await run(X({}), so([`1,${A},"1,000,000","100,000","1,100,000"`], 'Số hóa đơn,MST,Tiền chưa thuế,Tiền thuế,Tổng tiền')), { ok: 1 });
});
await test('CL09 MST chi nhánh mất số 0, tên đồng tiền, trạng thái phủ định', async () => {
  const head = HEAD + ';Tiền tệ;Trạng thái';
  const g = await run(X({ sell: A + '-001' }), so([good.replace(A, '199999991001') + ';Đồng Việt Nam;Không bị hủy'], head));
  assert.deepEqual(g, { ok: 1 });
});
if (big && existsSync(join(big, 'mong-doi.json'))) {
  const want = JSON.parse(readFileSync(join(big, 'mong-doi.json'), 'utf8'));
  await test('DC20 ngày hệ 1904, chữ nhiều kiểu, ô gộp, dòng ẩn, công thức chưa tính, ô lỗi', async () => {
    const g = await run(X(...[1, 2, 3, 4, 5, 6].map((no) => ({ no }))), [join(big, 'kho.xlsx')]);
    assert.equal(await page.locator('#b [data-key=sheet] option:checked').innerText(), 'Sheet');
    assert.deepEqual(g, { left: 1, unsure: 2, none: 1, ok: 3 });
    const ok = await rows('ok');
    assert.deepEqual(ok.map((r) => r['Dòng sổ']), ['2', '3\n4', '7']);
    assert.ok(ok.every((r) => r['Ngày'] === '01/12/2026'), JSON.stringify(ok));
    const why = (await rows('unsure')).map((r) => r['Ghi chú']);
    assert.match(why[0], /công thức chưa có giá trị/); assert.match(why[1], /lỗi excel #N\/A/i);
    assert.match(await page.locator('#b .info').innerText(), /1 công thức chưa có giá trị lưu sẵn/);
  });
  await test('DC24 tiêu đề hai tầng với ô gộp được đoán đúng', async () => {
    assert.deepEqual(await run(X({}), [join(big, 'hai-tang.xlsx')]), { ok: 1 });
    const got = await page.locator('#b .fields select[data-key]').evaluateAll((l) => Object.fromEntries(l.map((e) => [e.dataset.key, e.selectedOptions[0].textContent])));
    assert.deepEqual([got.no, got.mst, got.serial, got.date, got.net, got.tax, got.total],
      ['E · Số Hóa đơn', 'H · Mã số thuế Người bán', 'D · Ký hiệu Hóa đơn', 'F · Ngày Hóa đơn', 'I · Giá trị HHDV mua vào chưa có thuế', 'K · Tiền thuế GTGT', 'Không chọn']);
  });
  if (existsSync(join(big, 'mat-khau.xlsx'))) await test('DC21 sổ có mật khẩu được báo rõ', async () => {
    await load(X({}), [join(big, 'mat-khau.xlsx')], { press: false });
    assert.match(await page.locator('#b .info').innerText(), /mật khẩu.*Lưu dưới dạng/);
    assert.ok(await page.locator('#compare').isDisabled());
  });
  for (const name of want.so) await test('Bộ lớn, sổ ' + name, async () => {
    await load([join(big, 'hoa-don.zip')], [join(big, name)], { press: false });
    const t = Date.now(); await page.click('#compare');
    const g = await groups(); const s = (Date.now() - t) / 1000;
    assert.deepEqual(g, want.nhom); assert.ok(s < 10, s + ' giây');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    await dl.saveAs(join(big, 'ket-qua-' + name + '.xlsx'));
    console.log('  ' + name + ': ' + s.toFixed(1) + ' giây ' + JSON.stringify(g));
  });
}
await test('KC1 cùng tệp ở hai bên: tự chọn trang khác, cùng trang thì không cho so', async () => {
  const book = join(root, 'docs', 'mau', 'thuc-hanh-doi-chieu.xlsx');
  assert.deepEqual(await run([book], [book]), { diff: 1, left: 2, right: 1, unsure: 1, ok: 1 });
  assert.equal(await page.locator('#b [data-key=sheet] option:checked').innerText(), 'So');
  await load([book], [book], { set: { sheet: 'HoaDon' }, press: false });
  await page.waitForFunction(() => document.querySelector('#b [data-key=total]')?.selectedOptions[0].textContent.includes('·'));
  await page.click('#compare');
  assert.match(await page.locator('#status').innerText(), /cùng một trang tính.*HoaDon/);
  assert.ok(await page.locator('#results').isHidden());
});
await test('KC2 cột số chứng từ: luôn nhắc có thể là phiếu nội bộ, cột số hóa đơn thì không', async () => {
  const hd = so([`101;${A};1740000;139200;1879200`], 'Số hóa đơn;MST người bán;Chưa thuế;Tiền thuế;Tổng thanh toán', 'hd.csv');
  for (const [head, warn] of [['Số chứng từ', true], ['Số CT', true], ['Số hóa đơn, chứng từ', false], ['Số HĐ', false]]) {
    await run([hd], [so([`101;${A};139200`], head + ';MST người bán;Tiền thuế')]);
    assert.equal(/số phiếu nội bộ/.test(await page.locator('#caution').textContent()), warn, head);
  }
});
await test('KC3 chỉ so chưa thuế và thuế: nhắc khi tổng trên hóa đơn có khoản khác', async () => {
  const head = 'Số hóa đơn;MST người bán;Chưa thuế;Tiền thuế;Tổng thanh toán';
  for (const [sum, warn] of [[1100000, false], [1150000, true]]) {
    await run([so([`5;${A};1000000;100000;${sum}`], head, 'hd.csv')], [so([`5;${A};1000000;100000`], 'Số hóa đơn;MST người bán;Chưa thuế;Tiền thuế')]);
    assert.equal(/Tổng thanh toán chưa được so.*số 5/.test(await page.locator('#caution').textContent()), warn, String(sum));
  }
});
// Mười hai mục sau lần kiểm chéo sổ thật dạng Excel.
const NGAN = 'Số hóa đơn;MST;Tổng tiền', T1 = { net: null, tax: null, total: 100 };
const bang = (head, ...l) => so(l, head, 'hd.csv');
const ghiChu = async (g) => (await rows(g)).map((r) => r['Ghi chú']).join(' / ');
await test('KS01 dòng tổng có đủ số và MST: tách theo nhãn nguyên ô hoặc công thức cộng', async () => {
  const h = NGAN + ';Diễn giải', d = `1;${A};100;Bút`;
  for (const v of ['Tổng cộng', 'TỔNG CỘNG:', 'Cộng', 'Cộng tháng 12', 'Cộng phát sinh', 'Tổng tiền thanh toán']) assert.deepEqual(await run(X(T1), so([d, `1;${A};100;${v}`], h)), { none: 1, ok: 1 }, v);
  for (const v of ['Tổng công ty Giả', 'Cộng Hòa', 'Công ty Cộng Hòa', 'Công', 'Tổng hợp vật tư', 'Cộng tác viên']) assert.deepEqual(await run(X({ ...T1, total: 200 }), so([d, `1;${A};100;${v}`], h)), { ok: 1 }, v);
  const f = (s, v, at = '') => `<c${at}><f${s.startsWith('t=') ? ' ' + s.replace('|', '>') : '>' + s}</f><v>${v}</v></c>`, head = chu('Số hóa đơn', 'MST', 'Chưa thuế', 'Tổng tiền');
  const two = head + chu(1, A, 40, 40) + chu(1, A, 60, 60), one = X({ ...T1, net: 100 });
  for (const s of ['SUBTOTAL(9,D2:D3)', 'SUM(D2:D3)', 'SUM(D2,D3)', 'SUBTOTAL(109,$D$2:$D$3)', 'SUBTOTAL(109,Bang1[Tổng tiền])']) assert.deepEqual(await run(one, sach(two + chu(1, A, 100, f(s, 100)))), { none: 1, ok: 1 }, s);
  // Kéo công thức sang phải: ô sau chỉ ghi số hiệu công thức dùng chung.
  const drag = two + chu(1, A, f('t="shared" ref="C4:D4" si="0"|SUM(C2:C3)', 100), f('t="shared" si="0"|', 100));
  assert.deepEqual(await run(one, sach(drag), { set: { net: '' } }), { none: 1, ok: 1 });
  // Cộng ngang, cộng trang khác hoặc cộng các dòng không có số hóa đơn thì vẫn là dòng hóa đơn.
  assert.deepEqual(await run(X({}), sach(chu('Số hóa đơn', 'MST', 'Chưa thuế', 'Tiền thuế', 'Tổng tiền') + chu(1, A, 1000000, 100000, f('SUM(C2:D2)', 1100000)))), { ok: 1 });
  assert.deepEqual(await run(one, sach(two.replace(chu(1, A, 60, 60), '') + chu(1, A, 60, f('SUM(Khac!D2:D3)', 60)))), { ok: 1 });
  assert.deepEqual(await run(one, sach(head + chu(null, null, 40, 40) + chu(null, null, 60, 60) + chu(1, A, 100, f('SUM(D2:D3)', 100)))), { none: 2, ok: 1 });
  // Chỉ dòng tổng có số hóa đơn: không được nói là chưa vào sổ.
  assert.deepEqual(await run(X(T1), so([`1;${A};100;Tổng cộng`], h)), { unsure: 1, none: 1 });
  assert.match(await ghiChu('unsure'), /không đem so: Dòng tổng/);
});
await test('KS02 ký hiệu tiền tệ lạ là ngoại tệ, các cách ghi đồng Việt Nam thì không', async () => {
  const h = NGAN + ';Tiền tệ', d = (v) => `1;${A};100;${v}`;
  for (const v of ['$', '€', 'US$', '£', '¥', '元', 'đ$', 'USD']) assert.deepEqual(await run(X(T1), so([d(v)], h)), { unsure: 1, skip: 1 }, v);
  for (const v of ['₫', 'đ', 'Đ', 'đồng', 'Đồng', 'VNĐ', 'VND', 'vnđ (₫)', 'Việt Nam đồng']) assert.deepEqual(await run(X(T1), so([d(v)], h)), { ok: 1 }, v);
  assert.deepEqual(await run(X(T1), so([d('')], h)), { unsure: 1 }); assert.deepEqual(await run(X(T1), so([d('-')], h)), { unsure: 1 });
  assert.deepEqual(await run(X({ ...T1, cur: '$' }), so([d('VND')], h)), { unsure: 1, skip: 1 });
  assert.deepEqual(await run(X(T1), so([`1;${A};40;VND`, `1;${A};60;$`], h)), { diff: 1, skip: 1 });
});
await test('KS03 khác mẫu số không báo Khớp, kể cả thiếu ký hiệu và bán ra', async () => {
  const mau = NGAN + ';Mẫu số', ca = NGAN + ';Ký hiệu;Mẫu số';
  assert.deepEqual(await run(X(T1), so([`1;${A};100;2`], mau)), { unsure: 1 });
  assert.match(await ghiChu('unsure'), /Mẫu số hóa đơn không giống nhau: 1, 2/);
  assert.deepEqual(await run(X(T1), so([`1;${A};100;1`], mau)), { ok: 1 });
  assert.deepEqual(await run(X(T1), so([`1;${A};100;`], mau)), { ok: 1 });
  assert.deepEqual(await run(X(T1), so([`1;${A};40;2C26TAA`, `1;${A};60;C26TAA`], NGAN + ';Ký hiệu')), { unsure: 1 });
  assert.deepEqual(await run(X(T1), so([`1;${A};100;1C26TAA;2`], ca)), { unsure: 1 });
  assert.match(await ghiChu('unsure'), /ký hiệu ghi mẫu số 1 nhưng cột mẫu số ghi 2/);
  assert.deepEqual(await run(X(T1), so([`1;${A};100;1C26TAA;1`], ca)), { ok: 1 });
  const h = 'Số hóa đơn;Ký hiệu;Tổng tiền', buyer = { mode: 'buyer' };
  assert.deepEqual(await run([bang(h, '1;1C26TAA;100')], so(['1;2C26TAA;100'], h), buyer), { unsure: 1 });
  assert.deepEqual(await run([bang(h, '1;1C26TAA;100')], so(['1;C26TAA;100'], h), buyer), { ok: 1 });
});
await test('KS04 đọc cả Loại hóa đơn và Trạng thái, giữ hóa đơn thay thế', async () => {
  const h = NGAN + ';Loại hóa đơn;Trạng thái hóa đơn', s = so([`1;${A};100`], NGAN);
  for (const [k, v] of [['Hóa đơn bán hàng', 'Đã hủy'], ['Phiếu xuất kho kiêm vận chuyển nội bộ', ''], ['', 'Đã được thay thế'], ['', 'Đã bị thay thế'], ['', 'Hủy'], ['', 'Hóa đơn đã bị xóa bỏ'], ['Hóa đơn hủy', 'Đã gửi']]) {
    assert.deepEqual(await run([bang(h, `1;${A};100;${k};${v}`)], s), { unsure: 1, skip: 1 }, k + '/' + v);
  }
  for (const [k, v] of [['Hóa đơn GTGT', 'Hóa đơn mới'], ['Hóa đơn thay thế', 'Đã cấp mã'], ['', 'Hóa đơn thay thế cho hóa đơn đã bị hủy số 7'], ['', 'Chưa bị hủy bỏ'], ['', 'Không bị thay thế'], ['Hóa đơn bán hàng kiêm phiếu xuất kho', ''], ['Hóa đơn điều chỉnh', '']]) {
    assert.deepEqual(await run([bang(h, `1;${A};100;${k};${v}`)], s), { ok: 1 }, k + '/' + v);
  }
});
await test('KS05 ô tiền gộp qua nhiều hóa đơn: cả vùng vào Không chắc', async () => {
  const head = chu('Số hóa đơn', 'MST', 'Tổng tiền'), merge = '<mergeCells><mergeCell ref="C2:C3"/></mergeCells>';
  assert.deepEqual(await run(X(T1, { ...T1, no: 2, total: 50 }), sach(head + chu(1, A, 100) + chu(2, A, null), { merge })), { unsure: 2 });
  for (const r of await rows('unsure')) assert.match(r['Ghi chú'], /gộp chung các dòng 2 đến 3 của nhiều hóa đơn/);
  assert.deepEqual(await run(X(T1), sach(head + chu(1, A, 100) + chu('0001', A, null), { merge })), { ok: 1 });
  // Dòng trong vùng gộp mà bên hóa đơn không có số đó cũng không được xếp như bình thường.
  assert.deepEqual(await run(X(T1), sach(head + chu(1, A, 100) + chu(9, A, null), { merge })), { unsure: 2 });
});
await test('KS06 sổ có hai năm cho cùng số và MST mà không có ký hiệu', async () => {
  const hd = [bang(NGAN, `1;${A};100`)];
  assert.deepEqual(await run(hd, so([`1;${A};1/1/2025;40`, `1;${A};1/1/2026;60`], NGAY)), { unsure: 1 });
  assert.match(await ghiChu('unsure'), /ở các năm 2025, 2026/);
  assert.deepEqual(await run(hd, so([`1;${A};1/1/2026;40`, `1;${A};5/3/2026;60`], NGAY)), { ok: 1 });
  assert.deepEqual(await run(hd, so([`1;${A};1/1/2025;40;C25TAA`, `1;${A};1/1/2026;60;C25TAA`], NGAY + ';Ký hiệu')), { ok: 1 });
});
await test('KS07 MST giữ chỗ coi như thiếu, vẫn hiện chữ gốc', async () => {
  for (const v of ['N/A', '-', 'không có', '0000000000', '0', '0000000000-000']) {
    const l = `1;${v};100`;
    assert.deepEqual(await run([bang(NGAN, l)], so([l], NGAN)), { unsure: 1 }, v);
    const [r] = await rows('unsure'); assert.equal(r['MST người bán'], v); assert.match(r['Ghi chú'], /thiếu MST để ghép chắc/);
  }
  const h = NGAN + ';Ký hiệu', l = '1;N/A;100;C26TAA';
  assert.deepEqual(await run([bang(h, l)], so([l], h), { mode: 'buyer' }), { ok: 1 });
});
await test('KS08 số 0 đối diện ô trống: vẫn Khớp, có ghi chú; khác 0 thì vẫn Không chắc', async () => {
  const h = NGAN + ';Tiền thuế', a = `1;${A};100;0`, b = `1;${A};100;`;
  assert.deepEqual(await run([bang(h, a)], so([b], h)), { ok: 1 });
  assert.match(await ghiChu('ok'), /Sổ để trống tiền thuế, hóa đơn ghi 0/);
  assert.deepEqual(await run([bang(h, b)], so([a], h)), { ok: 1 });
  assert.match(await ghiChu('ok'), /Hóa đơn để trống tiền thuế, sổ ghi 0/);
  assert.deepEqual(await run([bang(h, `1;${A};100;5`)], so([b], h)), { unsure: 1 });
});
await test('KS09 nhiễu công thức tới 0,000001 coi là bằng, chênh 0,01 không mất', async () => {
  const head = chu('Số hóa đơn', 'MST', 'Tổng tiền'), f = (v) => sach(head + chu(1, A, `<c><f>K1</f><v>${v}</v></c>`));
  const one = X({ ...T1, total: 1 });
  for (const v of ['1.0000000000582077', '0.99999999994', '1.000001']) assert.deepEqual(await run(one, f(v)), { ok: 1 }, v);
  for (const [v, d] of [['1.01', '-0,01'], ['0.99', '0,01'], ['1.00001', '-0,00001']]) {
    assert.deepEqual(await run(one, f(v)), { diff: 1 }, v);
    assert.match((await rows('diff'))[0]['Tổng thanh toán'], new RegExp('Lệch ' + d + '$'));
  }
  // Ba phần bằng nhau của 100 được chia bằng công thức.
  assert.deepEqual(await run(X(T1), sach(head + chu(1, A, 16.6666666666667).repeat(6))), { ok: 1 });
  assert.deepEqual(await run(X({ ...T1, total: 123456789012 }), f('123456789012.01')), { diff: 1 });
});
await test('KS10 tiêu đề hai tầng: lấy hàng con, đã trả không phải tổng phải trả', async () => {
  const book = (a, b, gop = '<mergeCell ref="A1:A2"/><mergeCell ref="B1:B2"/>') => sach(chu('Số hóa đơn', 'MST', 'Tổng tiền', null) + chu(null, null, a, b) + chu(1, A, 80, 100), { merge: `<mergeCells>${gop}<mergeCell ref="C1:D1"/></mergeCells>` });
  const chosen = () => page.locator('#b [data-key=total]').evaluate((e) => e.selectedOptions[0].textContent);
  for (const [a, b, want] of [['Đã trả', 'Phải trả', /^D/], ['Đã thanh toán', 'Tổng cộng', /^D/], ['Phải trả', 'Còn lại', /^C/], ['Đợt 1', 'Đợt 2', /^Không chọn/], ['Phải trả', 'Phải thanh toán', /^Không chọn/]]) {
    await load(X(T1), book(a, b), { press: false });
    assert.equal(await page.locator('#b [data-key=header]').inputValue(), '2', a); assert.match(await chosen(), want, a + '/' + b);
  }
  assert.deepEqual(await run(X(T1), book('Đã trả', 'Phải trả')), { ok: 1 });
  // Không gộp dọc, hoặc CSV không có ô gộp: dòng tiêu đề vẫn là hàng trên nhưng cột tiền lấy theo hàng con.
  assert.deepEqual(await run(X(T1), book('Đã trả', 'Phải trả', '')), { none: 1, ok: 1 });
  assert.deepEqual(await run(X(T1), so([';;Đã trả;Phải trả', `1;${A};80;100`], 'Số hóa đơn;MST;Tổng tiền;')), { none: 1, ok: 1 });
});
await test('KS11 bán ra thiếu MST: số và ký hiệu phải là duy nhất trên toàn bộ hai bên', async () => {
  const h = 'Số hóa đơn;Ký hiệu;Tổng tiền;MST người mua', a = '1;1C26TAA;100;', b = a + A, mode = { mode: 'buyer' };
  assert.deepEqual(await run([bang(h, a, b)], so([b, a], h), mode), { unsure: 1, ok: 1 });
  assert.deepEqual(await run([bang(h, a, b)], so([a, b], h), mode), { unsure: 1, ok: 1 });
  assert.deepEqual(await run([bang(h, a)], so([a, a], h), mode), { diff: 1 });
  assert.deepEqual(await run([bang(h, a, b.replace('TAA', 'TBB'))], so([b.replace('TAA', 'TBB'), a], h), mode), { ok: 2 });
});
await test('KS12 4.000 dòng mỗi bên cùng MST, cùng tiền, khác số: dưới 0,3 giây, gợi ý như cũ', async () => {
  const N = 4000, list = (from) => Array.from({ length: N }, (_, k) => `${from + k};${A};500`);
  await load([bang(NGAN, ...list(1))], so(list(N + 1), NGAN), { press: false });
  const times = [];
  for (let k = 0; k < 3; k++) times.push(await page.evaluate(() => { const t = performance.now(); document.getElementById('compare').click(); return performance.now() - t; }));
  assert.deepEqual(await groups(), { left: N, right: N });
  assert.equal((await rows('left'))[0]['Ghi chú'], 'Gần giống dòng sổ 2, 3, 4, 5, 6…: cùng MST, cùng tiền, khác số hóa đơn');
  assert.equal((await rows('right'))[0]['Ghi chú'], 'Gần giống hóa đơn 2, 3, 4, 5, 6… (số 1): cùng MST, cùng tiền, khác số hóa đơn');
  assert.ok(Math.min(...times) < 300, times.map(Math.round).join(', ') + ' ms');
});
await test('không gửi yêu cầu mạng, không lỗi trang, CSP giống trang chính', async () => {
  assert.deepEqual(requests, []); assert.deepEqual(problems, []);
  const csp = /Content-Security-Policy" content="([^"]+)"/;
  assert.equal(readFileSync(join(root, 'docs', 'doi-chieu-so.html'), 'utf8').match(csp)[1], readFileSync(join(root, 'docs', 'index.html'), 'utf8').match(csp)[1]);
});
await test('trình duyệt quá cũ: báo rõ và khóa nút', async () => {
  const old = { none: () => { delete window.DecompressionStream; },
    gzip: () => { const D = window.DecompressionStream; window.DecompressionStream = function (f) { if (f === 'deflate-raw') throw new TypeError('Unsupported'); return new D(f); }; },
    regexp: () => { const R = window.RegExp; window.RegExp = function (s, f) { if (/\(\?<!/.test(s)) throw new SyntaxError('invalid group'); return new R(s, f); }; } };
  for (const file of ['doi-chieu-so.html']) for (const kind of ['none', 'gzip', 'regexp', 'syntax', 'new']) {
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
console.log(pass + ' đạt, ' + fail + ' trượt');
process.exitCode = fail ? 1 : 0;
