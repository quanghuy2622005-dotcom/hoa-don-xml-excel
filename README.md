# Gộp hóa đơn điện tử XML thành Excel

**Bản thử nghiệm.** Miễn phí, chạy ngay trong trình duyệt, không giới hạn số hóa đơn. Hóa đơn không rời khỏi máy của bạn.

![Kết quả với bốn hóa đơn mẫu](docs/minh-hoa.png)

**[Dùng ngay trên web](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/)** hoặc **[tải bản mới nhất](https://github.com/quanghuy2622005-dotcom/hoa-don-xml-excel/releases/latest/download/gop-hoa-don-xml.html)** (một file HTML) rồi mở bằng Chrome hoặc Edge, chọn các file XML, ZIP hoặc cả thư mục, rồi bấm **Tải file Excel**. Không cần cài đặt, dùng được khi ngắt mạng. Thư mục `mau-thu/` có bốn hóa đơn giả để thử.

Chỉ cần đọc hoặc in vài hóa đơn? Dùng trang **[Xem và in hóa đơn XML](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/xem-hoa-don.html)**: mở XML hoặc ZIP, xem dạng dễ đọc, in A4 hoặc lưu PDF. Trang này còn thử nghiệm đối chiếu nội dung với chữ ký số có trong file, giúp phát hiện file bị sửa sau khi ký. Phần đối chiếu chữ ký chưa được thử với hóa đơn thật.

Cần biết sổ kế toán thiếu hay lệch hóa đơn nào? Dùng trang **[Đối chiếu hóa đơn với sổ kế toán](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/doi-chieu-so.html)**: chọn XML, ZIP hoặc bảng Excel ở một bên, sổ `.xlsx` hoặc `.csv` ở bên kia. Trang chia kết quả thành khớp, lệch tiền, chỉ có một bên và không chắc, kèm số dòng trong sổ. Có nút thử với dữ liệu giả.

## In English
Free browser tools for Vietnamese e-invoice XML files, with English labels and Excel headings: **[XML to Excel](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/en/)**, **[view and print](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/en/view-invoice.html)**, **[reconcile with a ledger](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/en/reconcile.html)** (English or Vietnamese `.xlsx`, `.csv`) and a **[short guide with a glossary](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/en/guide.html)**. Files stay on your computer. Invoice data is not translated. The digital signature check is experimental. Tested only on made-up invoices and public samples, not on real invoices yet.

## Hướng dẫn theo việc cần làm
Mỗi trang kèm cách làm không cần công cụ này, phần lớn có video khoảng một phút.
- [Mở file XML hóa đơn](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/mo-file-xml-hoa-don.html)
- [Gộp nhiều XML vào Excel](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/gop-xml-vao-excel.html)
- [Tìm hóa đơn trùng](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/tim-hoa-don-trung.html)
- [Kiểm tra lệch tiền thuế](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/kiem-tra-tien-thue.html)
- [Lập bảng kê mua vào](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/bang-ke-mua-vao.html)
- [Đối chiếu với sổ kế toán bằng Excel](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/doi-chieu-hoa-don-voi-so.html)
- [Ý nghĩa từng cảnh báo](https://quanghuy2622005-dotcom.github.io/hoa-don-xml-excel/huong-dan.html)

## Có gì trong file Excel
| Trang | Nội dung |
|---|---|
| Hóa đơn | Mỗi hóa đơn một dòng, có tình trạng. Dòng tổng riêng cho từng loại tiền nằm cách dữ liệu một hàng trống để bộ lọc và PivotTable không cộng trùng |
| Hàng hóa | Từng dòng hàng của mọi hóa đơn |
| Theo thuế suất | Tiền hàng và tiền thuế theo từng thuế suất |
| Cần kiểm tra | Các cảnh báo, file không đọc được, bản trùng đã bỏ |
| Theo người bán | Mỗi mã số thuế và loại tiền một dòng: số hóa đơn, tiền chưa thuế, thuế, tổng, số hóa đơn cần xem |

## Kiểm tra tự động
- Số lượng × đơn giá, cộng dòng hàng, tiền theo từng thuế suất, tiền thuế và tổng thanh toán.
- Định dạng và số kiểm tra của mã số thuế.
- Hóa đơn trùng; hóa đơn cùng số nhưng khác nội dung; bản gốc và bản thay thế nằm cùng một lô.
- Ký hiệu hóa đơn, dạng mã cơ quan thuế, có hay không chữ ký số của người bán.

## Giới hạn
- Dòng tổng cộng **mọi hóa đơn đã nhập**, kể cả bản bị cảnh báo. Đây không phải số liệu để kê khai ngay.
- Đã đối chiếu quy tắc với Quyết định 1233/QĐ-CT (phiên bản 2.1.1) và thử 48 kiểu hóa đơn giả dựng theo văn bản này; chưa có lược đồ XSD chính thức để chạy. Biên lai trong hóa đơn mẫu 8, 9 và hóa đơn nhiều tỷ giá chỉ được cảnh báo, chưa tính vào bảng.
- Không xác nhận hóa đơn hợp lệ và không tra trạng thái hóa đơn trên hệ thống của cơ quan thuế. Hãy tra cứu tại hoadondientu.gdt.gov.vn trước khi kê khai.
- Phần đối chiếu chữ ký ở trang xem chỉ cho biết nội dung có khớp chữ ký kèm theo hay không. Nó không kiểm chứng thư do ai cấp, có bị thu hồi hay chưa. Người làm giả vẫn có thể tự tạo chứng thư mang tên người khác.
- Chỉ đọc hóa đơn có thẻ `DLHDon`. Chưa đọc hóa đơn mẫu cũ, PDF hay ảnh.
- Chưa hỗ trợ ZIP có mật khẩu và ZIP64. Tối đa 1 GB dữ liệu mỗi lần.
- Mới kiểm thử bằng dữ liệu giả và 14 file mẫu công khai của hai dự án khác. Chưa thử với hóa đơn thật do các nhà cung cấp phát hành.
- Trang đối chiếu mới thử với sổ giả: 2.000 hóa đơn và 4.835 dòng, gồm một sổ do Microsoft Excel lưu. Chưa thử với sổ xuất từ phần mềm kế toán. Chỉ so VND; kết quả để rà soát, không thay cho đối chiếu của kế toán.
- Cần Chrome hoặc Edge từ bản 103, Firefox từ bản 113, Safari từ bản 16.4 (iPhone, iPad: iOS 16.4). Trình duyệt cũ hơn sẽ thấy thông báo. Đã thử trên Edge, Chrome, Firefox và WebKit trên Windows; chưa thử trên Safari và điện thoại thật.
- Excel chỉ giữ chính xác 15 chữ số; số lớn hơn sẽ có cảnh báo.

## Quyền riêng tư
Hóa đơn được đọc trong trình duyệt. Trang đặt Content-Security-Policy chặn mọi kết nối mạng do mã của trang tạo ra, và có kiểm thử cho việc này.

## Cần Excel đúng mẫu sổ của bạn?
Công cụ này miễn phí và sẽ không giới hạn số hóa đơn. Nếu bạn cần file Excel đúng cột, đúng thứ tự như sổ đang dùng, xem [mẫu trình diễn và cách đặt](MAU-RIENG.md).

## Báo lỗi và góp ý
Mở Issue và mô tả lỗi. **Đừng đính kèm hóa đơn thật**, hãy thay tên, mã số thuế và số tiền trước.

## Phát triển
```text
node build.mjs
PLAYWRIGHT=<thư mục có node_modules/playwright-core> node tests/run.mjs
PLAYWRIGHT=<thư mục có node_modules/playwright-core> node tests/doi-chieu.mjs
PLAYWRIGHT=<thư mục có node_modules/playwright-core> node tests/chu-ky.mjs
PLAYWRIGHT=<thư mục có node_modules/playwright-core> node tests/en.mjs
python tests/check_xlsx.py tests/out/ket-qua.xlsx
```
Bản tiếng Anh trong `docs/en/` sinh từ cùng mã nguồn: `build.mjs` thay chuỗi theo bảng `src/en.mjs` và dừng nếu có chuỗi chưa dịch. Riêng `docs/en/guide.html` viết tay.

Kiểm thử cần Microsoft Edge, `playwright-core` và `openpyxl`. Sản phẩm không dùng thư viện ngoài.

Mã nguồn được viết với sự hỗ trợ của AI.

## Giấy phép
[MIT](LICENSE)
