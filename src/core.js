/* Lõi xử lý: đọc ZIP, đọc XML hóa đơn điện tử, kiểm tra, ghi XLSX.
 * Không phụ thuộc thư viện ngoài, không gọi mạng. */
(function (root) {
  'use strict';

  const LIMITS = {
    entryBytes: 30 * 1024 * 1024,      // một file sau khi giải nén
    totalBytes: 1024 * 1024 * 1024,    // tổng dung lượng giải nén một lần chạy
    entries: 20000,
    zipDepth: 3,
    excelRows: 1048576,
    cellChars: 32767,
  };

  // ---------- XML ----------
  function decodeXml(bytes) {
    let enc = 'utf-8';
    if (bytes[0] === 0xff && bytes[1] === 0xfe) enc = 'utf-16le';
    else if (bytes[0] === 0xfe && bytes[1] === 0xff) enc = 'utf-16be';
    else if ([9, 10, 13, 32, 60].includes(bytes[0]) && bytes[1] === 0x00) enc = 'utf-16le';
    else if (bytes[0] === 0x00 && [9, 10, 13, 32, 60].includes(bytes[1])) enc = 'utf-16be';
    else {
      const head = String.fromCharCode.apply(null, bytes.subarray(0, 200));
      const m = /^(?:\xEF\xBB\xBF)?\s*<\?xml\s[^>]*?encoding\s*=\s*["']([\w.:-]+)["']/i.exec(head);
      if (m && !/^utf-?16/i.test(m[1])) enc = m[1];
    }
    let dec;
    try { dec = new TextDecoder(enc, { fatal: true }); }
    catch (e) { throw new Error('Bảng mã không hỗ trợ: ' + enc); }
    try { return dec.decode(bytes).replace(/^[\uFEFF\s]+/, ''); }
    catch (e) { throw new Error('Nội dung không đúng bảng mã ' + enc); }
  }

  function kid(el, name) {
    if (!el) return null;
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c;
    return null;
  }
  function kids(el, name) {
    const out = [];
    if (el) for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) out.push(c);
    return out;
  }
  function path(el) {
    for (let i = 1; i < arguments.length && el; i++) el = kid(el, arguments[i]);
    return el;
  }
  function txt(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  /* Số trong XML dùng dấu chấm thập phân. Dạng mơ hồ như "1.234.567" hay "12,5"
   * trả về NaN để báo người dùng, không đoán. */
  function num(s) {
    if (s === '') return null;
    if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) && (s.match(/,/g).length > 1 || s.includes('.'))) s = s.replace(/,/g, '');
    const v = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ? Number(s) : NaN;
    if (v === 0 && /[1-9]/.test(s.split(/[eE]/)[0])) return NaN;
    return Math.abs(v) < 1e21 ? v : NaN; // chuẩn cho phép tối đa 21 chữ số
  }
  const digits = (s) => s.split(/[eE]/)[0].replace(/\D/g, '').replace(/^0+|0+$/g, '').length;

  /* Cộng theo thang thập phân chung, không làm tròn các số hạng nhỏ trước khi cộng. */
  function decimalSum(values) {
    let t = 0n, scale = 0;
    for (const v of values) {
      if (!v) continue;
      if (Number.isSafeInteger(v) && !scale) { t += BigInt(v); continue; }
      const [mantissa, exponent = 0] = String(v).split('e');
      const places = (mantissa.split('.')[1] || '').length - exponent;
      if (places > scale) { t *= 10n ** BigInt(places - scale); scale = places; }
      t += BigInt(mantissa.replace('.', '')) * 10n ** BigInt(scale - places);
    }
    return t + 'e-' + scale;
  }
  const sum = (values) => Number(decimalSum(values));

  function isoDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?(Z|[+-]\d{2}:\d{2})?$/.exec(s);
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    const day = m[1] + '-' + m[2] + '-' + m[3];
    return day; // không tự đổi múi giờ; ngày kèm giờ sẽ được cảnh báo
  }

  function rate(s) {
    const t = s.replace(/\s/g, '').replace(',', '.');
    let m = /^(?:KHAC:)?(\d+(?:\.\d+)?)%$/i.exec(t);
    if (m) return +m[1] / 100;
    if (/^\d+(\.\d+)?$/.test(t)) {
      const n = +t;
      if ([0, 5, 8, 10].includes(n)) return n / 100;
      if ([0.05, 0.08, 0.1].includes(n)) return n;
    }
    return null;
  }

  function parseInvoices(xmlText, source) {
    if (/<!DOCTYPE/i.test(xmlText.slice(0, 5000))) throw new Error('File có khai báo DOCTYPE, bỏ qua để an toàn');
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML bị lỗi cấu trúc');
    const nodes = Array.from(doc.getElementsByTagNameNS('*', 'DLHDon'));
    if (!nodes.length) {
      const has = (k) => doc.getElementsByTagNameNS('*', k).length;
      if (has('EncryptedData')) throw new Error('Nội dung bị mã hóa, không đọc được');
      if (has('invoiceData') || (has('Invoice') && has('Content'))) throw new Error('Hóa đơn điện tử mẫu cũ (trước khi có thẻ DLHDon), công cụ chưa hỗ trợ');
      throw new Error('Không thấy dữ liệu hóa đơn điện tử (thẻ DLHDon)');
    }
    const invoices = [], errors = [];
    for (const h of doc.getElementsByTagNameNS('*', 'HDon')) {
      if (!h.getElementsByTagNameNS('*', 'DLHDon').length) errors.push({ source, message: 'Có thẻ HDon thiếu dữ liệu hóa đơn (DLHDon)' });
    }
    for (const n of nodes) {
      const who = 'Hóa đơn số ' + (txt(path(n, 'TTChung', 'SHDon')) || '?');
      if (!kid(n, 'NDHDon')) { errors.push({ source, message: who + ' thiếu phần nội dung (NDHDon)' }); continue; }
      try { invoices.push(readInvoice(n, source)); }
      catch (e) { errors.push({ source, message: who + ' không xử lý được: ' + e.message }); }
    }
    return { invoices, errors };
  }

  /* Toàn bộ nội dung hóa đơn dưới dạng chuỗi, dùng để biết hai file có thật sự giống nhau. */
  function fingerprint(el) {
    let s = el.localName + '(';
    if (!el.firstElementChild) { const t = txt(el); return s + (/^MST/.test(el.localName) ? t.replace(/[\s-]/g, '') : t) + ')'; }
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName !== 'Signature') s += fingerprint(c);
    return s + ')';
  }

  const REL = { 1: 'Thay thế', 2: 'Điều chỉnh', 3: 'Thay thế nhiều hóa đơn', 4: 'Điều chỉnh nhiều hóa đơn', 5: 'Chiết khấu thương mại' };

  function readInvoice(dl, source) {
    const outer = dl.parentElement && dl.parentElement.localName === 'HDon' ? dl.parentElement : dl;
    const tt = kid(dl, 'TTChung'), nd = kid(dl, 'NDHDon');
    const ban = kid(nd, 'NBan'), mua = kid(nd, 'NMua'), toan = kid(nd, 'TToan'), lq = kid(tt, 'TTHDLQuan');
    const bad = [], big = [];
    const n = (el, label) => {
      const s = txt(el), v = num(s);
      if (Number.isNaN(v)) { bad.push(label + ' = "' + s.slice(0, 30) + '"'); return null; }
      if (v !== null && (Math.abs(v) >= 1e15 || digits(s) > 15)) big.push(label + ' = ' + s.slice(0, 40));
      return v;
    };
    const rawDate = txt(kid(tt, 'NLap'));
    const other = ['TGTKCThue', 'TGTKhac'].map((k) => n(kid(toan, k), 'Giảm trừ khác'));
    const relBk = txt(kid(lq, 'SBKCLQuan'));
    const inv = {
      source, body: fingerprint(dl), version: txt(kid(tt, 'PBan')), hasTotals: !!toan,
      other: other.some((v) => v !== null) ? sum(other) : null,
      type: txt(kid(tt, 'THDon')),
      form: txt(kid(tt, 'KHMSHDon')),
      serial: txt(kid(tt, 'KHHDon')),
      no: txt(kid(tt, 'SHDon')),
      date: isoDate(rawDate), rawDate,
      currency: txt(kid(tt, 'DVTTe')).toUpperCase(),
      fx: n(kid(tt, 'TGia'), 'Tỷ giá'),
      pay: txt(kid(tt, 'HTTToan')),
      sellerTax: txt(kid(ban, 'MST')), seller: txt(kid(ban, 'Ten')), sellerAddr: txt(kid(ban, 'DChi')),
      buyerTax: txt(kid(mua, 'MST')),
      buyer: txt(kid(mua, 'Ten')) || txt(kid(mua, 'HVTNMHang')), buyerAddr: txt(kid(mua, 'DChi')),
      net: n(kid(toan, 'TgTCThue'), 'Tiền chưa thuế'),
      tax: n(kid(toan, 'TgTThue'), 'Tiền thuế'),
      discount: n(kid(toan, 'TTCKTMai'), 'Chiết khấu'),
      total: n(kid(toan, 'TgTTTBSo'), 'Tổng thanh toán'),
      totalWords: txt(kid(toan, 'TgTTTBChu')),
      code: txt(kid(outer, 'MCCQT') || outer.getElementsByTagNameNS('*', 'MCCQT')[0]),
      signed: !!path(outer, 'DSCKS', 'NBan', 'Signature'),
      relKind: txt(kid(lq, 'TCHDon')), relTax: txt(kid(lq, 'MSTCLQuan')),
      multiFx: txt(kid(tt, 'HDNTGia')) === '1', // thẻ này không bắt buộc nên xét thêm loại tiền ở từng dòng
      relKey: lq ? [txt(kid(lq, 'KHMSHDCLQuan')), txt(kid(lq, 'KHHDCLQuan')), txt(kid(lq, 'SHDCLQuan')).replace(/^0+(?=\d)/, '')].join('|') : '',
      relNo: relBk ? 'Bảng kê ' + relBk : lq ? [txt(kid(lq, 'KHMSHDCLQuan')) + txt(kid(lq, 'KHHDCLQuan')), txt(kid(lq, 'SHDCLQuan'))].filter(Boolean).join(' - ') : '',
      fees: 0, lines: [], rates: [], issues: [],
    };
    // Hóa đơn tích hợp biên lai (mẫu 8, 9): biên lai nằm ngoài DLHDon.
    const slips = kids(outer, 'DLBLai').flatMap((b) => [
      ...kids(b, 'DLBLTPhi').map((x) => path(x, 'NDBLai', 'TTPhi')), ...kids(b, 'DLBLTThue').map((x) => path(x, 'NDBLai', 'TTThue'))]);
    inv.receipts = slips.length ? sum(slips.map((x) => n(x, 'Tiền biên lai'))) : null;
    inv.grand = n(path(outer, 'TTTToan', 'TgTTTHDBSo'), 'Tổng gồm biên lai');
    // Tổng tiền VND phải là số nguyên. "550.000" có thể là 550 hoặc 550 nghìn nên không đoán.
    const unclear = (k) => /^-?[1-9]\d{0,2}\.\d{3}$/.test(txt(kid(toan, k)));
    if (inv.currency === 'VND' && unclear('TgTTTBSo')) {
      for (const [k, key, label] of [['TgTTTBSo', 'total', 'Tổng thanh toán'], ['TgTCThue', 'net', 'Tiền chưa thuế'], ['TgTThue', 'tax', 'Tiền thuế'], ['TTCKTMai', 'discount', 'Chiết khấu']]) {
        if (!unclear(k)) continue;
        inv[key] = null;
        bad.push(label + ' = "' + txt(kid(toan, k)) + '" (không rõ dấu chấm ngăn nghìn hay thập phân)');
      }
    }
    const repeated = new Set();
    const unique = (el, names) => {
      for (const k of names) if (kids(el, k).length > 1) repeated.add(k);
    };
    unique(dl, ['TTChung', 'NDHDon']);
    unique(tt, ['KHMSHDon', 'KHHDon', 'SHDon', 'DVTTe', 'TGia', 'TTHDLQuan']);
    unique(nd, ['NBan', 'NMua', 'TToan']);
    unique(toan, ['TgTCThue', 'TgTThue', 'TTCKTMai', 'TgTTTBSo', 'TGTKCThue', 'TGTKhac']);
    const entries = (parent, ds, entry) => kids(parent, ds).flatMap((list) => kids(list, entry));
    inv.fees = sum(entries(toan, 'DSLPhi', 'LPhi').map((f) => {
      unique(f, ['TPhi']);
      return n(kid(f, 'TPhi'), 'Phí');
    }));
    for (const l of entries(nd, 'DSHHDVu', 'HHDVu')) {
      unique(l, ['TChat', 'SLuong', 'DGia', 'STCKhau', 'ThTien', 'TSuat']);
      inv.lines.push({
        kind: txt(kid(l, 'TChat')), stt: txt(kid(l, 'STT')), sku: txt(kid(l, 'MHHDVu')),
        name: txt(kid(l, 'THHDVu')), unit: txt(kid(l, 'DVTinh')),
        qty: n(kid(l, 'SLuong'), 'Số lượng'), price: n(kid(l, 'DGia'), 'Đơn giá'),
        disc: n(kid(l, 'STCKhau'), 'Chiết khấu dòng'), amount: n(kid(l, 'ThTien'), 'Thành tiền'),
        rate: txt(kid(l, 'TSuat')), currency: txt(kid(l, 'DVTTe')).toUpperCase(),
      });
    }
    if (inv.lines.some((l) => l.currency && l.currency !== inv.currency)) inv.multiFx = true;
    for (const r of entries(toan, 'THTTLTSuat', 'LTSuat')) {
      unique(r, ['TSuat', 'ThTien', 'TThue']);
      inv.rates.push({ rate: txt(kid(r, 'TSuat')), net: n(kid(r, 'ThTien'), 'Tiền theo thuế suất'), tax: n(kid(r, 'TThue'), 'Thuế theo thuế suất') });
    }
    if (repeated.size) inv.issues.push(['Lỗi', 'Thẻ lặp, chỉ lấy giá trị đầu của ' + [...repeated].join(', ')]);
    if (bad.length) inv.issues.push(['Lỗi', 'Không đọc được số: ' + bad.slice(0, 5).join('; ')]);
    if (big.length) inv.issues.push(['Lỗi', 'Số vượt 15 chữ số, Excel không giữ được chính xác: ' + big.slice(0, 3).join('; ')]);
    check(inv);
    return inv;
  }

  // ---------- Kiểm tra ----------
  /* 10 số: có số kiểm tra. 10 số + "-" + 3 số: đơn vị phụ thuộc. 12 số: định danh cá nhân. */
  function taxCodeState(s) {
    const t = s.replace(/\s/g, '');
    if (/^0+(-?0*)$/.test(t)) return 'format';
    if (/^\d{12}$/.test(t)) return 'ok';
    const m = /^(\d{10})(-?\d{3})?$/.exec(t);
    if (!m || /000$/.test(m[2] || '')) return 'format';
    const w = [31, 29, 23, 19, 17, 13, 7, 5, 3];
    const sum = w.reduce((a, k, i) => a + k * +m[1][i], 0);
    return 10 - (sum % 11) === +m[1][9] ? 'ok' : 'checksum';
  }

  const fmt = (v) => v.toLocaleString('vi-VN', { maximumSignificantDigits: 15 });

  function check(inv) {
    const add = (level, msg) => inv.issues.push([level, msg]);
    const miss = [];
    if (!inv.form || !inv.serial) miss.push('ký hiệu');
    if (!inv.no) miss.push('số hóa đơn');
    if (!inv.date) miss.push(inv.rawDate ? 'ngày lập hợp lệ ("' + inv.rawDate.slice(0, 20) + '")' : 'ngày lập');
    if (!inv.sellerTax) miss.push('MST người bán');
    // Hóa đơn điều chỉnh không đổi tiền được phép không có khối thanh toán.
    // Phiếu xuất kho (mẫu 6) theo quy định không có khối này.
    const noMoney = !inv.hasTotals && (inv.form === '6' || ['2', '4'].includes(inv.relKind));
    if (inv.total === null && !noMoney) miss.push('tổng thanh toán');
    if (!inv.currency) miss.push('loại tiền (không tự coi là VND)');
    if (miss.length) add('Lỗi', 'Thiếu ' + miss.join(', '));
    if (noMoney && inv.form !== '6') add('Lưu ý', 'Hóa đơn điều chỉnh không có phần tiền');
    if (inv.date && inv.rawDate.length > 10) add('Cần xem', 'Ngày lập có kèm giờ hoặc múi giờ, đang lấy đúng phần ngày ghi trong file: ' + inv.rawDate.slice(0, 35));
    if (inv.serial && !/^[CK]\d{2}[TDLMNBGHXF][A-Z]{2}$/.test(inv.serial)) add('Cần xem', 'Ký hiệu hóa đơn không đúng dạng: ' + inv.serial);
    else if (inv.serial && inv.date && inv.serial.slice(1, 3) !== inv.date.slice(2, 4)) add('Cần xem', 'Năm trong ký hiệu ' + inv.serial + ' khác năm của ngày lập ' + inv.date.slice(0, 4));
    if (inv.currency && !/^[A-Z]{3}$/.test(inv.currency)) add('Cần xem', 'Loại tiền "' + inv.currency.slice(0, 20) + '" không phải mã 3 chữ cái, đang tính riêng, không cộng vào VND');
    else if (inv.currency && inv.currency !== 'VND' && !inv.fx) add('Cần xem', 'Hóa đơn ngoại tệ ' + inv.currency + ' không ghi tỷ giá');
    if (inv.multiFx) add('Cần xem', 'Hóa đơn nhiều tỷ giá, mỗi dòng một loại tiền. Công cụ chưa hỗ trợ quy đổi nên không đối chiếu các dòng với tổng');
    if (inv.receipts !== null || inv.grand !== null) {
      add('Cần xem', 'Hóa đơn tích hợp biên lai thu thuế, phí, lệ phí' + (inv.receipts === null ? '' : ' ' + fmt(inv.receipts)) + '. Bảng chỉ lấy phần hóa đơn'
        + (inv.grand === null ? '' : ', tổng gồm biên lai ghi trong file là ' + fmt(inv.grand)));
    }
    if (inv.form === '6') add('Lưu ý', 'Phiếu xuất kho, không cộng vào tổng tiền');
    const odd = inv.lines.filter((l) => l.kind && !/^[1-5]$/.test(l.kind));
    if (odd.length) add('Cần xem', odd.length + ' dòng có mã tính chất lạ: ' + odd[0].kind.slice(0, 10));

    for (const [who, code] of [['người bán', inv.sellerTax], ['người mua', inv.buyerTax]]) {
      if (!code) continue;
      const st = taxCodeState(code);
      if (st === 'format') add('Cần xem', 'MST ' + who + ' sai định dạng: ' + code);
      if (st === 'checksum') add('Cần xem', 'MST ' + who + ' sai số kiểm tra: ' + code);
    }

    const whole = !inv.currency || ['VND', 'JPY', 'KRW'].includes(inv.currency); // tiền không dùng phần lẻ
    const paid = inv.lines.filter((l) => !['2', '4'].includes(l.kind) && l.amount !== null).length;
    const tol = Math.max(2, paid) * (whole ? 1 : 0.01);
    const near = (a, b) => Math.abs(a - b) <= tol + 1e-6;
    const disc = Math.abs(inv.discount || 0);

    const exempt = (s) => /^(KCT|KKKNT)$/i.test(s);
    const noTax = (s) => exempt(s) || rate(s) === 0;
    const rateSum = (k) => (inv.rates.length && inv.rates.every((r) => r[k] !== null || (k === 'tax' && noTax(r.rate))) ? sum(inv.rates.map((r) => r[k])) : null);
    const rNet = rateSum('net'), rTax = rateSum('tax');
    // Loại 2 (khuyến mại) và 4 (ghi chú) không cộng vào tiền hàng; loại 3 là chiết khấu.
    const goods = inv.multiFx ? [] : inv.lines.filter((l) => !['2', '3', '4'].includes(l.kind) && !(l.kind === '' && l.amount === null && l.qty === null && l.price === null));
    const noAmount = goods.filter((l) => l.amount === null).length;
    if (noAmount) add('Cần xem', noAmount + ' dòng hàng thiếu thành tiền nên không cộng đối chiếu được');
    const gSum = goods.length && !noAmount ? sum(goods.map((l) => l.amount)) : null;
    const gDisc = sum(inv.lines.filter((l) => l.kind === '3').map((l) => Math.abs(l.amount || 0)));

    if (['1', '8'].includes(inv.form) && !noMoney) {
      if (inv.net === null) add('Cần xem', 'Thiếu tổng tiền chưa thuế');
      if (inv.tax === null && !(inv.rates.length && inv.rates.every((r) => noTax(r.rate)))) add('Cần xem', 'Thiếu tổng tiền thuế');
    }
    const net = inv.net !== null ? inv.net : rNet !== null ? rNet : gSum === null ? null : gSum - gDisc;
    const tax = inv.tax !== null ? inv.tax : rTax !== null ? rTax : ['1', '8'].includes(inv.form) ? null : 0;
    if (net !== null && tax !== null && inv.total !== null) {
      const s = sum([net, tax, inv.fees]);
      const cut = inv.other || 0;
      const lineDisc = goods.filter((l) => l.disc && l.qty !== null && l.price !== null && l.amount !== null && near(l.qty * l.price - Math.abs(l.disc), l.amount));
      const alreadyDeducted = gSum !== null && disc > tol && (
        (near(gDisc, disc) && near(gSum - gDisc, net)) ||
        (near(sum(lineDisc.map((l) => Math.abs(l.disc))), disc) && near(gSum, net)));
      const possible = alreadyDeducted ? [s, s - cut] : [s, s - disc, s - cut, s - disc - cut];
      if (!possible.some((v) => near(v, inv.total))) {
        add('Cần xem', 'Chưa thuế + thuế + phí = ' + fmt(s) + ', khác tổng thanh toán ' + fmt(inv.total));
      }
    }
    // Chiết khấu ghi ở dòng hàng và ở tổng có thể là cùng một khoản: khi hai số bằng nhau thì chỉ trừ một lần.
    // Hóa đơn điều chỉnh giảm có tiền âm nên chiết khấu có thể ngược dấu.
    const cuts = [0, gDisc, disc].concat(gDisc && near(gDisc, disc) ? [] : [gDisc + disc]);
    if (gSum !== null && inv.net !== null && !cuts.some((c) => near(gSum - c, inv.net) || (inv.net < 0 && near(gSum + c, inv.net)))) {
      add('Cần xem', 'Cộng các dòng hàng = ' + fmt(gSum - gDisc) + ', khác tiền chưa thuế ' + fmt(inv.net));
    }
    // Số lượng × đơn giá. Dung sai theo số chữ số lẻ, vì đơn giá in trên hóa đơn thường đã làm tròn.
    const step = (v) => { const p = (String(v).split('.')[1] || '').length; return 0.5 * Math.pow(10, -p); };
    const wrong = goods.filter((l) => {
      if (l.qty === null || l.price === null || l.amount === null) return false;
      const s = l.qty * l.price, d = Math.abs(l.disc || 0);
      const t = Math.abs(l.qty) * step(l.price) + (Number.isInteger(l.qty) ? 0 : Math.abs(l.price) * step(l.qty)) + (whole ? 1 : 0.01);
      return ![s, s - d, s + d].some((v) => Math.abs(v - l.amount) <= t + 1e-6);
    });
    if (wrong.length) {
      const l = wrong[0];
      add('Cần xem', wrong.length + ' dòng có số lượng × đơn giá khác thành tiền, ví dụ "' + l.name.slice(0, 40) + '": ' + fmt(l.qty) + ' × ' + fmt(l.price) + ', ghi ' + fmt(l.amount));
    }
    if (rNet !== null && inv.net !== null && ![rNet, rNet - disc].some((v) => near(v, inv.net))) {
      add('Cần xem', 'Cộng tiền hàng theo thuế suất = ' + fmt(rNet) + ', khác tiền chưa thuế ' + fmt(inv.net));
    }
    // So từng nhóm thuế suất giữa các dòng hàng và bảng tổng hợp.
    const key = (s) => { const p = rate(s); return p === null ? s.toUpperCase() : p * 100 + '%'; };
    const allocated = gDisc && near(gDisc, disc) && inv.lines.every((l) => l.kind !== '3' || l.rate);
    if (!noAmount && (!disc || allocated) && inv.rates.length && goods.length && goods.every((l) => l.rate)) {
      const group = new Map();
      const at = (k) => { if (!group.has(k)) group.set(k, { g: [], d: [], r: [] }); return group.get(k); };
      for (const l of goods) at(key(l.rate)).g.push(l.amount);
      for (const l of inv.lines) if (l.kind === '3' && l.rate) at(key(l.rate)).d.push(Math.abs(l.amount || 0));
      for (const r of inv.rates) at(key(r.rate)).r.push(r.net);
      for (const [k, v] of group) {
        const g = sum(v.g), d = sum(v.d), r = sum(v.r);
        if (!near(g, r) && !near(g - d, r)) add('Cần xem', 'Thuế suất ' + k + ': các dòng hàng cộng ' + fmt(g - d) + ', bảng tổng hợp ghi ' + fmt(r));
      }
    }
    for (const r of inv.rates) {
      const p = rate(r.rate);
      // Mã hợp lệ trong danh mục thuế suất nhưng không kèm con số để tính lại.
      if (/^(KHAC|CTTC|KTPVDC|KTGTT)$/i.test(r.rate)) add('Lưu ý', 'Thuế suất ghi mã ' + r.rate + ', không có con số để tính lại tiền thuế');
      else if (p === null && !exempt(r.rate)) add('Cần xem', 'Không đọc được thuế suất ' + (r.rate || '(trống)'));
      if (r.net === null) add('Cần xem', 'Nhóm ' + r.rate + ' thiếu tiền hàng');
      if (p > 0 && r.tax === null) add('Cần xem', 'Nhóm ' + r.rate + ' thiếu tiền thuế');
      if (exempt(r.rate) && r.tax) add('Cần xem', 'Nhóm ' + r.rate + ' có tiền thuế ' + fmt(r.tax));
      if (p === null || r.net === null || r.tax === null) continue;
      if (!near(r.net * p, r.tax)) add('Cần xem', 'Thuế ' + r.rate + ' của ' + fmt(r.net) + ' phải là ' + fmt(r.net * p) + ', hóa đơn ghi ' + fmt(r.tax));
    }
    if (rTax !== null && inv.tax !== null && !near(rTax, inv.tax)) add('Cần xem', 'Cộng thuế từng thuế suất = ' + fmt(rTax) + ', khác tổng thuế ' + fmt(inv.tax));
    const pos = inv.serial[3] === 'M'; // khởi tạo từ máy tính tiền: không bắt buộc ký số, mã có dạng riêng
    if (/^C/.test(inv.serial)) {
      if (!inv.code) add('Cần xem', 'Ký hiệu loại có mã (C) nhưng không thấy mã của cơ quan thuế');
      else if (!(pos ? /^M[1-9]-\d{2}-[A-Z0-9]{5}-\d{11}$/ : /^[A-Z0-9]{34}$/i).test(inv.code)) add('Cần xem', 'Mã của cơ quan thuế không đúng dạng: ' + inv.code.slice(0, 40));
    }
    if (!inv.signed && !pos) add('Cần xem', 'Không thấy chữ ký số của người bán trong file');
    if (inv.relKind || inv.relNo) add('Lưu ý', (REL[inv.relKind] || 'Có hóa đơn liên quan') + ': ' + (inv.relNo || 'không ghi số'));
  }

  /* Trùng hoàn toàn thì bỏ bản sau. Chỉ thiếu chữ ký hoặc mã CQT thì giữ bản đầy đủ hơn.
   * Cùng số nhưng khác nội dung thì giữ cả hai và cảnh báo. */
  function dedupe(list) {
    const seen = new Map(), kept = [], dropped = [];
    for (const inv of list) {
      if (!inv.sellerTax || !inv.no) { kept.push(inv); continue; }
      const key = [inv.sellerTax.replace(/[\s-]/g, ''), inv.form, inv.serial, inv.no.replace(/^0+(?=\d)/, '')].join('|');
      const sig = inv.body;
      const prev = seen.get(key);
      if (!prev) { seen.set(key, [{ inv, sig }]); kept.push(inv); continue; }
      const same = prev.find((p) => p.sig === sig && (!p.inv.code || !inv.code || p.inv.code === inv.code));
      if (same) {
        const old = same.inv, full = (i) => (i.signed ? 1 : 0) + (i.code ? 1 : 0);
        const better = full(inv) > full(old);
        if (better) {
          inv.issues.push(...old.issues.filter((m) => m[1].startsWith('Trùng số')));
          kept[kept.indexOf(old)] = inv; same.inv = inv;
        }
        const [stay, gone] = better ? [inv, old] : [old, inv];
        dropped.push({ source: gone.source, first: stay.source, no: gone.no, partial: full(stay) !== full(gone) });
        continue;
      }
      for (const x of [prev[0].inv, inv]) {
        const other = x === inv ? prev[0].inv : inv;
        x.issues.push(['Lỗi', 'Trùng số hóa đơn nhưng khác nội dung với file ' + other.source]);
      }
      prev.push({ inv, sig });
      kept.push(inv);
    }
    return { kept, dropped };
  }

  /* Bản gốc và bản thay thế cùng có trong lô thì tổng đang cộng cả hai: báo cả hai bên. */
  function linkReplaced(list) {
    const at = new Map();
    const tax = (i) => i.sellerTax.replace(/[\s-]/g, '');
    for (const i of list) {
      if (!tax(i) || !i.form || !i.serial || !i.no) continue;
      const key = [tax(i), i.form, i.serial, i.no.replace(/^0+(?=\d)/, '')].join('|');
      if (!at.has(key)) at.set(key, []);
      at.get(key).push(i);
    }
    for (const i of list) {
      // Đơn vị sau chia tách, sáp nhập thay hóa đơn do MST cũ lập: MST của bản gốc nằm ở MSTCLQuan.
      const owner = i.relTax.replace(/[\s-]/g, '') || tax(i);
      if (i.relKind === '3' && list.some((o) => o !== i && tax(o) === owner && !o.relKind && (o.date || '') <= (i.date || '9999'))) {
        i.issues.push(['Cần xem', 'Thay thế nhiều hóa đơn theo bảng kê nhưng file không ghi số các bản gốc. Nếu bản gốc cũng có trong lô thì tổng đang cộng cả chúng']);
      }
      if (i.relKind !== '1') continue;
      const originals = (at.get(owner + '|' + i.relKey) || []).filter((o) => o !== i);
      if (!originals.length) continue;
      for (const old of originals) old.issues.push(['Cần xem', 'Đã bị thay thế bởi hóa đơn ' + i.form + i.serial + ' - ' + i.no + ' trong cùng lô, tổng đang cộng cả hai']);
      i.issues.push(['Cần xem', 'Bản gốc ' + i.relNo + ' cũng có trong lô, tổng đang cộng cả hai']);
    }
  }
  const counted = (i) => i.form !== '6';
  const flagged = (i) => i.issues.some(([lv]) => lv === 'Lỗi' || lv === 'Cần xem');

  function currencyGroups(invoices) {
    const groups = new Map();
    for (const i of invoices) {
      if (!counted(i)) continue;
      const c = i.currency || 'Chưa rõ';
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(i);
    }
    return groups;
  }

  // ---------- ZIP ----------
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

  async function inflate(bytes, limit) {
    const rd = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = []; let size = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      size += value.length;
      if (size > limit) { rd.cancel().catch(() => {}); throw new Error('File trong ZIP quá lớn'); }
      parts.push(value);
    }
    const out = new Uint8Array(size); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  function listZip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let e = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50 && i + 22 + v.getUint16(i + 20, true) === b.length) { e = i; break; }
    if (e < 0) throw new Error('File ZIP hỏng hoặc tải chưa xong');
    const count = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
    if (count === 0xffff || p === 0xffffffff) throw new Error('Chưa hỗ trợ ZIP64, hãy chia nhỏ file ZIP');
    if (v.getUint32(e + 4, true) || count !== v.getUint16(e + 8, true) || p + v.getUint32(e + 12, true) !== e)
      throw new Error('Mục lục ZIP không khớp hoặc ZIP chia nhiều phần');
    const out = [];
    for (let i = 0; i < count; i++) {
      if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('Mục lục ZIP bị hỏng');
      const flags = v.getUint16(p + 8, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      out.push({
        name: new TextDecoder('utf-8').decode(b.subarray(p + 46, p + 46 + nl)),
        encrypted: !!(flags & 1), method: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true),
        csize: v.getUint32(p + 20, true), size: v.getUint32(p + 24, true), offset: v.getUint32(p + 42, true),
      });
      p += 46 + nl + xl + cl;
    }
    if (p !== e) throw new Error('Mục lục ZIP không khớp với số file');
    return out;
  }

  async function readEntry(b, e) {
    if (e.encrypted) throw new Error('File ZIP có mật khẩu');
    if (e.size > LIMITS.entryBytes) throw new Error('File trong ZIP quá lớn');
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), o = e.offset;
    if (o + 30 > b.length || v.getUint32(o, true) !== 0x04034b50) throw new Error('ZIP bị hỏng');
    const s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
    const raw = b.subarray(s, s + e.csize);
    let data;
    if (e.method === 0) data = raw;
    else if (e.method === 8) data = await inflate(raw, LIMITS.entryBytes);
    else throw new Error('Kiểu nén ZIP chưa hỗ trợ (' + e.method + ')');
    if (crc32(data) !== e.crc) throw new Error('Nội dung trong ZIP bị hỏng (sai CRC)');
    return data;
  }

  // ---------- Đọc hàng loạt ----------
  async function readFiles(files, onProgress) {
    const invoices = [], errors = [], budget = { bytes: 0, entries: 0 };
    let ignored = 0;
    const sources = new Map();
    function sourceName(s) {
      let n = sources.get(s) || 1, alias = s;
      while (sources.has(alias)) alias = s.replace(/(\.(?:xml|zip))?$/i, ' (' + (++n) + ')$1');
      sources.set(s, n);
      if (alias !== s) sources.set(alias, 1);
      return alias;
    }
    const isZip = (n, b) => b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5);
    async function take(name, bytes, depth) {
      budget.bytes += bytes.length;
      if (budget.bytes > LIMITS.totalBytes) throw new Error('Vượt 1 GB dữ liệu một lần, hãy chia nhỏ');
      if (isZip(name, bytes) || /\.zip$/i.test(name)) {
        if (depth >= LIMITS.zipDepth) throw new Error('ZIP lồng nhau quá sâu');
        let found = 0;
        for (const e of listZip(bytes)) {
          if (/\/$/.test(e.name)) continue;
          if (!/\.(xml|zip)$/i.test(e.name)) { ignored++; continue; }
          found++;
          if (++budget.entries > LIMITS.entries) throw new Error('Quá nhiều file trong ZIP');
          const inner = sourceName(name + ' › ' + e.name);
          try {
            const data = await readEntry(bytes, e);
            // Bỏ tệp phụ AppleDouble theo dấu nhận diện, không suy đoán chỉ từ tên.
            if (/(^|\/)(__MACOSX\/|\._)/.test(e.name) && data[0] === 0 && data[1] === 5 && data[2] === 22 && data[3] === 7) { ignored++; found--; continue; }
            await take(inner, data, depth + 1);
          }
          catch (err) { errors.push({ source: inner, message: err.message }); }
        }
        if (!found) throw new Error('ZIP không có file XML nào');
        return;
      }
      if (!/\.xml$/i.test(name)) { ignored++; return; }
      const got = parseInvoices(decodeXml(bytes), name);
      for (const inv of got.invoices) invoices.push(inv);
      errors.push(...got.errors);
    }
    for (let i = 0; i < files.length; i++) {
      const f = files[i], name = sourceName(f.webkitRelativePath || f.name);
      if (!/\.(xml|zip)$/i.test(name)) ignored++;
      else {
        try { await take(name, new Uint8Array(await f.arrayBuffer()), 0); }
        catch (err) { errors.push({ source: name, message: err.message }); }
      }
      if (onProgress && (i % 20 === 19 || i === files.length - 1)) { onProgress(i + 1, files.length); await new Promise((r) => setTimeout(r)); }
    }
    const { kept, dropped } = dedupe(invoices);
    linkReplaced(kept);
    for (const [c, list] of currencyGroups(kept)) {
      if (list.length < 2) continue;
      const large = ['net', 'tax', 'total'].some((key) => digits(decimalSum(list.map((i) => i[key]))) > 15);
      if (large) list[0].issues.push(['Lỗi', 'Tổng lô ' + c + ' vượt 15 chữ số có nghĩa, Excel có thể làm tròn. Hãy chia nhỏ lô.']);
    }
    for (const i of kept) delete i.body;
    kept.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.sellerTax.localeCompare(b.sellerTax) || a.no.localeCompare(b.no, 'vi', { numeric: true }));
    return { invoices: kept, duplicates: dropped, errors, ignored };
  }

  // ---------- XLSX ----------
  const S = { text: 1, head: 2, money: 3, qty: 4, date: 5, error: 6, warn: 7, bold: 8, boldMoney: 9, int: 10, boldInt: 11 };
  const cell = (v, s) => ({ v, s });
  const esc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').slice(0, LIMITS.cellChars)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function col(i) { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
  const serial = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000);

  function sheetXml(sh) {
    if (sh.rows.length + 1 > LIMITS.excelRows) throw new Error('Trang "' + sh.name + '" vượt giới hạn dòng của Excel, hãy chia nhỏ');
    const out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'];
    sh.cols.forEach((c, i) => out.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + c[1] + '" customWidth="1"/>'));
    out.push('</cols><sheetData>');
    const all = [sh.cols.map((c) => cell(c[0], S.head))].concat(sh.rows);
    all.forEach((r, ri) => {
      out.push('<row r="' + (ri + 1) + '">');
      r.forEach((c, ci) => {
        if (!c || c.v === null || c.v === undefined || c.v === '') return;
        const ref = ' r="' + col(ci) + (ri + 1) + '" s="' + c.s + '"';
        // Mọi chữ đều ghi kiểu inlineStr nên nội dung bắt đầu bằng "=" không thành công thức.
        if (typeof c.v === 'number' && Number.isFinite(c.v)) out.push('<c' + ref + '><v>' + c.v + '</v></c>');
        else out.push('<c' + ref + ' t="inlineStr"><is><t xml:space="preserve">' + esc(c.v) + '</t></is></c>');
      });
      out.push('</row>');
    });
    out.push('</sheetData><autoFilter ref="A1:' + col(sh.cols.length - 1) + Math.max(1, sh.filterRows + 1) + '"/></worksheet>');
    return out.join('');
  }

  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00######"/><numFmt numFmtId="165" formatCode="#,##0.########"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts>'
    + '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
    + '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F5C4D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF8D7DA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1C2"/></patternFill></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
    + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/>'
    + '<xf numFmtId="49" fontId="0" fillId="4" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/>'
    + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    + '<xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>'
    + '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
    + '<xf numFmtId="3" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>'
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function zipStore(files) {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    for (const [name, text] of files) {
      const n = enc.encode(name), d = enc.encode(text), c = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 0x5a21, true);
      h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
      parts.push(new Uint8Array(h.buffer), n, d);
      const e = new DataView(new ArrayBuffer(46));
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(14, 0x5a21, true);
      e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, n.length, true); e.setUint32(42, off, true);
      dir.push(new Uint8Array(e.buffer), n);
      off += 30 + n.length + d.length;
    }
    const dl = dir.reduce((a, x) => a + x.length, 0), t = new DataView(new ArrayBuffer(22));
    t.setUint32(0, 0x06054b50, true); t.setUint16(8, files.length, true); t.setUint16(10, files.length, true); t.setUint32(12, dl, true); t.setUint32(16, off, true);
    return new Blob(parts.concat(dir, new Uint8Array(t.buffer)), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const KIND = { 1: 'Hàng hóa, dịch vụ', 2: 'Khuyến mại', 3: 'Chiết khấu', 4: 'Ghi chú', 5: 'Hàng hóa đặc trưng' };

  function buildSheets(res) {
    const T = (v) => cell(v, S.text), M = (v) => cell(v, Number.isInteger(v) ? S.int : S.money), Q = (v) => cell(v, Number.isInteger(v) ? S.int : S.qty);
    const B = (v) => cell(v, Number.isInteger(v) ? S.boldInt : S.boldMoney);
    const D = (i) => (i.date ? cell(serial(i.date), S.date) : T(i.rawDate));
    const inv = res.invoices;
    const status = (i) => {
      const lv = i.issues.map((x) => x[0]);
      return lv.includes('Lỗi') ? cell('Lỗi', S.error) : lv.includes('Cần xem') ? cell('Cần xem', S.warn) : T(lv.length ? 'Lưu ý' : 'Không thấy lỗi');
    };
    const main = inv.map((i, k) => [Q(k + 1), status(i), D(i), T(i.form), T(i.serial), T(i.no), T(i.sellerTax), T(i.seller), T(i.buyerTax), T(i.buyer),
      M(i.net), M(i.tax), M(i.discount), M(i.fees || null), M(i.total), T(i.currency || 'Chưa rõ'), Q(i.fx), T(i.pay), T(i.code), T(i.relNo), T(i.issues.map((x) => x[1]).join(' | ')), T(i.source), T(REL[i.relKind] || i.relKind), M(i.other), T(i.version)]);
    // Mỗi loại tiền một dòng tổng, không cộng lẫn VND với ngoại tệ.
    const totals = [], sellers = [];
    const amounts = (list) => ['net', 'tax', 'total'].map((key) => sum(list.map((i) => i[key])));
    for (const [currency, list] of currencyGroups(inv)) {
      const row = new Array(25).fill(null);
      row[7] = cell('CỘNG MỌI HÓA ĐƠN ĐÃ NHẬP, ' + currency, S.bold);
      [row[10], row[11], row[14]] = amounts(list).map(B);
      row[15] = cell(currency, S.bold);
      totals.push(row);

      // Thiếu MST thì giữ từng hóa đơn riêng, kể cả khi trùng tên người bán.
      const groups = new Map();
      for (const i of list) {
        const key = i.sellerTax.replace(/[\s-]/g, '') || i;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(i);
      }
      for (const [key, group] of groups) {
        const first = group[0], missing = typeof key !== 'string';
        const name = group.find((i) => i.seller)?.seller;
        sellers.push([T(missing ? 'Thiếu MST' : first.sellerTax), T(name), T(currency), Q(group.length),
          ...amounts(group).map(M), Q(group.filter(flagged).length), T(missing ? first.source : '')]);
      }
    }
    const lines = [], rates = [], issues = [];
    for (const i of inv) {
      for (const l of i.lines) lines.push([D(i), T(i.serial), T(i.no), T(i.sellerTax), T(i.seller), T(l.stt), T(KIND[l.kind] || l.kind), T(l.sku), T(l.name), T(l.unit), Q(l.qty), Q(l.price), M(l.disc), M(l.amount), T(l.rate), T(l.currency || i.currency)]);
      for (const r of i.rates) rates.push([D(i), T(i.serial), T(i.no), T(i.sellerTax), T(i.seller), T(r.rate), M(r.net), M(r.tax), T(i.currency)]);
      for (const [lv, m] of i.issues) issues.push([lv === 'Lỗi' ? cell(lv, S.error) : lv === 'Cần xem' ? cell(lv, S.warn) : T(lv), T(i.serial), T(i.no), T(i.sellerTax), T(m), T(i.source)]);
    }
    for (const e of res.errors) issues.push([cell('Không đọc được', S.error), null, null, null, T(e.message), T(e.source)]);
    for (const d of res.duplicates) issues.push([T('Đã bỏ bản trùng'), null, T(d.no), null, T((d.partial ? 'Cùng nội dung nhưng thiếu chữ ký hoặc mã CQT, đã giữ file ' : 'Giống hệt file ') + d.first), T(d.source)]);
    return [
      // Hàng trống ngăn Excel tự kéo dòng tổng vào vùng lọc và PivotTable.
      { name: 'Hóa đơn', filterRows: main.length, rows: totals.length ? main.concat([[]], totals) : main, cols: [['TT', 6], ['Tình trạng', 15], ['Ngày lập', 12], ['Mẫu số', 8], ['Ký hiệu', 11], ['Số HĐ', 11], ['MST người bán', 16], ['Người bán', 38], ['MST người mua', 16], ['Người mua', 38], ['Tiền chưa thuế', 17], ['Tiền thuế', 15], ['Chiết khấu TM', 15], ['Phí', 12], ['Tổng thanh toán', 17], ['Tiền tệ', 8], ['Tỷ giá', 10], ['Hình thức TT', 14], ['Mã CQT', 38], ['HĐ liên quan', 20], ['Chi tiết cảnh báo', 60], ['File gốc', 40], ['Loại quan hệ', 22], ['Giảm trừ khác', 15], ['Phiên bản XML', 12]] },
      { name: 'Hàng hóa', filterRows: lines.length, rows: lines, cols: [['Ngày lập', 12], ['Ký hiệu', 11], ['Số HĐ', 11], ['MST người bán', 16], ['Người bán', 34], ['STT', 6], ['Tính chất', 18], ['Mã hàng', 14], ['Tên hàng hóa, dịch vụ', 48], ['ĐVT', 9], ['Số lượng', 12], ['Đơn giá', 15], ['Chiết khấu', 14], ['Thành tiền', 17], ['Thuế suất', 10], ['Tiền tệ', 8]] },
      { name: 'Theo thuế suất', filterRows: rates.length, rows: rates, cols: [['Ngày lập', 12], ['Ký hiệu', 11], ['Số HĐ', 11], ['MST người bán', 16], ['Người bán', 38], ['Thuế suất', 10], ['Tiền chưa thuế', 17], ['Tiền thuế', 15], ['Tiền tệ', 8]] },
      { name: 'Cần kiểm tra', filterRows: issues.length, rows: issues, cols: [['Mức', 16], ['Ký hiệu', 11], ['Số HĐ', 11], ['MST người bán', 16], ['Nội dung', 80], ['File gốc', 48]] },
      { name: 'Theo người bán', filterRows: sellers.length, rows: sellers, cols: [['MST người bán', 18], ['Người bán', 38], ['Tiền tệ', 12], ['Số hóa đơn', 14], ['Tiền chưa thuế', 19], ['Tiền thuế', 17], ['Tổng thanh toán', 20], ['Số HĐ cần xem', 18], ['File gốc khi thiếu MST', 38]] },
    ];
  }

  function toXlsx(res) {
    const sheets = buildSheets(res), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
    const CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zipStore([
      ['[Content_Types].xml', X + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' + sheets.map((s, i) => '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="' + P + 'relationships">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', STYLES],
    ].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)])));
  }

  root.HoaDon = { readFiles, parseInvoices, decodeXml, taxCodeState, num, rate, sum, counted, flagged, dedupe, toXlsx, buildSheets, crc32, LIMITS, KIND };
})(typeof window !== 'undefined' ? window : globalThis);
