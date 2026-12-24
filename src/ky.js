/* Kiểm nội dung hóa đơn có còn khớp chữ ký số trong file hay không (XMLDSig, XAdES).
 * Chạy trên máy bằng WebCrypto, không thư viện ngoài, không gọi mạng.
 * Chỉ có ba kết luận:
 *   khop  : đúng chuẩn, mọi phần được ký đều khớp, trong đó có dữ liệu hóa đơn;
 *   sai   : tính được trọn vẹn và chắc chắn không khớp;
 *   khong : không kiểm được. Mọi trường hợp chưa hỗ trợ hoặc chưa chắc đều vào đây, không báo "sai".
 * Không kiểm chuỗi tin cậy, thu hồi chứng thư hay trạng thái hóa đơn trên hệ thống thuế. */
(function (root) {
  'use strict';

  const XMLNS = 'http://www.w3.org/2000/xmlns/', XML = 'http://www.w3.org/XML/1998/namespace';
  const DS = 'http://www.w3.org/2000/09/xmldsig#', MORE = 'http://www.w3.org/2001/04/xmldsig-more#', MORE07 = 'http://www.w3.org/2007/05/xmldsig-more#';
  const XSI = 'http://www.w3.org/2001/XMLSchema-instance', XSD = 'http://www.w3.org/2001/XMLSchema';
  const HASH = {
    [DS + 'sha1']: 'SHA-1', 'http://www.w3.org/2001/04/xmlenc#sha256': 'SHA-256',
    [MORE + 'sha384']: 'SHA-384', 'http://www.w3.org/2001/04/xmlenc#sha512': 'SHA-512',
  };
  const SIZE = { 'SHA-1': 20, 'SHA-256': 32, 'SHA-384': 48, 'SHA-512': 64 };
  const RSA = { [DS + 'rsa-sha1']: 'SHA-1', [MORE + 'rsa-sha256']: 'SHA-256', [MORE + 'rsa-sha384']: 'SHA-384', [MORE + 'rsa-sha512']: 'SHA-512' };
  const PSS = { [MORE07 + 'sha1-rsa-MGF1']: 'SHA-1', [MORE07 + 'sha256-rsa-MGF1']: 'SHA-256', [MORE07 + 'sha384-rsa-MGF1']: 'SHA-384', [MORE07 + 'sha512-rsa-MGF1']: 'SHA-512' };
  const EXCL = 'http://www.w3.org/2001/10/xml-exc-c14n#';
  const C14N = {
    'http://www.w3.org/TR/2001/REC-xml-c14n-20010315': {}, 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315#WithComments': { comments: true },
    'http://www.w3.org/2006/12/xml-c14n11': { v11: true }, 'http://www.w3.org/2006/12/xml-c14n11#WithComments': { v11: true, comments: true },
    [EXCL]: { excl: true }, [EXCL + 'WithComments']: { excl: true, comments: true },
  };

  /* Lý do không kiểm được, viết cho người dùng đọc. */
  class Unsure extends Error {}
  const unsure = (m) => { throw new Unsure(m); };

  // ---------- Chuẩn hóa XML (Canonical XML 1.0, 1.1 và Exclusive 1.0) ----------
  // Chuẩn quy định so theo mã ký tự Unicode, còn toán tử < của JavaScript so theo UTF-16.
  function order(a, b) {
    const x = Array.from(a), y = Array.from(b);
    for (let i = 0; i < x.length && i < y.length; i++) if (x[i] !== y[i]) return x[i].codePointAt(0) - y[i].codePointAt(0);
    return x.length - y.length;
  }
  const TEXT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\r': '&#xD;' };
  const ATTR = { '&': '&amp;', '<': '&lt;', '"': '&quot;', '\t': '&#x9;', '\n': '&#xA;', '\r': '&#xD;' };
  const attrText = (s) => s.replace(/[&<"\t\n\r]/g, (c) => ATTR[c]);

  function declared(el, scope) {
    let out = scope;
    for (const a of el.attributes) {
      if (a.namespaceURI !== XMLNS) continue;
      if (out === scope) out = new Map(scope);
      out.set(a.prefix ? a.localName : '', a.value);
    }
    return out;
  }
  function inherited(el) {
    const up = [];
    for (let p = el.parentElement; p; p = p.parentElement) up.unshift(p);
    return up.reduce((scope, p) => declared(p, scope), new Map());
  }

  /* o: excl, comments, v11, prefixes (InclusiveNamespaces), skip (chữ ký phải bỏ ra khi tính).
   * layout chỉ dùng để tìm nguyên nhân khi phép tính đúng chuẩn đã không khớp:
   * strip bỏ khoảng trắng dàn trang (keep: trừ thẻ chỉ chứa khoảng trắng); indent dàn trang lại theo một kiểu; eol ghi mọi chỗ xuống dòng theo một kiểu; scope thay khai báo namespace
   * thừa kế; lang làm ngược quy tắc mang xml:lang của thẻ ngoài (.NET mang theo cả khi chuẩn hóa exclusive). */
  function canon(node, o, layout = {}) {
    const out = [];
    const prefixes = new Set(o.prefixes || []);
    function element(el, scope, shown, apex, depth = 0) {
      scope = declared(el, scope);
      const ns = [], attrs = [];
      const want = new Set();
      if (o.excl) {
        want.add(el.prefix || '');
        for (const a of el.attributes) if (a.prefix && a.namespaceURI !== XMLNS) want.add(a.prefix);
        for (const p of prefixes) if (scope.has(p)) want.add(p);
      } else for (const p of scope.keys()) want.add(p);
      want.delete('xml');
      let next = shown;
      for (const p of want) {
        if (p && !scope.has(p)) unsure('File dùng tiền tố "' + p + '" chưa khai báo');
        const v = scope.get(p) || '';
        if ((shown.get(p) || '') === v) continue;
        if (next === shown) next = new Map(shown);
        next.set(p, v);
        ns.push([p, v]);
      }
      for (const a of el.attributes) if (a.namespaceURI !== XMLNS) attrs.push([a.namespaceURI || '', a.localName, a.name, a.value]);
      // Chuẩn hóa thường mang theo xml:lang, xml:space của thẻ ngoài. Bản 1.1 xử lý xml:id và xml:base khác đi.
      if (apex && !o.excl !== !!layout.lang) {
        for (let p = el.parentElement; p; p = p.parentElement) {
          for (const a of p.attributes) {
            if (a.namespaceURI !== XML || attrs.some((x) => x[0] === XML && x[1] === a.localName)) continue;
            if (o.v11 && a.localName === 'base') unsure('File dùng xml:base ở thẻ ngoài, công cụ chưa hỗ trợ');
            if (o.v11 && a.localName === 'id') continue;
            attrs.push([XML, a.localName, a.name, a.value]);
          }
        }
      }
      ns.sort((a, b) => order(a[0], b[0]));
      attrs.sort((a, b) => order(a[0], b[0]) || order(a[1], b[1]));
      out.push('<', el.nodeName);
      for (const [p, v] of ns) out.push(p ? ' xmlns:' + p : ' xmlns', '="', attrText(v), '"');
      for (const [, , name, v] of attrs) out.push(' ', name, '="', attrText(v), '"');
      out.push('>');
      const tidy = layout.indent && el.firstElementChild && !Array.from(el.childNodes).some((c) => (c.nodeType === 3 || c.nodeType === 4) && !blank(c));
      const line = (n) => layout.indent.eol.replace('\r', TEXT['\r']) + layout.indent.unit.repeat(layout.indent.depth + n);
      for (let c = el.firstChild; c; c = c.nextSibling) {
        if (tidy && c.nodeType === 3) continue;
        if (tidy) out.push(line(depth + 1));
        visit(c, scope, next, false, depth + 1);
      }
      if (tidy) out.push(line(depth));
      out.push('</', el.nodeName, '>');
    }
    function blank(n) {
      for (let p = n.previousSibling; p && (p.nodeType === 3 || p.nodeType === 4); p = p.previousSibling) if (/[^ \t\r\n]/.test(p.data)) return false;
      for (let p = n; p && (p.nodeType === 3 || p.nodeType === 4); p = p.nextSibling) if (/[^ \t\r\n]/.test(p.data)) return false;
      return true;
    }
    function visit(n, scope, shown, apex, depth) {
      if (n === o.skip) return;
      switch (n.nodeType) {
        case 1: element(n, scope, shown, apex, depth); break;
        case 3: case 4: {
          if (layout.strip && blank(n) && !(layout.keep && !n.parentNode.firstElementChild)) break;
          const s = layout.eol ? n.data.replace(/\r\n?|\n/g, layout.eol) : n.data;
          out.push(s.replace(/[&<>\r]/g, (c) => TEXT[c]));
          break;
        }
        case 7: out.push('<?', n.target, n.data ? ' ' + n.data.replace(/\r/g, '&#xD;') : '', '?>'); break;
        case 8: if (o.comments) out.push('<!--', n.data.replace(/\r/g, '&#xD;'), '-->'); break;
        default: unsure('File có loại nội dung XML công cụ chưa hỗ trợ');
      }
    }
    if (node.nodeType === 9) {
      let before = true;
      for (const c of node.childNodes) {
        if (c.nodeType === 1) { visit(c, new Map(), new Map(), true); before = false; }
        else if (c.nodeType === 7 || (c.nodeType === 8 && o.comments)) {
          if (!before) out.push('\n');
          visit(c);
          if (before) out.push('\n');
        } else if (c.nodeType !== 8) unsure('File có khai báo DOCTYPE');
      }
    } else visit(node, layout.scope || inherited(node), new Map(), true);
    return new TextEncoder().encode(out.join(''));
  }

  // ---------- Base64, DER, chứng thư X.509 ----------
  function base64(s) {
    s = s.replace(/[ \t\r\n]/g, '');
    if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
    try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch (e) { return null; }
  }
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  function tlv(b, at, end) {
    if (at + 2 > end) throw new Error('DER');
    const tag = b[at++];
    let len = b[at++];
    if (len & 0x80) {
      let n = len & 0x7f;
      if (!n || n > 4 || at + n > end) throw new Error('DER');
      for (len = 0; n--;) len = len * 256 + b[at++];
    }
    if (at + len > end) throw new Error('DER');
    return { tag, from: at, to: at + len };
  }
  function parts(b, t) {
    const out = [];
    for (let at = t.from; at < t.to;) { const x = tlv(b, at, t.to); out.push(x); at = x.to; }
    return out;
  }
  function oid(b, t) {
    const out = [Math.min(2, Math.floor(b[t.from] / 40))];
    out.push(b[t.from] - out[0] * 40);
    for (let i = t.from + 1, v = 0; i < t.to; i++) { v = v * 128 + (b[i] & 0x7f); if (!(b[i] & 0x80)) { out.push(v); v = 0; } }
    return out.join('.');
  }
  function names(b, t) {
    const out = [];
    for (const set of parts(b, t)) for (const pair of parts(b, set)) {
      const [k, v] = parts(b, pair), raw = b.subarray(v.from, v.to);
      const enc = v.tag === 0x1e ? 'utf-16be' : v.tag === 0x14 ? 'windows-1252' : 'utf-8';
      out.push([oid(b, k), new TextDecoder(enc).decode(raw)]);
    }
    return out;
  }
  function time(b, t) {
    const s = String.fromCharCode(...b.subarray(t.from, t.to));
    const m = /^(\d{2}|\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?Z$/.exec(s);
    if (!m || (m[1].length === 4) !== (t.tag === 0x18)) throw new Error('DER');
    const y = m[1].length === 4 ? +m[1] : +m[1] + (+m[1] < 50 ? 2000 : 1900);
    return Date.UTC(y, +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  }
  function certificate(b) {
    try {
      const [tbs] = parts(b, tlv(b, 0, b.length)), f = parts(b, tbs);
      if (f[0].tag === 0xa0) f.shift();
      const [, , issuer, valid, subject, spki] = f;
      const [from, to] = parts(b, valid).map((t) => time(b, t));
      const [alg, bits] = parts(b, spki);
      const cert = { der: b, from, to, subject: names(b, subject), issuer: names(b, issuer), key: null };
      if (oid(b, parts(b, alg)[0]) === '1.2.840.113549.1.1.1') {
        const [n, e] = parts(b, tlv(b, bits.from + 1, bits.to)).map((t) => {
          let i = t.from;
          while (i < t.to - 1 && !b[i]) i++;
          return b.subarray(i, t.to);
        });
        cert.key = { n, e };
      }
      const get = (list, ...ids) => { for (const id of ids) for (const [k, v] of list) if (k === id && v.trim()) return v.trim(); return ''; };
      cert.name = get(cert.subject, '2.5.4.3', '2.5.4.10');
      cert.by = get(cert.issuer, '2.5.4.3', '2.5.4.10');
      cert.tax = taxIds(cert.subject);
      return cert;
    } catch (e) { return null; }
  }
  /* Chứng thư Việt Nam thường ghi "MST:9900000016" ở trường UID; chứng thư cá nhân ghi "CCCD:...". */
  function taxIds(subject) {
    const out = [];
    for (const [k, v] of subject) {
      const m = /(?:MST|CCCD|VATVN|TAXVN)\s*[:\-]?\s*(\d{10}(?:-?\d{3})?|\d{12})(?!\d)/i.exec(v)
        || (['0.9.2342.19200300.100.1.1', '2.5.4.97'].includes(k) && /^\s*(\d{10}(?:-?\d{3})?|\d{12})\s*$/.exec(v));
      if (m) out.push(m[1].replace('-', ''));
    }
    return [...new Set(out)];
  }

  // ---------- Chữ ký ----------
  const kids = (el, name, ns) => el ? Array.from(el.children).filter((c) => c.localName === name && (!ns || c.namespaceURI === ns)) : [];
  const kid = (el, name) => kids(el, name, DS)[0] || null;
  const algorithm = (el) => (el && el.getAttribute('Algorithm') || '').trim();
  const short = (s) => s.replace(/^.*[/#](?=.)/, '').slice(0, 60) || 'không ghi';

  function canonOf(el) {
    const id = algorithm(el), base = C14N[id];
    if (!base) return null;
    const list = kids(el, 'InclusiveNamespaces', EXCL)[0];
    return { id, ...base, prefixes: list ? (list.getAttribute('PrefixList') || '').split(/\s+/).filter(Boolean).map((p) => p === '#default' ? '' : p) : [] };
  }

  /* Các cách ghi file khác nhau của cùng một dữ liệu. Khớp một trong số này nghĩa là dữ liệu trong thẻ
   * vẫn như lúc ký, chỉ vỏ ngoài khác. Khi đó không được báo là bị sửa. */
  function layouts(target, size) {
    const up = [];
    for (let p = target.parentElement; p; p = p.parentElement) up.unshift(p);
    const now = target.nodeType === 1 ? inherited(target) : new Map();
    // Khai báo thừa kế có thể có lúc ký: của riêng các thẻ gần nhất (thẻ ngoài được bọc thêm sau), hoặc bộ xsi, xsd thường gặp.
    const sets = up.map((_, i) => up.slice(i).reduce((scope, p) => declared(p, scope), new Map()));
    sets.push(new Map(), new Map([['xsi', XSI], ['xsd', XSD]]));
    if (now.get('')) sets.push(new Map([['', now.get('')]]), new Map([['', now.get('')], ['xsi', XSI], ['xsd', XSD]]));
    const seen = new Map([[null, null]]), text = (m) => JSON.stringify([...m].filter(([, v]) => v).sort());
    for (const m of sets) if (text(m) !== text(now) && !seen.has(text(m))) seen.set(text(m), m);
    const scopes = [...seen.values()], out = [];
    const langs = up.some((p) => Array.from(p.attributes).some((a) => a.namespaceURI === XML)) ? [false, true] : [false];
    for (const lang of langs) for (const scope of scopes) for (const l of [{}, { strip: true }, { strip: true, keep: true }, { eol: '\r\n' }, { eol: '\n' }]) {
      if (lang || scope || l.strip || l.eol) out.push({ ...l, scope, lang });
    }
    // Ký lúc file đang dàn trang, sau đó phần mềm bỏ hoặc đổi cách dàn trang. Thử các kiểu dàn trang thường gặp.
    if (size < 1e6) {
      const depths = [...new Set([0, -1, -2, 1, 2].map((d) => Math.max(0, up.length + d)))];
      for (const scope of scopes) for (const unit of ['  ', '\t', '    ']) for (const eol of ['\r\n', '\n']) for (const depth of depths) out.push({ scope, strip: true, keep: true, indent: { unit, eol, depth } });
    }
    return out;
  }
  function layoutText(l) {
    return [l.strip && 'khoảng trắng dàn trang giữa các thẻ', l.eol && 'kiểu xuống dòng', (l.scope || l.lang) && 'khai báo ở thẻ ngoài'].filter(Boolean).join(' và ');
  }
  /* Thử phép tính đúng chuẩn trước, sau đó mới thử các cách ghi khác. test nhận dữ liệu, trả true nếu khớp. */
  async function compare(target, o, test) {
    const exact = canon(target, o);
    if (await test(exact)) return { state: 'khop' };
    for (const l of layouts(target, exact.length)) {
      let data;
      try { data = canon(target, o, l); } catch (e) { continue; } // bỏ khai báo đang được dùng
      if (await test(data)) return { state: 'khong', layout: true, why: 'Dữ liệu trong thẻ vẫn như lúc ký, chỉ khác ' + layoutText(l) + '. File có thể đã được phần mềm lưu lại' };
    }
    return { state: 'sai' };
  }

  function findId(id, sig, scope) {
    const doc = sig.ownerDocument, q = CSS.escape(id);
    const all = Array.from(doc.querySelectorAll('[Id="' + q + '"],[ID="' + q + '"],[id="' + q + '"]'));
    if (all.length < 2) return all[0] || null;
    // Nhiều hóa đơn trong một file có thể dùng chung một Id. Trong một hóa đơn thì Id phải là duy nhất.
    const near = all.filter((e) => scope.contains(e));
    if (near.length !== 1) unsure('Có nhiều thẻ trùng định danh "' + id.slice(0, 40) + '" nên không biết chữ ký trỏ tới thẻ nào');
    return near[0];
  }

  function targetName(t, dl) {
    if (t.nodeType === 9 || (t !== dl && t.contains(dl))) return 'toàn bộ file';
    if (t === dl) return 'dữ liệu hóa đơn';
    if (t.localName === 'MCCQT') return 'mã cơ quan thuế';
    if (t.localName === 'SignedProperties' || t.querySelector('SigningTime') || t.localName === 'SigningTime') return 'thông tin và thời điểm ký';
    return 'phần ' + t.localName.slice(0, 40);
  }

  async function reference(ref, sig, scope, dl) {
    const uri = ref.getAttribute('URI');
    const hash = HASH[algorithm(kid(ref, 'DigestMethod'))];
    if (uri == null || (uri && uri[0] !== '#') || /^#xpointer\(/i.test(uri)) unsure('Chữ ký trỏ tới dữ liệu theo cách công cụ chưa hỗ trợ');
    let id = uri.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* giữ nguyên */ }
    const target = uri ? findId(id, sig, scope) : sig.ownerDocument;
    if (!target) unsure('Không tìm thấy phần được ký "' + id.slice(0, 40) + '" trong file');
    const r = { target, name: targetName(target, dl), hash, has: (n) => target.contains(n) };
    if (!hash) unsure('Thuật toán băm chưa hỗ trợ: ' + short(algorithm(kid(ref, 'DigestMethod'))));
    const expected = base64((kid(ref, 'DigestValue') || { textContent: '' }).textContent);
    if (!expected || expected.length !== SIZE[hash]) unsure('Mã băm ghi trong chữ ký không đúng định dạng');
    let o = null, skip = null;
    for (const t of kids(kid(ref, 'Transforms'), 'Transform', DS)) {
      if (algorithm(t) === DS + 'enveloped-signature' && !o) { skip = sig; continue; }
      const c = canonOf(t);
      if (!c || (o && o.id !== c.id)) unsure('Phép biến đổi dữ liệu chưa hỗ trợ: ' + short(algorithm(t)));
      o = c;
    }
    // Tham chiếu trong cùng file luôn bỏ ghi chú XML, theo mục 4.4.3.3 của chuẩn XMLDSig.
    o = { ...(o || {}), comments: false, skip };
    Object.assign(r, await compare(target, o, async (data) => same(new Uint8Array(await crypto.subtle.digest(hash, data)), expected)));
    // Chữ ký bỏ chính nó ra khi tính, nên phần nằm trong nó không được phủ, trừ khi được trỏ tới riêng.
    r.has = (n) => target.contains(n) && !(skip && target.contains(skip) && skip.contains(n));
    r.covers = target.contains(dl) && !(skip && skip.contains(dl));
    if (r.state === 'sai' && target !== dl) {
      // Ký cả file rồi mới thêm mã cơ quan thuế, chữ ký khác hoặc bọc vào thông điệp thì mã băm chắc chắn đổi, dù không ai sửa hóa đơn.
      const later = Array.from(target.getElementsByTagNameNS('*', 'Signature')).some((s) => s !== sig && !sig.contains(s) && !s.contains(target))
        || ['MCCQT', 'DLQRCode'].some((n) => target.localName !== n && target.getElementsByTagNameNS('*', n).length)
        || (target.nodeType === 9 && target.documentElement !== scope);
      if (later) unsure('Chữ ký bao cả file, mà mã cơ quan thuế, mã QR, chữ ký khác hoặc thẻ bọc ngoài có thể được thêm vào sau, nên không kết luận được');
    }
    return r;
  }

  function method(el) {
    const id = algorithm(el);
    if (RSA[id]) return { name: 'RSASSA-PKCS1-v1_5', hash: RSA[id] };
    if (PSS[id]) return { name: 'RSA-PSS', hash: PSS[id], saltLength: SIZE[PSS[id]] };
    if (id !== MORE07 + 'rsa-pss') unsure('Thuật toán chữ ký chưa hỗ trợ: ' + short(id));
    const p = kids(el, 'RSAPSSParams')[0], d = kids(p, 'DigestMethod')[0];
    const mgf = kids(p, 'MaskGenerationFunction')[0], md = kids(mgf, 'DigestMethod')[0];
    const hash = d ? HASH[algorithm(d)] : 'SHA-256';
    const salt = kids(p, 'SaltLength')[0], trailer = kids(p, 'TrailerField')[0];
    const saltLength = salt ? Number(salt.textContent) : SIZE[hash];
    // WebCrypto chỉ nhận MGF1 dùng cùng hàm băm và trailer bằng 1, đúng như Quyết định 1233 quy định.
    if (!hash || (mgf && algorithm(mgf) !== MORE07 + 'MGF1') || (md ? HASH[algorithm(md)] : 'SHA-256') !== hash
      || !Number.isInteger(saltLength) || saltLength < 0 || (trailer && trailer.textContent.trim() !== '1')) unsure('Tham số RSA-PSS chưa hỗ trợ');
    return { name: 'RSA-PSS', hash, saltLength };
  }

  const url64 = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function signedInfo(sig, info, certs) {
    const m = method(kid(info, 'SignatureMethod')), o = canonOf(kid(info, 'CanonicalizationMethod'));
    if (!o) unsure('Cách chuẩn hóa XML chưa hỗ trợ: ' + short(algorithm(kid(info, 'CanonicalizationMethod'))));
    const value = base64((kid(sig, 'SignatureValue') || { textContent: '' }).textContent);
    if (!value) unsure('Giá trị chữ ký trong file trống hoặc hỏng');
    const usable = certs.filter((c) => c.key);
    if (!usable.length) unsure('Chứng thư dùng loại khóa công cụ chưa hỗ trợ');
    const fit = usable.filter((c) => c.key.n.length === value.length);
    if (!fit.length) unsure('Độ dài chữ ký không hợp với khóa trong chứng thư');
    let best = null;
    for (const c of fit) {
      let key;
      try {
        key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: url64(c.key.n), e: url64(c.key.e), ext: true }, { name: m.name, hash: m.hash }, false, ['verify']);
      } catch (e) { best = best || { state: 'khong', why: 'Trình duyệt không nhận khóa trong chứng thư', cert: c }; continue; }
      const r = await compare(info, o, (data) => crypto.subtle.verify(m, key, value, data));
      r.cert = c; r.hash = m.hash;
      if (r.state === 'khop') return r;
      if (!best || best.state === 'sai' || r.layout) best = r;
    }
    return best;
  }

  const ROLE = { NBan: 'Người bán', NMua: 'Người mua', CQT: 'Cơ quan thuế', NTHop: 'Đơn vị tổng hợp', CCKSKhac: 'Chữ ký khác' };
  function role(sig, scope) {
    for (let p = sig.parentElement; p; p = p.parentElement) {
      if (Object.hasOwn(ROLE, p.localName)) return p.localName;
      if (p === scope) break;
    }
    return 'CCKSKhac';
  }
  /* Ưu tiên thời điểm nằm trong phần được ký. Thẻ nằm ngoài thì ai cũng thêm hoặc sửa được. */
  function signingTime(sig, inside) {
    const all = Array.from(sig.getElementsByTagNameNS('*', 'SigningTime')).filter((e) => !e.firstElementChild);
    const el = all.find(inside) || all[0];
    const raw = el ? el.textContent.trim() : '';
    const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?(Z|[+-]\d\d:\d\d)?$/.exec(raw);
    // Quy định Việt Nam ghi giờ địa phương, không kèm múi giờ.
    const at = m ? Date.parse(m[1] + (m[2] || '+07:00')) : NaN;
    return raw ? { raw: raw.slice(0, 40), at: Number.isNaN(at) ? null : at, signed: inside(el) } : null;
  }

  async function one(sig, scope, dl, shown) {
    const res = { role: role(sig, scope), state: 'khong', why: [], notes: [], cert: null, time: signingTime(sig, () => false), covers: false, shown: [] };
    res.who = ROLE[res.role];
    try {
      const info = kid(sig, 'SignedInfo');
      if (!info) unsure('Phần chữ ký trong file trống');
      if (kids(sig, 'SignedInfo', DS).length > 1) unsure('Chữ ký có cấu trúc lạ');
      const x509 = kids(kid(sig, 'KeyInfo'), 'X509Data', DS).flatMap((d) => kids(d, 'X509Certificate', DS));
      if (!x509.length) unsure('File không kèm chứng thư số nên không có khóa để kiểm');
      const certs = x509.map((c) => base64(c.textContent)).map((b) => b && certificate(b)).filter(Boolean);
      if (!certs.length) unsure('Chứng thư số trong file không đọc được, có thể là file mẫu chưa ký thật');
      const pick = (c) => ({ name: c.name, by: c.by, tax: c.tax, from: c.from, to: c.to });
      res.cert = pick(certs[0]);
      if (!root.crypto || !crypto.subtle) unsure('Trình duyệt này không có sẵn bộ kiểm mật mã');
      const refs = kids(info, 'Reference', DS);
      if (!refs.length) unsure('Chữ ký không ghi phần dữ liệu được ký');

      const main = await signedInfo(sig, info, certs);
      if (main.cert) res.cert = pick(main.cert);
      if (main.state === 'khong' && !main.layout) unsure(main.why);
      const got = [];
      for (const ref of refs) {
        try { got.push(await reference(ref, sig, scope, dl)); }
        catch (e) { if (!(e instanceof Unsure)) throw e; got.push({ state: 'khong', why: e.message }); }
      }
      res.covers = got.some((r) => r.covers && r.state === 'khop');
      const intact = [main, ...got].every((r) => r.state !== 'sai') ? got.filter((r) => r.state === 'khop' || r.layout) : [];
      res.time = signingTime(sig, (e) => intact.some((r) => r.has(e)));
      const wrong = got.filter((r) => r.state === 'sai');
      if (wrong.length) {
        res.state = 'sai';
        res.why.push('Phần không khớp: ' + [...new Set(wrong.map((r) => r.name))].join(', '));
        if (res.covers) res.why.push('Riêng dữ liệu hóa đơn vẫn khớp mã băm trong chữ ký');
      } else if (main.state === 'sai') {
        res.state = 'sai';
        res.why.push('Phần chữ ký trong file không khớp với khóa trong chứng thư kèm theo');
      } else {
        const doubts = [main, ...got].filter((r) => r.state === 'khong').map((r) => r.why);
        // Phần được ký có thể là bản khác nằm chỗ khác trong file: không được nói gì về dữ liệu đang hiện.
        if (!res.covers && got.every((r) => !r.covers && r.target)) doubts.splice(0, doubts.length, 'Chữ ký này không phủ phần dữ liệu hóa đơn');
        res.why.push(...new Set(doubts));
        if (!doubts.length) {
          res.state = 'khop';
          res.shown = shown.filter((n) => got.some((r) => r.has(n)));
        }
      }
      if (main.cert) {
        const box = Array.from(sig.getElementsByTagNameNS('*', 'CertDigest'))[0];
        const h = box && HASH[algorithm(kids(box, 'DigestMethod')[0])], v = box && kids(box, 'DigestValue')[0];
        const want = v && base64(v.textContent);
        if (h && want && !same(new Uint8Array(await crypto.subtle.digest(h, main.cert.der)), want)) res.notes.push('Chứng thư kèm theo khác chứng thư ghi trong phần thông tin ký, tên bên dưới có thể không đúng người ký');
      }
      if ([main, ...got].some((r) => r.hash === 'SHA-1')) res.notes.push('Chữ ký dùng SHA-1, thuật toán cũ và yếu');
    } catch (e) {
      res.state = 'khong';
      res.why = [e instanceof Unsure ? e.message : 'Có lỗi khi kiểm chữ ký: ' + e.message];
    }
    if (res.cert && res.time && res.time.signed && res.time.at != null) {
      const day = 86400000; // nới một ngày vì có phần mềm ghi lệch múi giờ
      res.inTerm = res.time.at >= res.cert.from - day && res.time.at <= res.cert.to + day;
    }
    return res;
  }

  /* So MST trong chứng thư với MST trên hóa đơn: giong, nhanh (cùng 10 số gốc), khac, thieu. */
  function compareTax(cert, tax) {
    const t = (tax || '').replace(/[\s-]/g, '');
    if (!cert || !cert.tax.length || !t) return 'thieu';
    if (cert.tax.includes(t)) return 'giong';
    // Số định danh cá nhân 12 số và mã số thuế 10 số là hai loại số, khác nhau không nói lên điều gì.
    const like = cert.tax.filter((c) => (c.length === 12) === (t.length === 12));
    if (!like.length) return 'thieu';
    return t.length !== 12 && like.some((c) => c.slice(0, 10) === t.slice(0, 10)) ? 'nhanh' : 'khac';
  }

  /* dl: thẻ DLHDon đang được hiện. Trả về kết luận chung và từng chữ ký của hóa đơn đó.
   * code, receipts: mã cơ quan thuế và phần biên lai nằm ngoài DLHDon có được chữ ký nào phủ không. */
  async function check(dl) {
    const doc = dl.ownerDocument, parent = dl.parentElement;
    const scope = parent && parent.localName === 'HDon' ? parent
      : doc.getElementsByTagNameNS('*', 'DLHDon').length === 1 ? doc.documentElement : parent || dl;
    const list = Array.from(scope.getElementsByTagNameNS(DS, 'Signature'));
    const signatures = [];
    // Phải lấy đúng thẻ mà trang đang hiện, như trong readInvoice.
    const outer = parent && parent.localName === 'HDon' ? parent : dl;
    const code = kids(outer, 'MCCQT')[0] || outer.getElementsByTagNameNS('*', 'MCCQT')[0];
    const slips = [...kids(outer, 'DLBLai'), ...kids(outer, 'TTTToan')];
    for (const s of list) signatures.push(await one(s, scope, dl, [code, ...slips].filter(Boolean)));
    const seller = signatures.filter((s) => s.role === 'NBan');
    const state = signatures.some((s) => s.state === 'sai') ? 'sai' : seller.length && seller.every((s) => s.state === 'khop') ? 'khop' : 'khong';
    return { state, signatures, seller: seller.length > 0, code: !!code && signatures.some((s) => s.role === 'CQT' && s.shown.includes(code)),
      receipts: slips.every((n) => seller.some((s) => s.shown.includes(n))) };
  }

  root.HoaDonKy = { check, compareTax, canon, certificate };
})(typeof window !== 'undefined' ? window : globalThis);
