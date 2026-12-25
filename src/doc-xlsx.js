/* Đọc giá trị đã lưu của một trang tính. Không tính công thức hoặc mở liên kết. */
(function () {
  'use strict';
  const H = window.HoaDon;
  // Trang tính lớn hơn nhiều so với một XML hóa đơn: 100.000 dòng, 12 cột chiếm khoảng 42 MB.
  H.LIMITS.entryBytes = 100 * 1024 * 1024;
  const fail = (message) => { throw new Error(message); };
  const all = (el, name) => Array.from(el.getElementsByTagNameNS('*', name));
  const first = (el, name) => el.getElementsByTagNameNS('*', name)[0];
  const child = (el, name) => { for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c; return null; };
  const attr = (el, key) => el.getAttribute(key) || '';
  const rich = (el) => all(el, 't').filter((t) => ['r', 'si', 'is'].includes(t.parentElement.localName))
    .map((t) => t.textContent).join('').replace(/_x([0-9a-f]{4})_/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
  const protectedFile = 'Tệp có thể có mật khẩu hoặc dùng định dạng .xls cũ. Mở trong Excel, nhập mật khẩu nếu có, rồi Lưu dưới dạng .xlsx không đặt mật khẩu hoặc CSV UTF-8.';
  const badCell = (err, v = '') => ({ err, v });
  // Vùng dòng mà công thức SUM hoặc SUBTOTAL cộng trong chính cột của ô: [[từ, đến], …]. Công thức khác trả về null.
  // move: ô chỉ ghi "dùng chung công thức với ô gốc" thì dời địa chỉ theo khoảng cách tới ô gốc [dòng, cột].
  function covers(formula, row, col, move = [0, 0]) {
    const m = /^\s*\+?(?:SUM\(|SUBTOTAL\(\s*(?:10)?9\s*,)([^()]*)\)\s*$/i.exec(formula);
    if (!m) return null;
    // Dòng tổng của bảng Excel (Ctrl+T) ghi tên cột thay cho địa chỉ.
    if (/^[^!,]*\[[^!,]*\]\s*$/.test(m[1]) && /SUBTOTAL/i.test(formula)) return [[1, row - 1]];
    const out = [];
    for (const part of m[1].split(',')) {
      const r = /^\s*(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?\s*$/i.exec(part);
      if (!r) return null;
      const spot = (at) => {
        const [n, k] = coord((r[at + 1] + r[at + 3]).toUpperCase());
        return [n + (r[at + 2] ? 0 : move[0]), k + (r[at] ? 0 : move[1])];
      };
      const [a, l] = spot(1), [b, h] = r[8] ? spot(5) : [a, l];
      if (col < l || col > h || (a <= row && row <= b)) return null;
      out.push([a, b]);
    }
    return out;
  }
  function coord(ref) {
    const m = /^([A-Z]{1,3})(\d+)$/.exec(ref);
    if (!m) fail('Địa chỉ ô không hợp lệ.');
    const c = [...m[1]].reduce((v, a) => v * 26 + a.charCodeAt(0) - 64, 0);
    if (c > 16384 || !+m[2] || +m[2] > H.LIMITS.excelRows) fail('Địa chỉ ô vượt giới hạn Excel.');
    return [+m[2], c - 1];
  }
  function date(value, epoch) {
    const n = Math.floor(value);
    if (n < 0 || (!epoch && n === 60) || n > 2958465) return badCell('Ngày Excel không hợp lệ', value);
    const origin = epoch ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, n < 60 ? 31 : 30);
    return { v: new Date(origin + n * 86400000).toISOString().slice(0, 10) };
  }
  function formats(doc) {
    if (!doc) return [];
    const fmts = new Map(all(doc, 'numFmt').map((f) => [+attr(f, 'numFmtId'), attr(f, 'formatCode')]));
    const xf = first(doc, 'cellXfs');
    return !xf ? [] : all(xf, 'xf').map((x) => {
      const id = +attr(x, 'numFmtId'), fmt = fmts.get(id) || '';
      const bare = fmt.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, '').split(';')[0];
      const built = (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
      return { day: built || /[yd]/i.test(bare), pad: /^0{2,32}$/.test(bare) ? bare.length : 0 };
    });
  }

  function worksheet(doc, styles, shared, epoch) {
    const data = first(doc, 'sheetData');
    if (!data) fail('Không có bảng dữ liệu trên trang này.');
    const list = [], byRow = new Map();
    const common = new Map();
    let rowNo = 0, formulas = 0, missing = 0, errors = 0;
    function sumRows(f, row, col) {
      const id = attr(f, 't') === 'shared' ? attr(f, 'si') : '';
      if (id && f.textContent) common.set(id, [f.textContent, row, col]);
      const [text, a, b] = (id && common.get(id)) || [f.textContent, row, col];
      return /SUM|SUBTOTAL/i.test(text) ? covers(text, row, col, [row - a, col - b]) : null;
    }
    function read(c) {
      if (!c.firstElementChild) return null;
      const t = attr(c, 't'), box = child(c, 'v'), v = box?.textContent ?? '';
      if (child(c, 'f')) {
        formulas++;
        // Excel ghi kết quả rỗng của =IF(A2="","",…) thành t="str" kèm <v/>. Đó là ô trống đã tính, không phải thiếu kết quả.
        if (v === '' && box && t === 'str') return null;
        if (v === '') { missing++; return badCell('Công thức chưa có giá trị lưu sẵn'); }
      }
      if (t === 'inlineStr') return { v: rich(c) };
      if (t === 'e') return badCell('Lỗi Excel ' + v, v);
      if (v === '') return null;
      if (t === 's') return shared[v] == null ? badCell('Chỉ mục chuỗi không hợp lệ') : { v: shared[v] };
      if (t === 'str' || t === 'd') return { v };
      if (t === 'b') return { v: v === '1' || v === 'true' };
      if (t && t !== 'n') return badCell('Kiểu ô chưa hỗ trợ', v);
      const f = styles[+attr(c, 's')], num = Number(v);
      if (!Number.isFinite(num)) return badCell('Số không hợp lệ', v);
      if (f?.day) return date(num, epoch);
      if (Math.abs(num) >= 1e15) return badCell('Số quá dài, hãy lưu dưới dạng chữ', v);
      if (f?.pad && Number.isInteger(num) && num >= 0) return { v: String(num).padStart(f.pad, '0') };
      // Excel chỉ giữ 15 chữ số có nghĩa, phần sau là nhiễu nhị phân: =3000000*1.1 được lưu là 3300000.0000000005.
      return { v: Number(num.toPrecision(15)) };
    }
    for (const r of all(data, 'row')) {
      const n = +attr(r, 'r') || rowNo + 1;
      if (n <= rowNo || n > H.LIMITS.excelRows || !Number.isInteger(n)) fail('Số dòng Excel bị lặp hoặc sai thứ tự.');
      rowNo = n;
      const cells = [];
      let k = -1;
      for (const c of all(r, 'c')) {
        const ref = attr(c, 'r');
        const [row, index] = ref ? coord(ref) : [n, k + 1];
        if (row !== n || index <= k) fail('Địa chỉ ô không khớp ở dòng ' + n);
        k = index;
        const value = read(c), f = value && child(c, 'f'), sums = f && sumRows(f, row, index);
        if (sums) value.sums = sums;
        if (!value || (!value.err && value.v === '')) continue;
        if (value.err) errors++;
        cells[k] = value;
      }
      if (cells.length) { list.push({ n, cells }); byRow.set(n, cells); }
    }
    // Chỉ lan thông tin nhận dạng xuống các dòng đã có dữ liệu. Không nhân tiền của ô gộp.
    let budget = 1000000;
    const merges = all(doc, 'mergeCell');
    for (const m of merges) {
      const [start, end] = attr(m, 'ref').split(':');
      const [a, l] = coord(start), [b, h] = coord(end);
      budget -= (h - l + 1) * (b - a + 1);
      if (b < a || h < l || budget < 0) fail('Vùng ô gộp không hợp lệ hoặc quá lớn.');
      const top = byRow.get(a)?.[l];
      if (!top) continue;
      top.merged = true;
      if (h > l) top.span = true;
      if (b > a) top.area = a + ':' + b;
      for (let n = a; n <= b; n++) {
        const cells = byRow.get(n);
        if (!cells) continue;
        for (let k = l; k <= h; k++) if (!cells[k]) cells[k] = { ...top, inherited: true, across: l !== h };
      }
    }
    const notes = [];
    if (formulas) notes.push(formulas + ' ô công thức. Chỉ dùng kết quả lưu sẵn, hãy tính lại và lưu sổ trước khi so.');
    if (missing) notes.push(missing + ' công thức chưa có giá trị lưu sẵn.');
    if (errors) notes.push(errors + ' ô lỗi hoặc thiếu kết quả.');
    if (merges.length) notes.push('Sổ có ô gộp. Tiền trong ô gộp chỉ tính một lần.');
    return { list, notes, epoch };
  }

  async function xlsx(bytes) {
    const entries = H.listZip(bytes);
    if (entries.some((e) => e.encrypted)) fail(protectedFile);
    const files = new Map(entries.map((e) => [e.name, e]));
    if (files.size !== entries.length) fail('Tệp Excel có các phần trùng tên.');
    async function part(name) {
      const entry = files.get(name);
      if (!entry) fail('Sổ thiếu thành phần ' + name + '. Hãy lưu lại dạng .xlsx.');
      if (entry.size > H.LIMITS.entryBytes) fail('Trang tính quá lớn, hơn 100 MB sau khi giải nén. Hãy tách sổ theo tháng hoặc quý.');
      const text = H.decodeXml(await H.readEntry(bytes, entry));
      if (/<!DOCTYPE/i.test(text)) fail('Không đọc thành phần XML có DOCTYPE.');
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      if (first(doc, 'parsererror')) fail('Thành phần Excel bị lỗi cấu trúc.');
      return doc;
    }
    const wb = await part('xl/workbook.xml'), rels = await part('xl/_rels/workbook.xml.rels');
    const paths = new Map(), types = new Map();
    for (const rel of all(rels, 'Relationship')) {
      if (attr(rel, 'TargetMode') === 'External') continue;
      const target = attr(rel, 'Target');
      const path = new URL(target, 'https://local.invalid/xl/workbook.xml').pathname.slice(1);
      const type = attr(rel, 'Type').split('/').pop();
      paths.set(attr(rel, 'Id'), { path, type });
      types.set(type, path);
    }
    const epoch = /^(1|true)$/i.test(first(wb, 'workbookPr')?.getAttribute('date1904'));
    const styles = formats(types.has('styles') ? await part(types.get('styles')) : null);
    const shared = types.has('sharedStrings') ? all(await part(types.get('sharedStrings')), 'si').map(rich) : [];
    const sheets = [];
    for (const el of all(wb, 'sheet')) {
      const id = [...el.attributes].find((a) => a.localName === 'id')?.value;
      const target = paths.get(id);
      if (!target) fail('Thiếu đường dẫn trang tính ' + attr(el, 'name'));
      if (target.type !== 'worksheet') continue;
      sheets.push({ name: attr(el, 'name'), hidden: /hidden/i.test(attr(el, 'state')),
        load: async () => worksheet(await part(target.path), styles, shared, epoch) });
    }
    if (!sheets.length) fail('Không tìm thấy trang tính.');
    return sheets;
  }

  function csv(bytes) {
    let enc = 'utf-8';
    if (bytes[0] === 255 && bytes[1] === 254) enc = 'utf-16le';
    else if (bytes[0] === 254 && bytes[1] === 255) enc = 'utf-16be';
    else {
      const count = [0, 0];
      bytes.subarray(0, 1024).forEach((v, n) => { if (!v) count[n % 2]++; });
      if (Math.max(...count)) enc = count[0] > count[1] ? 'utf-16be' : 'utf-16le';
    }
    let text;
    try { text = new TextDecoder(enc, { fatal: true }).decode(bytes); }
    catch { fail('Không đọc được bảng mã. Hãy lưu CSV dưới dạng UTF-8 hoặc UTF-16.'); }
    const sep = /^sep=([;,\t])(?:\r\n?|\n)/i.exec(text);
    if (sep) text = text.slice(sep[0].length);
    // Dấu phân cách có số lần xuất hiện giống nhau trên nhiều dòng nhất. Đếm tổng sẽ nhầm khi tiền ghi 1,000,000.
    const choices = [';', '\t', ','], perLine = [];
    let quoted = false, counts = [0, 0, 0];
    for (let i = 0; i <= text.length && perLine.length < 30; i++) {
      if (text[i] === '"') quoted = !quoted;
      if (quoted && i < text.length) continue;
      const k = choices.indexOf(text[i]);
      if (k >= 0) counts[k]++;
      if (text[i] === '\n' || i === text.length) { perLine.push(counts); counts = [0, 0, 0]; }
    }
    const steady = choices.map((_, k) => {
      const seen = new Map();
      for (const c of perLine) if (c[k]) seen.set(c[k], (seen.get(c[k]) || 0) + 1);
      return Math.max(0, ...seen.values());
    });
    const delim = sep ? sep[1] : choices[steady.indexOf(Math.max(...steady))];
    function load(d = delim) {
      const list = [];
      let field = '', row = [], inside = false, n = sep ? 2 : 1;
      for (let i = 0; i <= text.length; i++) {
        const ch = text[i];
        if (inside) {
          if (ch === '"') {
            if (text[i + 1] === '"') { field += '"'; i++; }
            else inside = false;
          } else if (ch == null) fail('Thiếu dấu đóng ngoặc kép ở bản ghi ' + n);
          else field += ch;
        } else if (ch === '"' && !field) inside = true;
        else if (ch === d || ch === '\n' || ch === '\r' || ch == null) {
          if (row.length >= 16384) fail('CSV quá nhiều cột. Kiểm tra dấu phân cách.');
          row.push({ v: field }); field = '';
          if (ch !== d) {
            if (row.some((c) => c.v !== '')) list.push({ n, cells: row });
            if (ch === '\r' && text[i + 1] === '\n') i++;
            n++; row = [];
          }
        } else field += ch;
      }
      return { list, notes: [] };
    }
    return [{ name: 'CSV', delim, load }];
  }
  window.DocSo = async (file) => {
    if (/\.xls$/i.test(file.name)) fail(protectedFile);
    if (file.size > 100 * 1024 * 1024) fail('Sổ vượt 100 MB. Hãy tách trang cần đối chiếu.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) fail(protectedFile);
    if (/\.csv$/i.test(file.name)) return csv(bytes);
    if (!/\.xlsx$/i.test(file.name)) fail('Chọn một sổ .xlsx hoặc .csv.');
    return xlsx(bytes);
  };
})();
