(function () {
  'use strict';
  if (window.QUA_CU) return;
  const H = window.HoaDon, $ = (id) => document.getElementById(id);
  const element = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const fail = (s) => { throw new Error(s); };
  const names = { no: 'Số hóa đơn', mst: 'MST đối tác', serial: 'Ký hiệu', date: 'Ngày lập', net: 'Chưa thuế', tax: 'Tiền thuế', total: 'Tổng thanh toán', currency: 'Tiền tệ', status: 'Trạng thái', kind: 'Loại hóa đơn', form: 'Mẫu số' };
  const moneyKeys = ['net', 'tax', 'total'];
  const clean = (v) => String(v ?? '').trim();
  const fold = (v) => clean(v).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
  const number = (v) => clean(v).replace(/^0+(?=\d)/, '');
  const taxId = (v) => clean(v).replace(/[\s-]/g, '');
  const series = (v) => clean(v).toUpperCase().replace(/\s/g, '');
  const format = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 21 });
  // Công thức Excel để lại nhiễu rất nhỏ, ví dụ 1,0000000000582 thay cho 1. Chênh tới 0,000001 coi là bằng nhau.
  const EPS = 0.000001;
  const tidy = (v) => v == null || Number.isInteger(v) ? v : Number(v.toFixed(6));
  const minus = (a, b) => { const d = H.sum([a, -b]); return Math.abs(d) <= EPS ? 0 : tidy(d); };
  const pretty = (v) => v == null ? '—' : format.format(tidy(v));
  const raw = (cell) => cell?.err ? (cell.v || cell.err) : cell?.v ?? '';
  const text = (cell) => String(raw(cell));
  // Tiêu đề hai tầng: ô "Số" nằm dưới ô gộp "Hóa đơn" được đọc là "Số Hóa đơn".
  function title(cells, above, k) {
    const own = text(cells[k]), up = above?.[k];
    return up && !cells[k]?.inherited && (up.across || up.merged) && /^(so|ngay|ngay thang|so hieu|ky hieu|mau so|mst|ma so thue)$/.test(fold(own)) ? own + ' ' + text(up) : own;
  }
  const TOTAL = /thanh toan|tong cong|sau thue|^tong( tien)?$|^total$/;
  const NOT_DUE = /hinh thuc|phuong thuc|(^| )(da (thanh toan|tra|chi|thu)|con (phai|lai|no)|tam ung|dat coc)( |$)/;
  // Hàng tiêu đề con nằm ngay dưới: ô nào cũng là chữ. Dòng dữ liệu luôn có ô bắt đầu bằng con số.
  const wordy = (cells) => {
    const own = (cells || []).filter((c) => c && !c.inherited && clean(raw(c)));
    return own.length > 1 && own.every((c) => !c.err && typeof c.v === 'string' && /^[^\p{L}\d]*\p{L}/u.test(c.v));
  };
  const next = (rows, at) => rows[at + 1]?.n === rows[at]?.n + 1 && wordy(rows[at + 1].cells) ? rows[at + 1].cells : null;
  function guess(cells, above, below) {
    const found = {}, strong = {}, due = [];
    const width = below ? Math.max(cells.length, below.length) : cells.length;
    for (let i = 0; i < width; i++) {
      let s = fold(title(cells, above, i)), group = above?.[i]?.across || above?.[i]?.span ? fold(text(above[i])) : '';
      const sub = below?.[i];
      if (sub && !sub.inherited && clean(raw(sub))) {
        // Ô tiêu đề phủ nhiều cột con: tên cột con mới cho biết đó là tiền gì. Tệp CSV không có ô gộp, chỉ thấy ô trống bên phải.
        let k = i;
        while (k > 0 && !text(cells[k])) k--;
        if (cells[i]?.across || cells[i]?.span || k < i || !text(cells[i + 1])) { group = fold(text(cells[k])); s = fold(text(sub)); }
      }
      let key;
      if (/^(so (hoa don|hd|hdon)|shdon|invoice no|so ct|so (hieu )?chung tu)( |$)/.test(s)) key = 'no';
      else if (/^(mst|ma so thue|ma thue|tax id)( |$)/.test(s)) {
        if (!s.includes($('mode').value === 'buyer' ? 'ban' : 'mua')) key = 'mst';
      } else if (/^(ky hieu|khhdon|kh hd|seri)/.test(s) && !s.includes('mau')) key = 'serial';
      else if (/^(mau so|ky hieu mau|khmshdon)/.test(s)) key = 'form';
      else if (/^ngay/.test(s)) key = 'date';
      else if (/^(tien te|loai tien|don vi tien|dvtte|currency)/.test(s)) key = 'currency';
      else if (/^(trang thai|tinh trang)/.test(s)) key = 'status';
      else if (/^loai hoa don/.test(s)) key = 'kind';
      else if (/chua (co )?thue|truoc thue|^tien hang|^doanh so|^net$/.test(s)) key = 'net';
      else if ((/tien thue|^thue$|^vat$|^tax$/.test(s) || (/^thue (gtgt|vat|gia tri gia tang)( |$)/.test(s) && !/khong|nhap khau/.test(s) && !text(cells[i] || sub).includes('%'))) && !s.includes('suat')) key = 'tax';
      else if (TOTAL.test(s) && !NOT_DUE.test(s)) key = 'total';
      else if (TOTAL.test(group) && /^(phai (tra|thanh toan|thu)|cong|tong so|co thue|gom thue)$/.test(s)) key = 'total';
      if (moneyKeys.includes(key) && NOT_DUE.test(group)) key = '';
      if (key === 'total' && TOTAL.test(group)) due.push(i);
      // "Số hóa đơn" và "Ngày hóa đơn" thắng "Số chứng từ" và "Ngày ghi sổ" dù đứng sau.
      const exact = (key === 'no' && !/ct|chung tu/.test(s)) || (key === 'date' && /lap|hoa don|hd/.test(s));
      if (key && (found[key] == null || (exact && !strong[key]))) { found[key] = i; strong[key] = exact; }
    }
    // Hai cột con cùng có thể là tổng phải trả: để trống cho người dùng chọn.
    if (due.length > 1 && due.includes(found.total)) delete found.total;
    return found;
  }
  // Sổ chi tiết 1331 hoặc 3331 ghi tiền thuế ở cột phát sinh Nợ hoặc Có, không có cột tên "Tiền thuế".
  function guessLedger(rows, header) {
    const at = rows.indexOf(header), above = rows[at - 1]?.cells, g = guess(header.cells, above, next(rows, at));
    if (moneyKeys.some((k) => g[k] != null)) return g;
    const buyer = $('mode').value === 'buyer', account = buyer ? /(^| )3331\d*( |$)/ : /(^| )133\d?( |$)/;
    if (!rows.slice(0, at).some((r) => r.cells.some((c) => account.test(fold(text(c)))))) return g;
    const side = buyer ? 'co' : 'no';
    const k = header.cells.findIndex((c, i) => {
      const s = fold(text(c));
      return new RegExp('^(so )?(phat sinh|ps) ' + side + '$').test(s) || (s === side && fold(text(above?.[i])).includes('phat sinh'));
    });
    if (k >= 0) g.tax = k;
    return g;
  }
  function guessHeader(rows) { return bestHeader(rows).n; }
  function bestHeader(rows) {
    let best = -1, n = rows[0]?.n || 1, at = 0;
    for (const [k, row] of rows.slice(0, 60).entries()) {
      const g = guess(row.cells, rows[k - 1]?.cells);
      const score = Object.keys(g).length + (g.no != null ? 3 : 0) + (g.mst != null ? 2 : 0);
      if (score > best) { best = score; n = row.n; at = k; }
    }
    // Tiêu đề hai tầng: hàng con nói rõ hơn, miễn là vẫn còn thấy cột số hóa đơn và MST qua ô gộp dọc.
    const sub = next(rows, at), top = rows[at]?.cells;
    if (sub && top.some((c) => c?.span)) {
      const g = guess(top, rows[at - 1]?.cells), h = guess(sub, top);
      if (h.no != null && (h.mst != null || g.mst == null)) n = rows[at + 1].n;
    }
    return { n, best };
  }
  function parseMoney(v, en) {
    if (typeof v === 'number') return v;
    let s = clean(v).replace(/\s*(vnđ|vnd|đồng|đ|₫)$/i, '').replace(/(\d)[\s\u00a0\u202f](?=\d{3}(\D|$))/g, '$1');
    if (/^-+$/.test(s)) return 0;
    if (/^\(\s*\d.*\)$/.test(s)) s = '-' + s.slice(1, -1).trim();
    // "1,234" trong kiểu 1.234,56 gần như chắc chắn là chọn nhầm kiểu số.
    if ((en ? /^[+-]?\d{1,3}\.\d{3}$/ : /^[+-]?\d{1,3},\d{3}$/).test(s)) return null;
    if (!en) s = s.replace(/[.,]/g, (x) => x === '.' ? ',' : '.');
    if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s)) return null;
    const num = s.replace(/,/g, '');
    if (num.replace(/\D/g, '').replace(/^0+/, '').length > 15 || Math.abs(+num) >= 1e15) return null;
    return +num;
  }
  function parseDate(v, epoch) {
    let s = clean(v);
    // Ô ngày để định dạng General chỉ còn số ngày của Excel, ví dụ 46357 là 01/12/2026.
    if (/^\d{5}(\.\d+)?$/.test(s) && +s > 30000 && +s < 80000) s = new Date(Date.UTC(1899, 11, 30) + (Math.floor(+s) + (epoch ? 1462 : 0)) * 86400000).toISOString().slice(0, 10);
    const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?:[ T]+\d{1,2}:.*)?$/.exec(s);
    const iso = m ? [m[3].padStart(4, '20'), m[2].padStart(2, '0'), m[1].padStart(2, '0')].join('-') : s.split(/[ T]/)[0];
    const d = new Date(iso + 'T00:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0, 10) === iso ? iso : '';
  }

  const left = side('a'), right = side('b');
  let result, filter = '', pageIndex = 0;
  function side(id) {
    const box = $(id);
    return { box, setup: box.querySelector('.setup'), info: box.querySelector('.info'), input: box.querySelector('input'), revision: 0 };
  }
  function reset() {
    result = null;
    $('results').hidden = $('save').hidden = true;
    $('output').replaceChildren();
    $('compare').disabled = !(left.ready && right.ready);
    $('status').className = '';
    $('status').textContent = $('compare').disabled ? 'Chọn dữ liệu ở cả hai bên rồi kiểm tra các cột được gợi ý.' : 'Kiểm tra dòng tiêu đề, mã số thuế và cột tiền trước khi đối chiếu.';
  }
  function message(s, msg, bad = false) {
    s.info.textContent = msg;
    s.info.classList.toggle('error', bad);
  }
  function field(container, key, title, options, value) {
    const label = element('label', title);
    const input = element(options ? 'select' : 'input');
    input.dataset.key = key;
    if (options) {
      for (const [v, txt] of options) {
        const opt = element('option', txt);
        opt.value = v; input.append(opt);
      }
    } else { input.type = 'number'; input.min = '1'; input.max = String(H.LIMITS.excelRows); }
    input.value = value;
    label.append(input); container.append(label);
    return input;
  }
  function table(container, headers, rows, classes = [], preview = false) {
    const wrap = element('div', null, preview ? 'scroll preview' : 'scroll');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', preview ? 'Xem trước dữ liệu' : 'Danh sách trong nhóm đang chọn');
    const t = element('table'), tr = t.createTHead().insertRow(), body = t.createTBody();
    headers.forEach((label, k) => tr.append(element('th', label, classes[k])));
    for (const data of rows) {
      const line = body.insertRow();
      headers.forEach((name, k) => {
        const td = line.insertCell();
        td.dataset.label = name;
        td.className = classes[k] || '';
        td.textContent = data[k] ?? '—';
      });
    }
    wrap.append(t); container.replaceChildren(wrap);
  }
  function columns(s) {
    reset();
    s.mapping.replaceChildren(); s.preview.replaceChildren(); s.ready = false;
    const n = +s.header.value;
    const header = s.rows.find((r) => r.n === n);
    if (!header) { message(s, 'Chọn dòng tiêu đề có dữ liệu.', true); reset(); return; }
    const rows = s.rows.filter((r) => r.n > n);
    const width = rows.reduce((w, r) => Math.max(w, r.cells.length), header.cells.length);
    if (width > 512) { message(s, 'Hơn 512 cột. Hãy tách vùng cần so sang trang tính riêng.', true); reset(); return; }
    const above = s.rows[s.rows.indexOf(header) - 1]?.cells;
    const labels = Array.from({ length: width }, (_, k) => H.col(k) + ' · ' + (title(header.cells, above, k) || 'Không tên'));
    const options = [['', 'Không chọn'], ...labels.map((v, k) => [k, v])];
    const g = guessLedger(s.rows, header);
    s.fields = {};
    for (const [k, title] of Object.entries(names)) {
      const label = k === 'mst' ? ($('mode').value === 'buyer' ? 'MST người mua' : 'MST người bán') : title;
      s.fields[k] = field(s.mapping, k, label, options, g[k] ?? '');
    }
    s.locale = field(s.mapping, 'decimal', 'Tiền dạng chữ', [['vi', '1.234,56'], ['en', '1,234.56']], 'vi');
    s.data = rows;
    const unread = (en) => rows.slice(0, 2000).reduce((t, r) => t + moneyKeys.filter((k) => {
      const c = g[k] == null ? null : r.cells[g[k]];
      return typeof c?.v === 'string' && clean(c.v) && parseMoney(c.v, en) === null;
    }).length, 0);
    if (unread(true) < unread(false)) s.locale.value = 'en';
    s.ready = rows.length > 0;
    message(s, rows.length + ' dòng dữ liệu. ' + s.notes.join(' '), !s.ready || s.notes.some((v) => v.includes('chưa có giá trị')));
    table(s.preview, ['Dòng', ...labels], rows.slice(0, 4).map((r) => [r.n, ...r.cells.map(text)]), [], true);
    reset();
  }
  async function sheet(s) {
    const ticket = ++s.revision;
    s.ready = false; s.mapping.replaceChildren(); s.preview.replaceChildren(); reset();
    message(s, 'Đang đọc trang tính…');
    try {
      const active = s.sheets[+s.sheet.value];
      const { list, notes, epoch } = await active.load(s.delim?.value);
      if (s.revision !== ticket) return;
      s.rows = list; s.notes = notes; s.epoch = epoch; s.sheetName = active.name;
      s.header.value = guessHeader(list);
      if (!list.length) fail('Trang trống. Hãy chọn trang khác.');
      columns(s);
    } catch (e) { if (ticket === s.revision) message(s, e.message, true); }
  }
  // Sổ thường có trang bìa: chọn trang đang hiện có dòng tiêu đề giống bảng hóa đơn nhất.
  // avoid: trang mà bên kia đang dùng trong cùng một tệp. Chỉ tránh khi còn trang khác có cột số hóa đơn.
  async function bestSheet(sheets, avoid) {
    let at = Math.max(0, sheets.findIndex((t) => !t.hidden)), top = -1, other = null, high = 3;
    if (sheets.length === 1) return at;
    for (const [n, t] of sheets.slice(0, 15).entries()) {
      if (t.hidden) continue;
      try {
        const { best } = bestHeader((await t.load()).list);
        if (best > top) { top = best; at = n; }
        if (n !== avoid && best > high) { high = best; other = n; }
      } catch { /* trang lỗi sẽ báo khi người dùng chọn */ }
    }
    return at === avoid && other !== null ? other : at;
  }
  async function openSide(s, files = Array.from(s.input.files)) {
    const ticket = ++s.revision;
    s.ready = false; s.setup.replaceChildren(); s.xml = null; s.fields = null; s.delim = null; reset();
    message(s, '');
    if (!files.length) return;
    message(s, 'Đang đọc dữ liệu…');
    try {
      if (s === left && files.every((f) => /\.(xml|zip)$/i.test(f.name))) {
        const r = await H.readFiles(files);
        if (ticket !== s.revision) return;
        s.xml = r.originals;
        s.ready = !!s.xml.length;
        message(s, s.xml.length + ' hóa đơn' + (r.duplicates.length ? ', gồm ' + r.duplicates.length + ' bản trùng' : '') + '.'
          + (r.errors.length ? ' ' + r.errors.length + ' mục không đọc được.' : '') + (r.ignored ? ' Bỏ qua ' + r.ignored + ' tệp không phải hóa đơn.' : ''), !!r.errors.length || !s.ready);
        if (r.errors.length) {
          const d = element('details');
          d.append(element('summary', 'Các mục không đọc được'));
          for (const e of r.errors) d.append(element('p', e.source + ' · ' + e.message));
          s.setup.append(d);
        }
        s.errors = r.errors; s.dropped = r.duplicates; s.kept = new Set(r.invoices);
        if (s.ready) {
          const preview = element('div');
          table(preview, ['Số HĐ', 'Ký hiệu', 'MST bán', 'MST mua', 'Tổng', 'Tiền tệ'],
            s.xml.slice(0, 4).map((i) => [i.no, i.serial, i.sellerTax, i.buyerTax, pretty(i.total), i.currency]), [], true);
          s.setup.append(preview);
        }
        reset(); return;
      }
      if (files.length !== 1) fail('Chọn nhiều XML, ZIP hoặc chỉ một bảng Excel, CSV.');
      const sheets = await window.DocSo(files[0]);
      const id = [files[0].name, files[0].size, files[0].lastModified].join('|'), twin = s === left ? right : left;
      const chosen = await bestSheet(sheets, !twin.xml && twin.fields && twin.id === id ? +twin.sheet.value : -1);
      if (ticket !== s.revision) return;
      s.sheets = sheets; s.file = files[0].name; s.id = id;
      const top = element('div', null, 'fields');
      s.sheet = field(top, 'sheet', 'Trang tính', sheets.map((t, n) => [n, t.name + (t.hidden ? ' (ẩn)' : '')]),
        chosen);
      s.header = field(top, 'header', 'Dòng tiêu đề', null, 1);
      if (sheets[0].delim) s.delim = field(top, 'delim', 'Dấu phân cách', [[';', 'Chấm phẩy'], [',', 'Phẩy'], ['\t', 'Tab']], sheets[0].delim);
      s.mapping = element('div', null, 'fields'); s.preview = element('div');
      s.setup.append(top, s.mapping, element('p', 'Xem trước tối đa 4 dòng. Kéo ngang để xem thêm cột.'), s.preview);
      s.sheet.onchange = () => sheet(s);
      if (s.delim) s.delim.onchange = () => sheet(s);
      s.header.oninput = () => columns(s);
      await sheet(s);
    } catch (e) { if (ticket === s.revision) message(s, e.message, true); }
  }
  for (const s of [left, right]) {
    s.input.onchange = () => {
      // Đang có dữ liệu giả thì xóa cả bên kia, tránh so tệp thật với tệp giả.
      if (!$('demoNote').hidden) { $('demoNote').hidden = true; openSide(s === left ? right : left, []); }
      openSide(s);
    };
    s.setup.addEventListener('change', reset);
  }
  // Thả tệp trượt ra ngoài ô thì trình duyệt bật một thẻ trống, tệp không được nhận.
  addEventListener('dragover', (e) => { if (e.target.type !== 'file') e.preventDefault(); });
  addEventListener('drop', (e) => {
    if (e.target.type === 'file') return;
    e.preventDefault();
    const s = [left, right].find((x) => x.box.contains(e.target));
    if (!s || !e.dataTransfer?.files.length) return;
    s.input.files = e.dataTransfer.files;
    s.input.dispatchEvent(new Event('change'));
  });
  $('mode').onchange = () => {
    for (const s of [left, right]) if (!s.xml && s.fields && s.ready) {
      const g = guessLedger(s.rows, s.rows.find((r) => r.n === +s.header.value));
      s.fields.mst.parentElement.firstChild.textContent = $('mode').value === 'buyer' ? 'MST người mua' : 'MST người bán';
      s.fields.mst.value = g.mst ?? '';
      s.fields.tax.value = g.tax ?? '';
    }
    reset();
  };
  // ---------- Chuẩn hóa từng dòng của hai bên ----------
  const ORDER = [['diff', 'Lệch tiền'], ['left', 'Chỉ có ở hóa đơn'], ['right', 'Chỉ có trong sổ'], ['unsure', 'Không chắc'],
    ['none', 'Không có số hóa đơn'], ['skip', 'Không đem so'], ['ok', 'Khớp']];
  const groupName = Object.fromEntries(ORDER);
  const HINT = {
    diff: 'Tiền hai bên khác nhau. Lệch bằng tiền trên hóa đơn trừ tiền trong sổ; số dương nghĩa là sổ đang ghi ít hơn.',
    left: 'Không thấy số và MST này trong sổ. Có thể chưa hạch toán, ghi sai số hoặc thuộc kỳ khác.',
    right: 'Không thấy số và MST này ở bên hóa đơn. Có thể thiếu file hóa đơn hoặc sổ ghi sai số.',
    unsure: 'Thiếu thông tin hoặc có nhiều khả năng ghép. Cần người xem lại.',
    none: 'Thường là dòng tổng, số dư hoặc bút toán khác. Kiểm tra xem có dòng nào quên ghi số hóa đơn không.',
    skip: 'Bản trùng, bản đã hủy hoặc bị thay thế, phiếu kho và ngoại tệ. Không cộng vào kết quả.',
    ok: 'Số hóa đơn, MST và các cột tiền đã chọn đều khớp.',
  };
  const serialKey = (v) => series(v).replace(/^[1-9](?=[CK]\d{2}[A-Z])/, '');
  // Excel hay làm mất số 0 đầu của MST 10 số, MST chi nhánh 13 số và mã định danh 12 số (mã này luôn bắt đầu bằng 0).
  // N/A, -, "không có", 0000000000: chỉ là chữ giữ chỗ, coi như không ghi MST.
  const taxKey = (v) => { const s = taxId(v); if (!/[1-9]/.test(s)) return ''; return /^(\d{9}|\d{11}|[1-9]\d{11})$/.test(s) ? '0' + s : s; };
  // Ký hiệu như $, €, 元 là ngoại tệ dù không có chữ cái Latinh nào. Ô chỉ có dấu gạch là chưa ghi loại tiền.
  const noCurrency = (v) => !/[\p{L}\p{N}\p{Sc}]/u.test(clean(v));
  const foreign = (v) => !noCurrency(v) && (/(?!₫)\p{Sc}/u.test(v) || !/^((vnd|d|dong|viet nam dong|dong viet nam|vn dong|dong vn)( |$))*$/.test(fold(v)) || (!fold(v) && !/₫/.test(v)));
  const STORE = 'Phiếu xuất kho, không phải hóa đơn bán hàng';
  // Đọc cột Trạng thái và Loại hóa đơn. "Hóa đơn thay thế" và "Chưa bị hủy" vẫn đem so.
  function dead(v) {
    const s = fold(v).replace(/(^| )(khong|chua)( (da|bi|duoc|he|tung|phai|la))* (huy( bo)?|xoa( bo)?|thay the|phieu xuat kho)(?= |$)/g, ' ').trim()
      .replace(/(?<!(bi|duoc) )thay the (cho )?(hoa don|hd|so)( .*|$)/, '').replace(/duoc thay the cho .*/, '');
    if (/(?<!kiem )phieu xuat kho/.test(s)) return STORE;
    return /(bi|duoc) thay the|thay the boi|(da|bi) (huy|xoa)|huy bo|xoa bo|^((hoa don|hd) )?(huy|xoa)( |$)/.test(s) ? 'x' : '';
  }

  // Bỏ dấu thì "Công tháng 12" (tiền công) và "Cống" giống "Cộng", nên phải xem lại chữ gốc.
  const totalWord = (v) => /^[^\p{L}]*(t[oổ]ng|c[oộ]ng)(?!\p{L})/iu.test(clean(v).normalize('NFC'));

  // Nhãn dòng tổng chiếm nguyên ô, ví dụ "Tổng cộng:" hay "Cộng tháng 12". Tên như "Tổng công ty Giả", "Cộng Hòa" không khớp.
  const totalLabel = (v) => typeof v === 'string' && v.length < 60 && totalWord(v) && /^((tong )?cong|tong( so| tien| so tien)?( thanh toan)?|cong (so )?phat sinh|cong tien hang|(tong )?cong (ngay|thang|quy|nam|ky)( [0-9ivx]+)*( nam \d+)?|cong (mang|chuyen) sang)$/.test(fold(v));

  function xmlRecords(s) {
    const mstKey = $('mode').value === 'buyer' ? 'buyerTax' : 'sellerTax';
    const dropped = new Map(s.dropped.map((d) => [d.source, d.first]));
    return s.xml.map((i) => {
      const r = { source: i.source, n: null, no: i.no, mst: i[mstKey], serial: i.serial, form: i.form, date: i.date, rawDate: i.rawDate,
        net: i.net, tax: i.tax, total: i.total, bad: [], skip: '', plain: i.form === '2',
        warn: i.issues.map((m) => m[1]).filter((m) => /^(Hóa đơn tích hợp biên lai|Thay thế nhiều hóa đơn theo bảng kê|Hóa đơn nhiều tỷ giá)/.test(m)) };
      if (!s.kept.has(i)) r.skip = 'Bản trùng của ' + (dropped.get(i.source) || 'file khác');
      else if (i.form === '6') r.skip = STORE;
      else if (i.issues.some((m) => m[1].startsWith('Đã bị thay thế'))) r.skip = 'Hóa đơn gốc đã bị thay thế';
      else if (foreign(i.currency)) r.skip = 'Ngoại tệ ' + i.currency;
      else if (noCurrency(i.currency)) r.bad.push('thiếu loại tiền');
      if (i.issues.some((m) => /^(Không đọc được số|Thẻ lặp|Số vượt)/.test(m[1]))) r.bad.push('file XML có số không đọc được');
      return r;
    });
  }
  function tableRecords(s) {
    const at = {};
    for (const k of Object.keys(names)) at[k] = s.fields[k].value === '' ? null : +s.fields[k].value;
    const en = s.locale.value === 'en';
    // Các dòng có số hóa đơn, để biết một công thức cộng có phủ dòng hóa đơn nào không.
    const numbered = s.data.filter((r) => /\d/.test(text(r.cells[at.no]))).map((r) => r.n);
    const holds = ([a, b]) => {
      let lo = 0, hi = numbered.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (numbered[mid] < a) lo = mid + 1; else hi = mid; }
      return numbered[lo] <= b;
    };
    const areas = new Map();
    const list = s.data.map(({ n, cells }) => {
      const r = { source: s.file, n, bad: [], skip: '', cells };
      const pick = (k) => {
        const c = at[k] == null ? null : cells[at[k]];
        if (!c || c.across) return '';
        if (c.err) { r.bad.push(names[k].toLowerCase() + ' bị lỗi: ' + c.err); return ''; }
        return clean(c.v);
      }
      r.no = pick('no'); r.mst = pick('mst'); r.serial = pick('serial'); r.form = pick('form');
      r.rawDate = pick('date'); r.date = parseDate(r.rawDate, s.epoch);
      for (const k of moneyKeys) {
        const c = at[k] == null ? null : cells[at[k]];
        r[k] = null;
        if (c?.area) { const id = k + '|' + c.area; if (!areas.has(id)) areas.set(id, []); areas.get(id).push(r); }
        if (!c || c.inherited) continue;
        if (c.sums?.some(holds)) r.summed = true;
        if (c.err) { r.bad.push(names[k].toLowerCase() + ': ' + c.err.toLowerCase()); continue; }
        if (clean(c.v) === '') continue;
        r[k] = parseMoney(c.v, en);
        if (r[k] === null) r.bad.push(names[k].toLowerCase() + ' không đọc được: ' + clean(c.v).slice(0, 30));
      }
      const currency = pick('currency'), marks = ['status', 'kind'].map((k) => [names[k], pick(k)]);
      const off = marks.map(([name, v]) => { const d = dead(v); return d === 'x' ? name + ': ' + v : d; }).find(Boolean);
      const form = kindOf(r);
      const total = cells.some((c) => c && !c.err && !c.inherited && totalLabel(c.v)) || (!taxKey(r.mst) || cells[at.mst].inherited) && cells.some((c) => c && !c.err && !c.inherited && totalWord(c.v) && /^(tong|cong|tong cong|cong (phat sinh|thang|quy|nam|mang sang|chuyen sang).*)$|^tong (cong|so)(?! ty)/.test(fold(c.v)));
      const filled = cells.map((c) => clean(raw(c))).filter(Boolean);
      // Mẫu bảng kê có dòng [1] [2] [3]… ngay dưới tiêu đề.
      const ruler = filled.length > 3 && filled.every((v, k) => /^[[(]?\d{1,2}[\])]?$/.test(v) && (!k || +v.replace(/\D/g, '') === +filled[k - 1].replace(/\D/g, '') + 1));
      if (total) r.none = 'Dòng tổng';
      else if (r.summed) r.none = 'Dòng tổng, tiền là công thức cộng các dòng khác';
      else if (ruler) { r.none = 'Dòng đánh số cột'; r.bad = []; for (const k of moneyKeys) r[k] = null; }
      else if (!/\d/.test(r.no) && !r.bad.some((b) => b.startsWith('số hóa đơn'))) r.none = r.no ? 'Ô số hóa đơn không có chữ số: ' + r.no.slice(0, 40) : 'Ô số hóa đơn trống';
      else if (form === '6') r.skip = STORE;
      else if (off) r.skip = off;
      else if (foreign(currency)) r.skip = 'Ngoại tệ ' + currency;
      else if (at.currency != null && noCurrency(currency)) r.bad.push('ô tiền tệ trống');
      return r;
    });
    // Một ô tiền gộp qua nhiều hóa đơn: không biết mỗi hóa đơn bao nhiêu.
    for (const [id, all] of areas) {
      const rows = all.filter((r) => !r.none), many = (f) => new Set(rows.map(f).filter(Boolean)).size > 1;
      if (!many((r) => number(r.no)) && !many((r) => taxKey(r.mst)) && !many((r) => serialKey(r.serial))) continue;
      const [k, area] = id.split('|');
      for (const r of rows) { r.shared = true; r.bad.unshift('ô ' + names[k].toLowerCase() + ' gộp chung các dòng ' + area.replace(':', ' đến ') + ' của nhiều hóa đơn, không biết mỗi hóa đơn bao nhiêu'); }
    }
    return list;
  }

  // Chữ số mẫu: đứng đầu ký hiệu (1C26TAA) hoặc ở cột mẫu số.
  const formOf = (r) => [/^[1-9](?=[CK]\d{2}[A-Z])/.exec(series(r.serial))?.[0] || '', /^[1-9]$/.test(clean(r.form)) ? clean(r.form) : ''];
  const kindOf = (r) => { const [a, b] = formOf(r); return a && b && a !== b ? '' : a || b; };

  // ---------- So khớp ----------
  function compare(L, R, fields, buyerMode) {
    const items = [];
    const total = (list, k) => { const v = list.map((r) => r[k]).filter((x) => x !== null); return v.length ? H.sum(v) : null; };
    const item = (group, l, r, notes = []) => {
      const amounts = {};
      for (const k of fields) {
        const a = total(l, k), b = total(r, k);
        amounts[k] = [a, b, a !== null && b !== null ? minus(a, b) : null];
      }
      const it = { group, L: l, R: r, amounts, notes };
      items.push(it);
      return it;
    };
    const lines = (list) => list.slice(0, 5).map((r) => r.n ?? r.source).join(', ') + (list.length > 5 ? '…' : '');
    for (const r of [...L, ...R]) {
      r.kNo = number(r.no); r.kMst = taxKey(r.mst); r.kSer = serialKey(r.serial);
      const [a, b] = formOf(r);
      r.kForm = r.form0 = a || b; r.kSer0 = r.kSer;
      if (a && b && a !== b) r.bad.push('ký hiệu ghi mẫu số ' + a + ' nhưng cột mẫu số ghi ' + b);
      if (!r.n && !r.no) r.none = 'File XML không ghi số hóa đơn';
      if (r.kMst && r.kMst !== taxId(r.mst)) r.fixed = true;
    }
    const index = (list, key) => {
      const m = new Map();
      for (const r of list) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
      return m;
    };
    const active = (list, isLeft) => list.filter((r) => {
      if (r.none || r.skip) { item(r.none ? 'none' : 'skip', isLeft ? [r] : [], isLeft ? [] : [r], [r.none || r.skip]); return false; }
      if (!/^\d+$/.test(r.kNo)) { item('unsure', isLeft ? [r] : [], isLeft ? [] : [r], [r.no ? 'Số hóa đơn có ký tự khác chữ số nên không ghép được' : r.bad.join('; ')]); return false; }
      return true;
    });
    const la = active(L, true), ra = active(R, false);

    // So một hóa đơn với các dòng sổ đã chắc cùng khóa.
    function judge(l, rows, notes = []) {
      const inv = l[0], bad = [...new Set([...l, ...rows].flatMap((r) => r.bad))];
      let differ = false, gap = false, compared = 0;
      if (rows.length > 1) notes.push('Sổ gộp ' + rows.length + ' dòng');
      if ([...l, ...rows].some((r) => r.fixed)) notes.push('MST thiếu số 0 đầu, đã tự thêm khi so');
      for (const k of fields) {
        const a = inv[k], b = total(rows, k), name = names[k].toLowerCase();
        if (a !== null && b !== null) {
          compared++;
          if (minus(a, b)) {
            differ = true;
            if (rows.length > 1 && a && rows.every((r) => r[k] !== null && !minus(r[k], a))) notes.push(rows.length + ' dòng sổ đều ghi ' + name + ' bằng đúng hóa đơn, có thể ghi lặp');
          }
        } else if (k === 'net' && a === null && inv.plain) notes.push('Hóa đơn bán hàng không tách tiền chưa thuế');
        else if (Math.abs(a || b || 0) > EPS) { gap = true; notes.push((a === null ? 'Hóa đơn' : 'Sổ') + ' không có ' + name); }
        else if (a !== null) notes.push('Sổ để trống ' + name + ', hóa đơn ghi 0');
        else if (b !== null && !(k === 'tax' && inv.plain)) notes.push('Hóa đơn để trống ' + name + ', sổ ghi 0');
      }
      const forms = [...new Set([...l, ...rows].map((r) => r.form0).filter(Boolean))].sort();
      if (forms.length > 1) notes.push('Mẫu số hóa đơn không giống nhau: ' + forms.join(', '));
      const dates = [...new Set(rows.map((r) => r.date).filter(Boolean))];
      const sameSerial = inv.kSer && rows.every((r) => r.kSer === inv.kSer);
      let year = false;
      if (inv.date && dates.length && dates.some((d) => d !== inv.date)) {
        notes.push('Ngày trong sổ khác ngày lập: ' + dates.slice(0, 3).map(showDate).join(', '));
        year = !sameSerial && dates.some((d) => d.slice(0, 4) !== inv.date.slice(0, 4));
        if (year) notes.push('Khác năm và không có ký hiệu để chắc là cùng một hóa đơn');
      }
      // Bên hóa đơn không ghi ngày thì vẫn phải xem sổ có đang gộp hai năm không. Cùng một ký hiệu thì chắc là cùng năm.
      const years = [...new Set(dates.map((d) => d.slice(0, 4)))].sort();
      if (!year && years.length > 1 && !(rows[0].kSer && rows.every((r) => r.kSer === rows[0].kSer))) {
        year = true;
        notes.push('Sổ có cùng số và MST ở các năm ' + years.join(', ') + ', không có ký hiệu để chắc là cùng một hóa đơn');
      }
      notes.push(...(inv.warn || []));
      // Không đọc được ngày thì không loại trừ được hóa đơn cùng số của năm khác.
      const odd = inv.rawDate && rows.some((r) => r.rawDate) ? [inv, ...rows].find((r) => r.rawDate && !r.date) : null;
      if (odd) {
        notes.push('Không đọc được ngày: ' + odd.rawDate.slice(0, 30));
        if (!sameSerial) { year = true; notes.push('Không có ký hiệu để chắc là cùng một hóa đơn'); }
      }
      if (bad.length) notes.push(...bad.slice(0, 4));
      if (!compared) notes.push('Không có cột tiền nào để so ở cả hai bên');
      const group = bad.length || year || forms.length > 1 || !compared ? 'unsure' : differ ? 'diff' : gap ? 'unsure' : 'ok';
      item(group, l, rows, notes);
    }
    const loneL = [], loneR = [];
    // Trong cùng số và MST, tách tiếp theo ký hiệu khi cả hai bên đều có.
    function settle(l, r) {
      // 1C26TAA và 2C26TAA là hai dãy số khác nhau. Chỉ xét khi mọi bản ghi đều có chữ số mẫu.
      const all = [...l, ...r];
      if (all.every((x) => x.kSer && x.kForm) && new Set(all.map((x) => x.kForm)).size > 1) for (const x of all) { x.kSer = x.kForm + x.kSer; x.kForm = ''; }
      if (!r.length) {
        if (l.length > 1) for (const [, same] of index(l, (x) => x.kSer + '|' + x.form)) {
          if (same.length > 1) item('unsure', same, [], ['Bên hóa đơn có ' + same.length + ' bản ghi cùng số, MST và ký hiệu; không thấy trong sổ']);
          else loneL.push(same);
        } else loneL.push(l);
        return;
      }
      if (!l.length) { for (const [, rows] of index(r, (x) => x.kSer)) loneR.push(rows); return; }
      const allSerial = [...l, ...r].every((x) => x.kSer);
      if (allSerial) {
        const lm = index(l, (x) => x.kSer), rm = index(r, (x) => x.kSer), restL = [], restR = [];
        for (const [k, a] of lm) {
          const b = rm.get(k);
          if (!b) restL.push(...a);
          else if (a.length > 1) item('unsure', a, b, ['Bên hóa đơn có ' + a.length + ' bản ghi cùng số, MST và ký hiệu']);
          else judge(a, b);
        }
        for (const [k, b] of rm) if (!lm.has(k)) restR.push(...b);
        if (restL.length && restR.length) item('unsure', restL, restR, ['Cùng số và MST nhưng khác ký hiệu']);
        else if (restL.length) settle(restL, []);
        else if (restR.length) settle([], restR);
        return;
      }
      if (l.length > 1) { item('unsure', l, r, ['Có ' + l.length + ' hóa đơn cùng số và MST, thiếu ký hiệu để phân biệt']); return; }
      const seen = new Set([...l, ...r].map((x) => x.kSer).filter(Boolean));
      if (seen.size > 1) item('unsure', l, r, ['Cùng số và MST nhưng ký hiệu không thống nhất']);
      else judge(l, r);
    }
    const key = (r) => r.kMst + '|' + r.kNo;
    const lFull = index(la.filter((r) => r.kMst), key), rFull = index(ra.filter((r) => r.kMst), key);
    for (const [k, l] of lFull) settle(l, rFull.get(k) || []);
    for (const [k, r] of rFull) if (!lFull.has(k)) settle([], r);

    // Thiếu MST: chỉ ghép chắc với hóa đơn bán ra khi số và ký hiệu là duy nhất. Còn lại để người xem.
    const lNo = index(la, (r) => r.kNo), rNo = index(ra, (r) => r.kNo);
    const lm = index(la.filter((r) => !r.kMst), (r) => r.kNo), rm = index(ra.filter((r) => !r.kMst), (r) => r.kNo);
    const openL = index(loneL.flat(), (r) => r.kNo), openR = index(loneR.flat(), (r) => r.kNo);
    const taken = new Set();
    // Số và ký hiệu phải là duy nhất trên toàn bộ hai bên, kể cả bản ghi đã ghép bằng MST ở trên.
    const spotKey = (r) => number(r.no) + '|' + r.kSer0;
    const copies = new Set(left.xml ? L.filter((r) => /^Bản trùng/.test(r.skip)) : []);
    const everyL = index(L.filter((r) => !r.none && !copies.has(r)), spotKey), everyR = index(R.filter((r) => !r.none), spotKey);
    const alone = (one, rows) => [[everyL, [one]], [everyR, rows]].every(([all, mine]) =>
      (all.get(spotKey(one)) || []).every((x) => mine.includes(x) || (x.form0 && one.form0 && x.form0 !== one.form0)));
    for (const no of new Set([...lm.keys(), ...rm.keys()])) {
      let l = lm.get(no) || [], r = rm.get(no) || [];
      if (r.length) l = l.concat(openL.get(no) || []);
      if (lm.has(no)) r = r.concat(openR.get(no) || []);
      for (const x of [...l, ...r]) taken.add(x);
      if (buyerMode && l.length && r.length && [...l, ...r].every((x) => x.kSer)) {
        const a = index(l, (x) => x.kSer), b = index(r, (x) => x.kSer);
        for (const [k, one] of a) {
          const rows = b.get(k);
          // Hai MST khác nhau cùng ghi rõ thì không được coi là một hóa đơn.
          const msts = new Set([...one, ...(rows || [])].map((x) => x.kMst).filter(Boolean));
          if (!rows || one.length !== 1 || msts.size > 1 || !alone(one[0], rows)) continue;
          judge(one, rows, ['Thiếu MST, ghép theo số và ký hiệu']);
          l = l.filter((x) => !one.includes(x)); r = r.filter((x) => !rows.includes(x));
        }
      }
      if (!l.length || !r.length) {
        // Bên kia đã ghép hết: trả các bản ghi có MST về nhóm chỉ có một bên.
        for (const x of [...l, ...r]) if (x.kMst) taken.delete(x);
        l = l.filter((x) => !x.kMst); r = r.filter((x) => !x.kMst);
      }
      if (l.length && r.length) {
        const it = item('unsure', l, r, []);
        const same = fields.every((k) => !it.amounts[k][2]) && fields.some((k) => it.amounts[k][2] === 0);
        it.notes.push('Cùng số hóa đơn nhưng thiếu MST để ghép chắc' + (l.length > 1 ? ', có ' + l.length + ' hóa đơn cùng số' : same ? ', tiền bằng nhau' : ', tiền khác nhau'));
        continue;
      }
      for (const [list, isLeft, other] of [[l, true, rNo], [r, false, lNo]]) {
        if (!list.length) continue;
        const near = other.has(no);
        for (const [, same] of index(list, (x) => x.kMst + '|' + x.kSer)) {
          item(near || same.some((r) => r.shared) ? 'unsure' : isLeft ? 'left' : 'right', isLeft ? same : [], isLeft ? [] : same,
            [near ? 'Thiếu MST; số này trùng với bản ghi khác đã ghép ở bên kia' : 'Thiếu MST; bên kia không có số này']);
        }
      }
    }

    // Phần còn lại chỉ có một bên. Nêu dòng gần giống nhưng không tự ghép.
    const aside = (r) => r.skip || (/^Dòng tổng/.test(r.none) && /\d/.test(r.no));
    const skipL = index(L.filter(aside), (r) => taxKey(r.mst) + '|' + number(r.no));
    const skipR = index(R.filter(aside), (r) => taxKey(r.mst) + '|' + number(r.no));
    const money = fields.includes('total') ? 'total' : fields[0];
    const restL = loneL.filter((g) => !taken.has(g[0])), restR = loneR.filter((g) => !taken.has(g[0]));
    const byMst = (groups) => index(groups, (g) => g[0].kMst + '|' + tidy(total(g, money)));
    const byNo = (groups) => index(groups, (g) => g[0].kNo + '|' + tidy(total(g, money)));
    // Nhiều dòng cùng MST, cùng tiền dùng chung một danh sách gợi ý: chỉ ghép chữ một lần.
    const said = new Map();
    const brief = (groups) => { if (!said.has(groups)) said.set(groups, lines(groups.slice(0, 6).flat())); return said.get(groups); };
    const near = { left: [byMst(restR), byNo(restR), skipR], right: [byMst(restL), byNo(restL), skipL] };
    for (const [group, list] of [['left', restL], ['right', restR]]) for (const g of list) {
      const notes = [], v = tidy(total(g, money)), [m, n, skipped] = near[group];
      const twin = skipped.get(key(g[0]));
      const where = group === 'left' ? 'dòng sổ ' : 'hóa đơn ';
      if (g.length > 1) notes.push('Sổ gộp ' + g.length + ' dòng');
      const bad = [...new Set(g.flatMap((r) => r.bad))];
      notes.push(...bad.slice(0, 4));
      if (twin) notes.push((group === 'left' ? 'Sổ có dòng ' + lines(twin) : 'Bên hóa đơn có ' + lines(twin)) + ' cùng số và MST nhưng không đem so: ' + (twin[0].skip || twin[0].none));
      else if (v) {
        const a = m.get(g[0].kMst + '|' + v), b = n.get(g[0].kNo + '|' + v);
        if (a) notes.push('Gần giống ' + where + brief(a) + (group === 'left' ? '' : ' (số ' + a[0][0].no + ')') + ': cùng MST, cùng tiền, khác số hóa đơn');
        if (b) notes.push('Gần giống ' + where + brief(b) + ': cùng số, cùng tiền, khác MST');
      }
      item(twin || g.some((r) => r.shared) ? 'unsure' : group, group === 'left' ? g : [], group === 'left' ? [] : g, notes);
    }

    // Sổ chỉ ghi số hóa đơn ở dòng đầu, các dòng thuế suất sau để trống: nêu ra, không tự ghép.
    const spot = new Map(R.map((r, i) => [r, i]));
    for (const it of items) {
      if (it.group !== 'diff') continue;
      const rows = [...it.R], from = spot.get(it.R[it.R.length - 1]);
      for (let i = from + 1; i <= from + 10 && R[i]?.none === 'Ô số hóa đơn trống'; i++) {
        rows.push(R[i]);
        if (!fields.every((k) => !minus(total(rows, k) || 0, it.amounts[k][0] || 0))) continue;
        it.notes.push('Dòng sổ ' + R[from + 1].n + (i > from + 1 ? ' đến ' + R[i].n : '') + ' ngay bên dưới để trống số hóa đơn; cộng vào thì khớp. Nên điền số hóa đơn cho các dòng này rồi so lại');
        break;
      }
    }

    // Mỗi dòng của hai bên phải nằm đúng một nhóm.
    const outL = items.flatMap((i) => i.L), outR = items.flatMap((i) => i.R);
    if (outL.length !== L.length || new Set(outL).size !== L.length || outR.length !== R.length || new Set(outR).size !== R.length) {
      fail('Kiểm tra số dòng không đạt (' + outL.length + '/' + L.length + ' và ' + outR.length + '/' + R.length + '). Kết quả không dùng được, hãy báo lỗi cho tác giả.');
    }
    const rank = new Map(ORDER.map(([k], i) => [k, i]));
    const first = (i) => i.R[0]?.n ?? 0;
    // Trong nhóm Không chắc, mục đã bằng tiền xuống cuối để thấy ngay mục cần xem.
    const calm = (i) => +(i.group === 'unsure' && i.notes.some((n) => n.endsWith('tiền bằng nhau')));
    return items.sort((a, b) => rank.get(a.group) - rank.get(b.group) || calm(a) - calm(b) || first(a) - first(b));
  }

  // ---------- Hiển thị ----------
  const PAGE = 50;
  const nf = (v) => v.toLocaleString('vi-VN');
  const showDate = (d) => d.split('-').reverse().join('/');
  const uniq = (list) => [...new Set(list.filter(Boolean))];
  // Trên màn hình chỉ hiện một cách ghi cho mỗi giá trị; file Excel giữ đủ các cách ghi gốc.
  function show(it, k, same) {
    const seen = new Map();
    for (const r of [...it.L, ...it.R]) if (r[k] && !seen.has(r[same])) seen.set(r[same], r[k]);
    return [...seen.values()].slice(0, 4).join('\n');
  }
  const files = (it) => uniq(it.L.map((r) => r.source + (r.n ? ', dòng ' + r.n : '')));
  function amount([a, b, d], it) {
    if (a === null && b === null) return '—';
    if (it.L.length && it.R.length) return d === 0 ? pretty(a) : 'HĐ ' + pretty(a) + '\nSổ ' + pretty(b) + (d === null ? '' : '\nLệch ' + pretty(d));
    return pretty(it.L.length ? a : b);
  }
  const more = (list, n) => list.slice(0, n).join('\n') + (list.length > n ? '\n… và ' + (list.length - n) + ' mục khác' : '');
  const count = (group, sideKey) => result.items.filter((i) => i.group === group).reduce((t, i) => t + i[sideKey].length, 0);

  function draw() {
    const items = result.items.filter((i) => i.group === filter);
    const pages = Math.max(1, Math.ceil(items.length / PAGE));
    pageIndex = Math.min(pageIndex, pages - 1);
    for (const b of $('groups').children) b.setAttribute('aria-pressed', String(b.dataset.group === filter));
    $('note').textContent = HINT[filter];
    const heads = ['Số HĐ, ký hiệu', result.mstName, 'Ngày', ...result.fields.map((k) => names[k]), 'Dòng sổ', 'Hóa đơn', 'Ghi chú'];
    const cls = ['', '', '', ...result.fields.map(() => 'num'), '', '', 'reason'];
    table($('output'), heads, items.slice(pageIndex * PAGE, (pageIndex + 1) * PAGE).map((it) => [
      [show(it, 'no', 'kNo'), show(it, 'serial', 'kSer')].filter(Boolean).join('\n') || '—', show(it, 'mst', 'kMst') || '—', uniq([...it.L, ...it.R].map((r) => r.date ? showDate(r.date) : r.rawDate)).slice(0, 4).join('\n') || '—',
      ...result.fields.map((k) => amount(it.amounts[k], it)), more(it.R.map((r) => String(r.n)), 6) || '—', more(files(it), 3) || '—', it.notes.join('\n') || '—',
    ]), cls);
    $('page').textContent = 'Trang ' + (pageIndex + 1) + '/' + pages + ' · ' + nf(items.length) + ' mục';
    $('before').disabled = pageIndex === 0; $('after').disabled = pageIndex >= pages - 1;
    $('before').parentElement.hidden = pages === 1;
  }
  function audit() {
    const part = (k) => ORDER.map(([g, name]) => [count(g, k), name]).filter(([n]) => n).map(([n, name]) => nf(n) + ' ' + name.toLowerCase()).join(' + ') || '0';
    return 'Hóa đơn: ' + nf(result.L.length) + ' bản = ' + part('L') + '.\nSổ: ' + nf(result.R.length) + ' dòng = ' + part('R') + '.\nĐã kiểm tra, mỗi dòng nằm đúng một nhóm.'
      + (result.errors.length ? '\nCòn ' + nf(result.errors.length) + ' mục XML không đọc được, chưa nằm trong kết quả.' : '');
  }
  // Những điều làm cả bảng kết quả dễ bị hiểu nhầm.
  function cautions(L, R, fields) {
    const out = [], buyer = $('mode').value === 'buyer';
    const skipped = fields.includes('net') && fields.includes('tax') ? [] : moneyKeys.filter((k) => !fields.includes(k));
    const has = (s, k) => s.xml || s.fields[k].value !== '';
    const say = (list) => list.map((k) => k === 'net' ? 'tiền chưa thuế' : names[k].toLowerCase()).join(', ');
    if (skipped.length) out.push('Mới so ' + say(fields) + '. Còn ' + say(skipped) + ' chưa được so'
      + ' vì có bên không có hoặc chưa chọn cột. Hóa đơn nằm trong nhóm Khớp vẫn có thể lệch ở phần chưa so.');
    if (fields.length === 2 && !fields.includes('total')) {
      const extra = L.filter((r) => !r.skip && r.no && [r.net, r.tax, r.total].every((v) => typeof v === 'number') && minus(H.sum([r.net, r.tax]), r.total));
      if (extra.length) out.push('Tổng thanh toán chưa được so. Có ' + extra.length + ' hóa đơn mà tổng khác chưa thuế cộng thuế, ví dụ số ' + extra[0].no + ', nên nằm trong nhóm Khớp vẫn có thể lệch tổng.');
    }
    if (!has(left, 'mst') || !has(right, 'mst')) out.push('Một bên không có cột MST nên các dòng cùng số hóa đơn được xếp vào Không chắc, không báo Khớp.');
    const numbered = R.filter((r) => r.no && !r.none), odd = numbered.filter((r) => !/^\d+$/.test(number(r.no)));
    if (odd.length > 2 && odd.length > numbered.length / 2) out.push('Cột số hóa đơn bên sổ có vẻ là số chứng từ nội bộ (ví dụ ' + odd[0].no.slice(0, 20) + '), nên không ghép được. Hãy chọn cột ghi số hóa đơn, hoặc xuất lại sổ có cột này. Đừng coi các mục Chỉ có ở hóa đơn là chưa vào sổ.');
    else {
      const from = right.fields.no.selectedOptions[0].textContent.replace(/^[A-Z]+ · /, ''), s = fold(from);
      if (/(^| )(ct|chung tu)( |$)/.test(s) && !/hoa don|(^| )hd( |$)/.test(s)) out.push('Số hóa đơn bên sổ đang lấy từ cột “' + from + '”. Nếu cột này là số phiếu nội bộ thì mọi kết quả, kể cả Khớp, đều không dùng được. Hãy mở vài dòng xem có đúng số trên hóa đơn không, hoặc xuất lại sổ có cột số hóa đơn.');
    }
    if (left.xml) {
      const own = new Map(), add = (m) => m && own.set(m, (own.get(m) || 0) + 1);
      for (const i of left.xml) { add(taxKey(i.sellerTax)); if (taxKey(i.buyerTax) !== taxKey(i.sellerTax)) add(taxKey(i.buyerTax)); }
      const [me] = [...own].sort((a, b) => b[1] - a[1])[0] || [];
      const [here, there] = buyer ? ['sellerTax', 'buyerTax'] : ['buyerTax', 'sellerTax'];
      const wrong = left.xml.filter((i) => me && taxKey(i[there]) === me && taxKey(i[here]) !== me);
      const right = left.xml.some((i) => me && taxKey(i[here]) === me);
      const partners = new Set(wrong.map((i) => taxKey(i[here])).filter(Boolean));
      if (wrong.length && (right || partners.size > 1)) out.push((right ? 'Có ' + wrong.length : 'Cả ' + wrong.length) + ' hóa đơn có vẻ là ' + (buyer ? 'mua vào' : 'bán ra') + ' của MST ' + me + ', trong khi bạn đang chọn ' + (buyer ? 'Bán ra' : 'Mua vào')
        + (right ? '. Các hóa đơn này sẽ hiện như chưa có trong sổ. Hãy bỏ chúng ra rồi đối chiếu lại.' : '. Hãy đổi mục Loại hóa đơn rồi đối chiếu lại.'));
    }
    return out;
  }
  function run() {
    reset();
    try {
      for (const [s, name] of [[left, 'hóa đơn'], [right, 'sổ']]) {
        if (s.xml) continue;
        if (s.fields.no.value === '') fail('Chọn cột Số hóa đơn ở bên ' + name + '.');
        const used = Object.values(s.fields).map((f) => f.value).filter((v) => v !== '');
        if (new Set(used).size !== used.length) fail('Bên ' + name + ' có một cột đang được chọn cho hai mục.');
      }
      if (!left.xml && left.id === right.id && left.sheet.value === right.sheet.value && left.fields.no.value === right.fields.no.value) {
        fail('Hai bên đang là cùng một trang tính (' + right.file + ', trang ' + right.sheetName + ') nên lúc nào cũng khớp. Hãy chọn trang khác hoặc tệp khác ở một bên.');
      }
      const has = (s, k) => s.xml || s.fields[k].value !== '';
      const fields = moneyKeys.filter((k) => has(left, k) && has(right, k));
      if (!fields.length) {
        const none = [[right, 'sổ'], [left, 'hóa đơn']].find(([s]) => !moneyKeys.some((k) => has(s, k)));
        fail((none ? 'Bên ' + none[1] + ' chưa chọn cột tiền nào. ' : 'Hai bên chưa chọn chung cột tiền nào. ') + 'Chọn ít nhất một trong ba mục Chưa thuế, Tiền thuế, Tổng thanh toán. Với sổ chi tiết 1331, chọn cột phát sinh Nợ ở mục Tiền thuế.');
      }
      const L = left.xml ? xmlRecords(left) : tableRecords(left), R = tableRecords(right);
      const buyer = $('mode').value === 'buyer';
      const items = compare(L, R, fields, buyer);
      result = { items, L, R, fields, errors: left.xml ? left.errors : [], cautions: cautions(L, R, fields), mstName: buyer ? 'MST người mua' : 'MST người bán' };
      $('groups').replaceChildren();
      const sizes = new Map(ORDER.map(([g]) => [g, items.filter((i) => i.group === g).length]));
      for (const [g, name] of ORDER) {
        const b = element('button', name + ' ' + nf(sizes.get(g)));
        b.type = 'button'; b.dataset.group = g; b.disabled = !sizes.get(g);
        b.onclick = () => { filter = g; pageIndex = 0; draw(); };
        $('groups').append(b);
      }
      filter = ORDER.find(([g]) => sizes.get(g))[0]; pageIndex = 0;
      $('audit').textContent = audit();
      $('audit').classList.toggle('bad', !!result.errors.length);
      $('caution').textContent = result.cautions.join('\n');
      $('caution').hidden = !result.cautions.length;
      $('results').hidden = $('save').hidden = false;
      draw();
      $('status').textContent = 'Đã đối chiếu xong theo ' + fields.map((k) => names[k].toLowerCase()).join(', ') + '.';
    } catch (e) {
      result = null;
      $('status').className = 'bad'; $('status').textContent = e.message;
      return;
    }
    // Kết quả thường nằm dưới màn hình. Đưa mắt và trình đọc màn hình tới đó.
    const heading = $('results').querySelector('h2');
    heading.focus({ preventScroll: true });
    $('results').scrollIntoView({ block: 'start' });
  }

  // ---------- Xuất Excel ----------
  function workbook() {
    const S = H.S, cell = (v, s) => ({ v, s });
    const T = (v) => cell(v, S.text), M = (x) => { const v = tidy(x); return cell(v, Number.isInteger(v) ? S.int : S.money); }, I = (v) => cell(v, S.int);
    const fs = result.fields, join = (list) => uniq(list).join('\n');
    // Một số hóa đơn chỉ ghi một cách, ưu tiên cách ghi trên hóa đơn. Cách ghi trong sổ còn nguyên ở trang Dòng sổ.
    const sameNo = (list) => list.filter((r, i) => list.findIndex((x) => number(x.no) === number(r.no)) === i).map((r) => r.no);
    const main = result.items.map((it) => [T(groupName[it.group]), T(join(sameNo([...it.L, ...it.R]))), T(join([...it.L, ...it.R].map((r) => r.mst))),
      T(join([...it.L, ...it.R].map((r) => r.serial))), T(join(it.L.map((r) => r.date ? showDate(r.date) : r.rawDate))), T(join(it.R.map((r) => r.date ? showDate(r.date) : r.rawDate))),
      ...fs.flatMap((k) => it.amounts[k].map(M)), I(it.L.length), I(it.R.length), T(it.R.map((r) => r.n).join(', ')), T(files(it).join('\n')), T(it.notes.join(' | '))]);
    const where = new Map(result.items.flatMap((it) => it.R.map((r) => [r, it])));
    const ledger = result.R.map((r) => [I(r.n), T(groupName[where.get(r).group]), T(r.no), T(r.mst), T(r.serial), T(r.date ? showDate(r.date) : r.rawDate), ...fs.map((k) => M(r[k])), T(where.get(r).notes.join(' | '))]);
    const sums = ORDER.map(([g, name]) => {
      const list = result.items.filter((i) => i.group === g);
      // Nhóm không đem so có thể lẫn ngoại tệ, nhóm không có số hóa đơn có dòng tổng: không cộng tiền.
      const add = (n) => fs.map((k) => (g === 'skip' || g === 'none' ? null : M(H.sum(list.map((i) => i.amounts[k][n])))));
      return [T(name), I(list.length), I(count(g, 'L')), I(count(g, 'R')), ...add(0), ...add(1), T(HINT[g])];
    });
    const info = [['Hóa đơn', left.xml ? left.xml.length + ' bản XML' : left.file + ', trang ' + left.sheetName + ', tiêu đề ở dòng ' + left.header.value],
      ['Sổ', right.file + ', trang ' + right.sheetName + ', tiêu đề ở dòng ' + right.header.value], ['Cách ghép', 'Số hóa đơn + ' + result.mstName + ', thêm ký hiệu khi cả hai bên có'],
      ['Các cột tiền đã so', fs.map((k) => names[k]).join(', ')], ['Số bản hóa đơn', String(result.L.length)], ['Số dòng sổ', String(result.R.length)],
      ['Cộng tiền', 'Xem trang Tổng hợp. Trang Dòng sổ giữ cả các dòng cộng của tệp gốc, nên cộng cả cột sẽ bị tính hai lần.'],
      ['Giới hạn', 'Chỉ hỗ trợ rà soát, không thay cho đối chiếu của kế toán. Không xác thực chữ ký số hoặc trạng thái hóa đơn.'],
      ...result.cautions.map((c) => ['Lưu ý', c]),
      ...result.errors.map((e) => ['Không đọc được', e.source + ' · ' + e.message])];
    const three = fs.flatMap((k) => [[names[k] + ' (HĐ)', 18], [names[k] + ' (sổ)', 18], ['Lệch ' + names[k].toLowerCase(), 18]]);
    const sheet = (name, cols, rows) => ({ name, cols, rows, filterRows: rows.length });
    return [
      sheet('Kết quả', [['Nhóm', 20], ['Số HĐ', 12], [result.mstName, 17], ['Ký hiệu', 12], ['Ngày trên HĐ', 14], ['Ngày trong sổ', 14], ...three, ['Số bản HĐ', 11], ['Số dòng sổ', 11], ['Dòng trong sổ', 16], ['Nguồn hóa đơn', 40], ['Ghi chú', 70]], main),
      sheet('Dòng sổ', [['Dòng', 8], ['Nhóm', 20], ['Số HĐ', 12], [result.mstName, 17], ['Ký hiệu', 12], ['Ngày', 14], ...fs.map((k) => [names[k], 18]), ['Ghi chú', 70]], ledger),
      sheet('Tổng hợp', [['Nhóm', 22], ['Số mục', 10], ['Số bản HĐ', 12], ['Số dòng sổ', 12], ...fs.map((k) => [names[k] + ' (HĐ)', 20]), ...fs.map((k) => [names[k] + ' (sổ)', 20]), ['Ý nghĩa', 80]], sums),
      sheet('Thông tin', [['Mục', 22], ['Nội dung', 100]], info.map((r) => r.map(T))),
    ];
  }
  // ---------- Dữ liệu giả để thử ----------
  $('demo').onclick = async () => {
    const list = [[101, '0199999991', 1000000, 100000], [102, '0199999991', 2500000, 250000], [55, '0198888872', 480000, 38400], [77, '0198888872', 900000, 72000], [8, '0399999999', 3000000, 300000]];
    const xml = list.map(([no, mst, net, tax]) => new File(['<HDon><DLHDon><TTChung><KHMSHDon>1</KHMSHDon><KHHDon>C26TAA</KHHDon><SHDon>' + no + '</SHDon><NLap>2026-12-01</NLap><DVTTe>VND</DVTTe></TTChung><NDHDon><NBan><Ten>Người bán giả</Ten><MST>' + mst
      + '</MST></NBan><NMua><MST>0399999999</MST></NMua><TToan><TgTCThue>' + net + '</TgTCThue><TgTThue>' + tax + '</TgTThue><TgTTTBSo>' + (net + tax) + '</TgTTTBSo></TToan></NDHDon></DLHDon></HDon>'], 'giả-' + no + '.xml'));
    const csv = ['Số hóa đơn;MST người bán;Ký hiệu;Ngày hóa đơn;Tiền chưa thuế;Tiền thuế;Tổng tiền',
      '00000101;0199999991;C26TAA;01/12/2026;600.000;60.000;660.000', '00000101;0199999991;C26TAA;01/12/2026;400.000;40.000;440.000',
      '102;0199999991;C26TAA;01/12/2026;2.500.000;200.000;2.700.000', '55;;C26TAA;01/12/2026;480.000;38.400;518.400',
      '80;0399999999;C26TAA;01/12/2026;3.000.000;300.000;3.300.000', ';;;Cộng;6.980.000;638.400;7.618.400'].join('\n');
    $('mode').value = 'seller'; left.input.value = right.input.value = '';
    $('demo').disabled = true;
    try {
      await Promise.all([openSide(left, xml), openSide(right, [new File([csv], 'sổ giả.csv')])]);
      $('demoNote').hidden = false;
      run();
    } finally { $('demo').disabled = false; }
  };
  $('compare').onclick = run;
  $('before').onclick = () => { pageIndex--; draw(); };
  $('after').onclick = () => { pageIndex++; draw(); };
  $('save').onclick = () => {
    try {
      const a = element('a'), d = new Date(), p = (n) => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(H.toXlsx({ sheets: workbook() }));
      a.download = 'doi-chieu-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('status').className = ''; $('status').textContent = 'Đã tạo ' + a.download + '.';
    } catch (e) { $('status').className = 'bad'; $('status').textContent = 'Không tạo được file Excel: ' + e.message; }
  };
})();
