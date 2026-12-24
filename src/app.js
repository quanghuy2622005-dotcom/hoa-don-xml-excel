(function () {
  'use strict';
  if (window.QUA_CU) return;
  const $ = (id) => document.getElementById(id);
  const SHOW = 200;
  const saveLabel = $('save').textContent;
  let result = null, busy = false, missed = false;

  const money = (v) => (v === null ? '' : v.toLocaleString('vi-VN', { maximumSignificantDigits: 15 }));
  const day = (i) => (i.date ? i.date.split('-').reverse().join('/') : i.rawDate);
  const level = (i) => { const l = i.issues.map((x) => x[0]); return l.includes('Lỗi') ? 'Lỗi' : l.includes('Cần xem') ? 'Cần xem' : l.length ? 'Lưu ý' : ''; };
  const lock = (on) => { for (const id of ['btnFile', 'btnDir', 'btnDemo', 'pick', 'pickDir']) $(id).disabled = on; };

  // JSON gồm 12 cặp [tên file, XML giả], nén gzip rồi mã hóa base64 để dùng ngoại tuyến.
  async function demoFiles() {
    const data = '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';
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const samples = await new Response(stream).json();
    return samples.map(([name, xml]) => new File([xml], 'Mẫu giả - ' + name, { type: 'application/xml' }));
  }

  function node(tag, text, cls) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  async function run(files, demo = false) {
    if (!demo && !files.length) return;
    if (busy) { missed = true; return; }
    busy = true; missed = false; lock(true);
    result = null;
    $('result').hidden = true;
    $('save').disabled = true;
    $('status').textContent = demo ? 'Đang mở dữ liệu giả…' : 'Đang đọc ' + files.length + ' file…';
    try {
      if (demo) files = await demoFiles();
      result = await HoaDon.readFiles(files, (a, b) => { $('status').textContent = 'Đang đọc ' + a + '/' + b + ' file…'; });
      result.demo = demo;
      render();
    } catch (e) {
      $('status').textContent = 'Có lỗi khi đọc: ' + e.message;
    } finally {
      busy = false; lock(false); $('pick').value = ''; $('pickDir').value = '';
      if (missed) $('status').textContent += ' Các file bạn thả vào trong lúc đang đọc chưa được xử lý, hãy thả lại.';
    }
  }

  function render() {
    const r = result, inv = r.invoices;
    const flagged = inv.filter(HoaDon.flagged).length;
    $('demoNote').hidden = !r.demo;
    $('save').textContent = r.demo ? 'Tải Excel mẫu giả' : saveLabel;
    $('status').textContent = r.demo ? 'Đã đọc xong lô hóa đơn giả.' : inv.length ? 'Đã đọc xong.' : 'Không tìm thấy hóa đơn nào trong các file đã chọn.';
    const vnd = inv.filter((i) => i.currency === 'VND' && HoaDon.counted(i));
    const other = inv.length - vnd.length;
    const sum = (k) => money(HoaDon.sum(vnd.map((i) => i[k])));
    const facts = [
      ['Hóa đơn', String(inv.length)], ['Cần kiểm tra', String(flagged)],
      ['File không đọc được', String(r.errors.length)], ['Bản trùng đã bỏ', String(r.duplicates.length)],
      ['Tiền thuế (VND)', sum('tax')], ['Tổng thanh toán (VND)', sum('total')],
    ];
    $('facts').replaceChildren(...facts.map(([k, v]) => { const d = node('div'); d.append(node('dt', k), node('dd', v)); return d; }));
    $('fxNote').textContent = 'Hai tổng trên cộng mọi hóa đơn VND đã nhập, kể cả bản cần kiểm tra.' + (other ? ' ' + other + ' hóa đơn ngoại tệ, chưa rõ loại tiền hoặc phiếu xuất kho không được cộng.' : '');

    const notes = [];
    for (const e of r.errors) notes.push(['Không đọc được', e.source, e.message]);
    for (const i of inv) for (const [lv, m] of i.issues) if (lv !== 'Lưu ý') notes.push([lv, 'HĐ ' + (i.no || '?') + ' · ' + (i.seller || i.source), m]);
    $('noteBox').hidden = !notes.length;
    $('noteTitle').textContent = 'Cần kiểm tra (' + notes.length + ')';
    $('notes').replaceChildren(...notes.slice(0, SHOW).map(([lv, who, m]) => {
      const li = node('li'); li.append(node('span', lv, 'tag ' + (lv === 'Cần xem' ? 'warn' : 'bad')), node('strong', who), node('span', m)); return li;
    }));
    $('noteMore').hidden = notes.length <= SHOW;
    $('noteMore').textContent = 'Còn ' + (notes.length - SHOW) + ' mục nữa trong file Excel, trang "Cần kiểm tra".';

    $('rows').replaceChildren(...inv.slice(0, SHOW).map((i) => {
      const tr = node('tr'), lv = level(i), st = node('td');
      if (lv) st.append(node('span', lv, 'tag ' + (lv === 'Lỗi' ? 'bad' : lv === 'Cần xem' ? 'warn' : 'info')));
      tr.append(node('td', day(i)), node('td', i.form + i.serial), node('td', i.no), node('td', i.sellerTax), node('td', i.seller, 'wide'),
        node('td', money(i.net), 'n'), node('td', money(i.tax), 'n'), node('td', money(i.total), 'n'), node('td', i.currency || 'Chưa rõ'), st);
      return tr;
    }));
    $('rowMore').hidden = inv.length <= SHOW;
    $('rowMore').textContent = 'Đang hiện ' + SHOW + ' hóa đơn đầu. File Excel có đủ ' + inv.length + ' hóa đơn.';
    $('tableBox').hidden = !inv.length;
    $('save').disabled = !(inv.length || r.errors.length);
    $('result').hidden = false;
  }

  function save() {
    try {
      const a = document.createElement('a'), d = new Date(), p = (n) => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(HoaDon.toXlsx(result));
      a.download = (result.demo ? 'mau-gia-' : '') + 'bang-ke-hoa-don-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('status').textContent = 'Đã tạo ' + a.download + '.';
    } catch (e) { $('status').textContent = 'Không tạo được file Excel: ' + e.message; }
  }

  async function walk(entry, out) {
    if (entry.isFile) out.push(await new Promise((ok, no) => entry.file(ok, no)));
    else {
      const rd = entry.createReader();
      for (;;) {
        const part = await new Promise((ok, no) => rd.readEntries(ok, no));
        if (!part.length) break;
        for (const e of part) await walk(e, out);
      }
    }
  }

  $('pick').addEventListener('change', (e) => run(Array.from(e.target.files)));
  $('pickDir').addEventListener('change', (e) => run(Array.from(e.target.files)));
  $('btnFile').addEventListener('click', () => $('pick').click());
  $('btnDir').addEventListener('click', () => $('pickDir').click());
  $('btnDemo').addEventListener('click', () => run([], true));
  $('save').addEventListener('click', save);
  const zone = $('zone');
  addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) zone.classList.remove('over'); });
  addEventListener('drop', async (e) => {
    e.preventDefault(); zone.classList.remove('over');
    const entries = Array.from(e.dataTransfer.items || []).map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    const plain = Array.from(e.dataTransfer.files), out = [];
    try { for (const x of entries) await walk(x, out); } catch (err) { $('status').textContent = 'Không đọc được thư mục: ' + err.message; return; }
    run(out.length ? out : plain);
  });
})();
