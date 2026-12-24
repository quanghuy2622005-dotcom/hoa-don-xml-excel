(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const numbers = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 21 });
  const money = (v) => v == null ? '—' : numbers.format(v);
  const day = (i) => i.date ? i.date.split('-').reverse().join('/') : i.rawDate || 'Chưa rõ ngày';
  const symbol = (i) => (i.form + i.serial) || '—';
  const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
  let invoices = [], busy = false;

  // Không diễn giải dữ liệu XML hoặc tên tệp như mã HTML.
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function party(title, name, tax, addr) {
    const el = node('section');
    el.append(node('h3', title), node('strong', name || 'Chưa có tên'), node('p', 'Mã số thuế ' + (tax || '—')));
    if (addr) el.append(node('p', addr));
    return el;
  }
  function table(title, headers, rows, cls) {
    const t = node('table', null, cls);
    t.createCaption().textContent = title;
    const head = t.createTHead().insertRow();
    for (const label of headers) {
      const th = node('th', label);
      th.scope = 'col';
      head.append(th);
    }
    const body = t.createTBody();
    for (const values of rows) {
      const tr = body.insertRow();
      values.forEach((v, n) => {
        const td = tr.insertCell();
        // Nhãn tĩnh cho kiểu trình bày trên điện thoại.
        td.dataset.label = headers[n];
        if (v instanceof HTMLElement) td.append(v);
        else td.textContent = v || '—';
      });
    }
    return t;
  }
  function item(l) {
    const desc = node('div', l.name || '—');
    const kind = l.kind && l.kind !== '1' ? (Object.hasOwn(HoaDon.KIND, l.kind) ? HoaDon.KIND[l.kind] : 'Tính chất ' + l.kind) : '';
    const extra = [kind, l.sku, l.disc == null ? '' : 'Chiết khấu ' + money(l.disc)].filter(Boolean);
    if (extra.length && extra.join(' · ') !== l.name) desc.append(node('small', extra.join(' · ')));
    return [l.stt, desc, l.unit, money(l.qty), money(l.price), l.rate, money(l.amount)];
  }

  function invoice(i) {
    const article = node('article');
    const heading = node('header');
    heading.append(node('p', 'Bản xem từ XML', 'label'), node('h2', i.type || 'Hóa đơn'),
      node('p', 'Số ' + (i.no || '—') + '   ·   Ký hiệu ' + symbol(i) + '   ·   ' + day(i), 'identity'),
      node('p', $('notice').textContent, 'print-notice'));
    const parties = node('div', null, 'parties');
    parties.append(party('Người bán', i.seller, i.sellerTax, i.sellerAddr), party('Người mua', i.buyer, i.buyerTax, i.buyerAddr));
    article.append(heading, parties);
    if (i.issues.length) {
      const warnings = node('ul', null, 'warnings');
      for (const [level, msg] of i.issues) {
        const li = node('li');
        li.append(node('strong', level + ' · '), node('span', msg));
        warnings.append(li);
      }
      article.append(warnings);
    }

    const cur = i.currency || 'Chưa rõ loại tiền';
    if (i.lines.length) {
      article.append(table('Hàng hóa, dịch vụ · ' + cur,
        ['STT', 'Tên hàng hóa, dịch vụ', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thuế suất', 'Thành tiền'],
        i.lines.map(item), 'goods'));
    } else article.append(node('p', 'Không có dòng hàng trong dữ liệu XML.', 'empty'));
    if (i.rates.length) {
      article.append(table('Theo thuế suất · ' + cur, ['Thuế suất', 'Tiền chưa thuế', 'Tiền thuế'],
        i.rates.map((r) => [r.rate, money(r.net), money(r.tax)]), 'rates'));
    }

    const totals = node('section', null, 'totals');
    const amounts = node('dl');
    // Đọc nguyên số do bên phát hành ghi. Không tính lại hoặc quy đổi ngoại tệ.
    for (const [label, v] of [['Tiền chưa thuế', i.net], ['Chiết khấu thương mại', i.discount],
      ['Giảm trừ khác', i.other], ['Tiền thuế', i.tax], ['Phí', i.fees || null]]) {
      if (v != null) amounts.append(node('dt', label), node('dd', money(v)));
    }
    amounts.append(node('dt', 'Tổng thanh toán', 'grand'), node('dd', money(i.total) + ' ' + cur, 'grand'));
    totals.append(amounts);
    if (i.totalWords) totals.append(node('p', i.totalWords, 'words'));
    article.append(totals);

    const meta = node('footer');
    const pay = [i.pay, i.fx != null && (i.currency !== 'VND' || i.fx !== 1) ? 'Tỷ giá ' + money(i.fx) : ''].filter(Boolean);
    if (pay.length) meta.append(node('p', 'Thanh toán · ' + pay.join(' · ')));
    meta.append(node('p', 'Mã cơ quan thuế · ' + (i.code || '—')), node('p', 'Tệp gốc · ' + i.source));
    article.append(meta);
    return article;
  }

  function show(n) {
    if (!invoices[n]) return;
    clearBatch();
    $('list').selectedIndex = n;
    $('prev').disabled = n === 0;
    $('next').disabled = n === invoices.length - 1;
    $('current').replaceChildren(invoice(invoices[n]));
  }

  function report(r) {
    const items = [];
    for (const e of r.errors) items.push(node('li', e.source + ' · ' + e.message));
    for (const d of r.duplicates) items.push(node('li', d.source + ' · Trùng với ' + d.first + ', đã giữ một bản.'));
    if (r.ignored) items.push(node('li', 'Bỏ qua ' + r.ignored + ' tệp phụ hoặc tệp không phải XML, ZIP.'));
    $('messages').replaceChildren(...items);
    $('exceptions').hidden = !items.length;
    $('exceptions').open = !!r.errors.length;
    $('summary').textContent = [r.errors.length + ' mục không đọc được', r.duplicates.length + ' bản trùng', r.ignored + ' tệp bỏ qua'].join(' · ');
    const flagged = invoices.filter((i) => i.issues.some(([lv]) => lv !== 'Lưu ý')).length;
    $('status').textContent = invoices.length ? 'Đã đọc ' + invoices.length + ' hóa đơn.' + (flagged ? ' Có ' + flagged + ' hóa đơn cần kiểm tra.' : '') : 'Không tìm thấy hóa đơn đọc được. Hãy chọn lại tệp XML hoặc ZIP.';
  }

  async function open(files) {
    if (!files.length || busy) return;
    busy = true;
    clearBatch();
    $('pick').disabled = $('choose').disabled = true;
    $('controls').hidden = $('exceptions').hidden = true;
    $('current').replaceChildren();
    $('list').replaceChildren();
    invoices = [];
    document.body.classList.remove('loaded');
    const progress = (n, total) => { $('status').textContent = 'Đang đọc ' + n + '/' + total + ' tệp…'; };
    progress(0, files.length);
    try {
      const result = await HoaDon.readFiles(files, progress);
      invoices = result.invoices;
      report(result);
      if (!invoices.length) return;
      const options = document.createDocumentFragment();
      invoices.forEach((i, n) => {
        const flag = i.issues.some(([lv]) => lv !== 'Lưu ý') ? 'Cần xem · ' : '';
        options.append(node('option', (n + 1) + '/' + invoices.length + ' · ' + flag + 'Số ' +
          (i.no || '—') + ' · ' + day(i) + ' · ' + (i.seller || i.sellerTax || '—') + ' · ' + i.source));
      });
      $('list').append(options);
      $('controls').hidden = false;
      $('printAll').hidden = invoices.length === 1;
      $('printAll').textContent = 'In tất cả (' + invoices.length + ')';
      document.body.classList.add('loaded');
      show(0);
    } catch (e) {
      $('status').textContent = 'Không mở được hóa đơn. ' + e.message;
    } finally {
      $('pick').value = '';
      $('pick').disabled = $('choose').disabled = busy = false;
    }
  }

  function clearBatch() {
    document.body.classList.remove('print-all');
    $('batch').replaceChildren();
  }
  async function printAll() {
    if (busy || !invoices.length) return;
    busy = true;
    const controls = document.querySelector('.screen');
    controls.inert = true;
    const status = $('status').textContent;
    const pages = document.createDocumentFragment();
    try {
      for (let n = 0; n < invoices.length; n++) {
        if (n % 15 === 0) {
          $('status').textContent = 'Đang chuẩn bị in ' + (n + 1) + '/' + invoices.length + ' hóa đơn…';
          await pause();
        }
        pages.append(invoice(invoices[n]));
      }
      $('batch').replaceChildren(pages);
      document.body.classList.add('print-all');
      $('status').textContent = status;
      window.print();
    } catch (e) {
      clearBatch();
      $('status').textContent = 'Không in được cả lô. ' + e.message;
    } finally {
      controls.inert = busy = false;
    }
  }

  $('choose').addEventListener('click', () => $('pick').click());
  $('pick').addEventListener('change', () => open(Array.from($('pick').files)));
  $('list').addEventListener('change', () => show($('list').selectedIndex));
  $('prev').addEventListener('click', () => show($('list').selectedIndex - 1));
  $('next').addEventListener('click', () => show($('list').selectedIndex + 1));
  $('printOne').addEventListener('click', () => { clearBatch(); window.print(); });
  $('printAll').addEventListener('click', printAll);
  addEventListener('afterprint', clearBatch);
  addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
    if (!busy) $('zone').classList.add('over');
  });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('zone').classList.remove('over'); });
  addEventListener('drop', (e) => {
    e.preventDefault();
    $('zone').classList.remove('over');
    open(Array.from(e.dataTransfer.files));
  });
})();
