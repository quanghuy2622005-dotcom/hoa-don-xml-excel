/* Chạy trước mọi mã khác, chỉ dùng cú pháp cũ để trình duyệt cũ vẫn đọc được.
 * Ngưỡng theo dữ liệu tương thích của MDN: giải nén deflate-raw có từ Chrome, Edge 103, Firefox 113, Safari 16.4. */
(function () {
  try {
    new DecompressionStream('deflate-raw');
    new RegExp('(?<!a)b');
    if (Object.hasOwn && Element.prototype.replaceChildren) return;
  } catch (e) { /* báo bên dưới */ }
  window.QUA_CU = true;
  var box = document.createElement('p'), list = document.querySelectorAll('button,input,select'), i;
  box.id = 'quaCu';
  box.setAttribute('role', 'alert');
  box.style.cssText = 'margin:16px 0;padding:12px 16px;border-radius:8px;text-align:left;font-weight:600;color:#5c3600;background:#fff0c2';
  box.appendChild(document.createTextNode('Trình duyệt này quá cũ nên công cụ không chạy được. Hãy cập nhật trình duyệt, hoặc mở trang bằng Chrome hay Edge từ bản 103, Firefox từ bản 113, Safari từ bản 16.4. iPhone và iPad cần iOS 16.4 trở lên, kể cả khi dùng Chrome.'));
  document.querySelector('header').appendChild(box);
  for (i = 0; i < list.length; i++) list[i].disabled = true;
})();
