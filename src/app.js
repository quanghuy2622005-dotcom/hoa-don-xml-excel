(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SHOW = 200;
  let result = null, busy = false, missed = false;

  const money = (v) => (v === null ? '' : v.toLocaleString('vi-VN', { maximumSignificantDigits: 15 }));
  const day = (i) => (i.date ? i.date.split('-').reverse().join('/') : i.rawDate);
  const level = (i) => { const l = i.issues.map((x) => x[0]); return l.includes('Lỗi') ? 'Lỗi' : l.includes('Cần xem') ? 'Cần xem' : l.length ? 'Lưu ý' : ''; };
  const flaggedLevel = (i) => ['Lỗi', 'Cần xem'].includes(level(i));
  const lock = (on) => { for (const id of ['btnFile', 'btnDir', 'pick', 'pickDir']) $(id).disabled = on; };

  function node(tag, text, cls) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  async function run(files) {
    if (!files.length) return;
    if (busy) { missed = true; return; }
    busy = true; missed = false; lock(true);
    $('result').hidden = true;
    $('status').textContent = 'Đang đọc ' + files.length + ' file…';
    try {
      result = await HoaDon.readFiles(files, (a, b) => { $('status').textContent = 'Đang đọc ' + a + '/' + b + ' file…'; });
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
    const flagged = inv.filter(flaggedLevel).length;
    $('status').textContent = inv.length ? 'Đã đọc xong.' : 'Không tìm thấy hóa đơn nào trong các file đã chọn.';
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
      a.download = 'bang-ke-hoa-don-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.xlsx';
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
