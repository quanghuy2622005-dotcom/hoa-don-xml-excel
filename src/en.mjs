/* Bảng ngôn ngữ cho bản tiếng Anh. Khóa là đúng chuỗi tiếng Việt trong src/, giá trị là tiếng Anh.
 * build.mjs thay lúc sinh trang, nên bản tiếng Việt không đổi và hai bản dùng chung một lõi.
 *   heads: tiêu đề cột Excel, dạng ['Tên', độ rộng].   words: chuỗi '...' trong mã.
 *   code:  đoạn mã phải thay nguyên khối (trật tự từ, cách ghi ngày và số, tên cột tiếng Anh trong sổ).
 *   html:  chữ trên trang.   keep: chỗ tiếng Việt cố ý giữ vì dùng để đọc sổ tiếng Việt.
 * Thêm hoặc sửa chuỗi trong src/ mà chưa có ở đây, hoặc còn khóa thừa, thì build dừng và báo tên chuỗi. */
const iso = "d.split('-').reverse().join('/')";

export const pages = {
  'index.html': 'index.html', 'xem-hoa-don.html': 'view-invoice.html', 'doi-chieu-so.html': 'reconcile.html', 'huong-dan.html': 'guide.html',
  'doi-chieu-hoa-don-voi-so.html': 'guide.html#reconcile',
};

export const js = {
  'cu.js': { words: {
    'Trình duyệt này quá cũ nên công cụ không chạy được. Hãy cập nhật trình duyệt, hoặc mở trang bằng Chrome hay Edge từ bản 103, Firefox từ bản 113, Safari từ bản 16.4. iPhone và iPad cần iOS 16.4 trở lên, kể cả khi dùng Chrome.':
      'This browser is too old to run the tool. Update it, or open the page in Chrome or Edge 103 or later, Firefox 113 or later, or Safari 16.4 or later. iPhone and iPad need iOS 16.4 or later, even when using Chrome.',
  } },

  'core.js': {
    code: [
      ["v.toLocaleString('vi-VN'", "v.toLocaleString('en-US'"],
      ['formatCode="dd/mm/yyyy"', 'formatCode="yyyy-mm-dd"'],
    ],
    // Kèm tên tiếng Việt để so với phần mềm trong nước. Tên cũng được chọn để trang đối chiếu của cả hai bản nhận ra cột.
    heads: {
      'TT': 'No.', 'Tình trạng': 'Status (Tình trạng)', 'Ngày lập': 'Invoice date (Ngày lập)', 'Mẫu số': 'Form no. (Mẫu số)', 'Ký hiệu': 'Series (Ký hiệu)',
      'Số HĐ': 'Invoice no. (Số HĐ)', 'MST người bán': 'Tax ID of seller (MST người bán)', 'Người bán': 'Seller (Người bán)',
      'MST người mua': 'Tax ID of buyer (MST người mua)', 'Người mua': 'Buyer (Người mua)', 'Tiền chưa thuế': 'Pre-tax amount (Tiền chưa thuế)',
      'Tiền thuế': 'Tax amount (Tiền thuế)', 'Chiết khấu TM': 'Trade discount (Chiết khấu TM)', 'Phí': 'Fees (Phí)', 'Tổng thanh toán': 'Total payable (Tổng thanh toán)',
      'Tiền tệ': 'Currency (Tiền tệ)', 'Tỷ giá': 'Exchange rate (Tỷ giá)', 'Hình thức TT': 'Payment method (Hình thức TT)', 'Mã CQT': 'Tax authority code (Mã CQT)',
      'HĐ liên quan': 'Related invoice (HĐ liên quan)', 'Chi tiết cảnh báo': 'Warning details', 'File gốc': 'Source file', 'Loại quan hệ': 'Relationship',
      'Giảm trừ khác': 'Other deductions (Giảm trừ khác)', 'Phiên bản XML': 'XML version',
      'STT': 'Line no. (STT)', 'Tính chất': 'Line type (Tính chất)', 'Mã hàng': 'Item code (Mã hàng)', 'Tên hàng hóa, dịch vụ': 'Goods or service (Tên hàng hóa, dịch vụ)',
      'ĐVT': 'Unit (ĐVT)', 'Số lượng': 'Quantity (Số lượng)', 'Đơn giá': 'Unit price (Đơn giá)', 'Chiết khấu': 'Discount (Chiết khấu)', 'Thành tiền': 'Amount (Thành tiền)',
      'Thuế suất': 'Tax rate (Thuế suất)', 'Mức': 'Level', 'Nội dung': 'Message', 'Số hóa đơn': 'Number of invoices', 'Số HĐ cần xem': 'Invoices to review',
      'File gốc khi thiếu MST': 'Source file when tax ID is missing',
    },
    words: {
      'Bảng mã không hỗ trợ: ': 'Unsupported text encoding: ',
      'Nội dung không đúng bảng mã ': 'The content does not match its declared encoding ',
      'File có khai báo DOCTYPE, bỏ qua để an toàn': 'The file has a DOCTYPE declaration and was skipped for safety',
      'XML bị lỗi cấu trúc': 'The XML is malformed',
      'Nội dung bị mã hóa, không đọc được': 'The content is encrypted and cannot be read',
      'Hóa đơn điện tử mẫu cũ (trước khi có thẻ DLHDon), công cụ chưa hỗ trợ': 'Older e-invoice format (before the DLHDon tag), not supported yet',
      'Không thấy dữ liệu hóa đơn điện tử (thẻ DLHDon)': 'No e-invoice data found (DLHDon tag)',
      'Có thẻ HDon thiếu dữ liệu hóa đơn (DLHDon)': 'An HDon tag has no invoice data (DLHDon)',
      'Hóa đơn số ': 'Invoice no. ',
      ' thiếu phần nội dung (NDHDon)': ' has no content section (NDHDon)',
      ' không xử lý được: ': ' could not be processed: ',
      'Thay thế': 'Replaces', 'Điều chỉnh': 'Adjusts', 'Thay thế nhiều hóa đơn': 'Replaces several invoices', 'Điều chỉnh nhiều hóa đơn': 'Adjusts several invoices',
      'Chiết khấu thương mại': 'Trade discount',
      'Giảm trừ khác': 'Other deductions', 'Tỷ giá': 'Exchange rate', 'Tiền chưa thuế': 'Pre-tax amount', 'Tiền thuế': 'Tax amount', 'Chiết khấu': 'Discount',
      'Tổng thanh toán': 'Total payable', 'Bảng kê ': 'Statement ', 'Tiền biên lai': 'Receipt amount', 'Tổng gồm biên lai': 'Total including receipts',
      '" (không rõ dấu chấm ngăn nghìn hay thập phân)': '" (unclear whether the dot separates thousands or decimals)',
      'Phí': 'Fee', 'Số lượng': 'Quantity', 'Đơn giá': 'Unit price', 'Chiết khấu dòng': 'Line discount', 'Thành tiền': 'Amount',
      'Tiền theo thuế suất': 'Pre-tax amount by rate', 'Thuế theo thuế suất': 'Tax by rate',
      'Lỗi': 'Error', 'Cần xem': 'Review', 'Lưu ý': 'Note',
      'Thẻ lặp, chỉ lấy giá trị đầu của ': 'Repeated tag, only the first value was used for ',
      'Không đọc được số: ': 'Could not read number: ',
      'Số vượt 15 chữ số, Excel không giữ được chính xác: ': 'Number over 15 digits, Excel cannot keep it exactly: ',
      'ký hiệu': 'series', 'số hóa đơn': 'invoice number', 'ngày lập hợp lệ ("': 'a valid invoice date ("', 'ngày lập': 'invoice date', 'MST người bán': 'seller tax ID',
      'tổng thanh toán': 'total payable', 'loại tiền (không tự coi là VND)': 'currency (VND is not assumed)', 'Thiếu ': 'Missing: ',
      'Hóa đơn điều chỉnh không có phần tiền': 'Adjustment invoice with no amounts',
      'Ngày lập có kèm giờ hoặc múi giờ, đang lấy đúng phần ngày ghi trong file: ': 'The invoice date includes a time or time zone; the date part is used as written in the file: ',
      'Ký hiệu hóa đơn không đúng dạng: ': 'Invoice series has an unexpected format: ',
      'Năm trong ký hiệu ': 'The year in series ', ' khác năm của ngày lập ': ' differs from the year of the invoice date ',
      'Loại tiền "': 'Currency "', '" không phải mã 3 chữ cái, đang tính riêng, không cộng vào VND': '" is not a 3-letter code; it is totalled separately and not added to VND',
      'Hóa đơn ngoại tệ ': 'Foreign-currency invoice in ', ' không ghi tỷ giá': ' has no exchange rate',
      'Hóa đơn nhiều tỷ giá, mỗi dòng một loại tiền. Công cụ chưa hỗ trợ quy đổi nên không đối chiếu các dòng với tổng':
        'Invoice with several exchange rates, one currency per line. Conversion is not supported, so lines are not checked against the total',
      'Hóa đơn tích hợp biên lai thu thuế, phí, lệ phí': 'Invoice combined with a tax or fee receipt', '. Bảng chỉ lấy phần hóa đơn': '. Only the invoice part is in the table',
      ', tổng gồm biên lai ghi trong file là ': '; the total including receipts stated in the file is ',
      'Phiếu xuất kho, không cộng vào tổng tiền': 'Warehouse delivery note, not added to the totals',
      ' dòng có mã tính chất lạ: ': ' line(s) with an unknown line type code: ',
      'người bán': 'the seller', 'người mua': 'the buyer', 'MST ': 'Tax ID of ', ' sai định dạng: ': ' has a wrong format: ', ' sai số kiểm tra: ': ' fails the check digit: ',
      ' dòng hàng thiếu thành tiền nên không cộng đối chiếu được': ' item line(s) have no amount, so the lines could not be checked against the total',
      'Thiếu tổng tiền chưa thuế': 'Missing total pre-tax amount', 'Thiếu tổng tiền thuế': 'Missing total tax amount',
      'Chưa thuế + thuế + phí = ': 'Pre-tax + tax + fees = ', ', khác tổng thanh toán ': ', which differs from the total payable ',
      'Cộng các dòng hàng = ': 'Sum of item lines = ', ', khác tiền chưa thuế ': ', which differs from the pre-tax amount ',
      ' dòng có số lượng × đơn giá khác thành tiền, ví dụ "': ' line(s) where quantity × unit price differs from the amount, e.g. "', ', ghi ': ', but the invoice says ',
      'Cộng tiền hàng theo thuế suất = ': 'Sum of pre-tax amounts by rate = ',
      'Thuế suất ': 'Tax rate ', ': các dòng hàng cộng ': ': item lines add up to ', ', bảng tổng hợp ghi ': ', but the summary says ',
      'Thuế suất ghi mã ': 'Tax rate is given as code ', ', không có con số để tính lại tiền thuế': ', with no percentage to recalculate the tax',
      'Không đọc được thuế suất ': 'Could not read tax rate ', '(trống)': '(empty)',
      'Nhóm ': 'Rate group ', ' thiếu tiền hàng': ' has no pre-tax amount', ' thiếu tiền thuế': ' has no tax amount', ' có tiền thuế ': ' has a tax amount of ',
      'Thuế ': 'Tax at ', ' của ': ' on ', ' phải là ': ' should be ', ', hóa đơn ghi ': ', but the invoice says ',
      'Cộng thuế từng thuế suất = ': 'Sum of tax by rate = ', ', khác tổng thuế ': ', which differs from the total tax ',
      'Ký hiệu loại có mã (C) nhưng không thấy mã của cơ quan thuế': 'The series says the invoice carries a tax authority code (C), but no code was found',
      'Mã của cơ quan thuế không đúng dạng: ': 'Tax authority code has an unexpected format: ',
      'Không thấy chữ ký số của người bán trong file': 'No digital signature of the seller found in the file',
      'Có hóa đơn liên quan': 'Has a related invoice', 'không ghi số': 'number not given',
      'Trùng số': 'Duplicate number', 'Trùng số hóa đơn nhưng khác nội dung với file ': 'Duplicate number, but the content differs from file ',
      'Thay thế nhiều hóa đơn theo bảng kê nhưng file không ghi số các bản gốc. Nếu bản gốc cũng có trong lô thì tổng đang cộng cả chúng':
        'Replaces several invoices listed in a statement, but the file does not give their numbers. If the originals are also in this batch, the total includes them too',
      'Đã bị thay thế bởi hóa đơn ': 'Replaced by invoice ', ' trong cùng lô, tổng đang cộng cả hai': ' in the same batch; the total includes both',
      'Bản gốc ': 'The original ', ' cũng có trong lô, tổng đang cộng cả hai': ' is also in this batch; the total includes both',
      'Chưa rõ': 'Unknown',
      'File trong ZIP quá lớn': 'A file inside the ZIP is too large', 'File ZIP hỏng hoặc tải chưa xong': 'The ZIP file is damaged or incompletely downloaded',
      'Chưa hỗ trợ ZIP64, hãy chia nhỏ file ZIP': 'ZIP64 is not supported; split the ZIP file', 'Mục lục ZIP không khớp hoặc ZIP chia nhiều phần': 'The ZIP directory does not match, or the ZIP is split into parts',
      'Mục lục ZIP bị hỏng': 'The ZIP directory is damaged', 'Mục lục ZIP không khớp với số file': 'The ZIP directory does not match the number of files',
      'File ZIP có mật khẩu': 'The ZIP file is password protected', 'ZIP bị hỏng': 'The ZIP is damaged', 'Kiểu nén ZIP chưa hỗ trợ (': 'Unsupported ZIP compression (',
      'Nội dung trong ZIP bị hỏng (sai CRC)': 'Content inside the ZIP is damaged (CRC mismatch)', 'Vượt 1 GB dữ liệu một lần, hãy chia nhỏ': 'More than 1 GB of data at once; split the batch',
      'ZIP lồng nhau quá sâu': 'ZIP files are nested too deeply', 'Quá nhiều file trong ZIP': 'Too many files in the ZIP', 'ZIP không có file XML nào': 'The ZIP contains no XML files',
      'Tổng lô ': 'The batch total in ', ' vượt 15 chữ số có nghĩa, Excel có thể làm tròn. Hãy chia nhỏ lô.': ' has more than 15 significant digits, so Excel may round it. Split the batch.',
      'Trang "': 'Sheet "', '" vượt giới hạn dòng của Excel, hãy chia nhỏ': '" exceeds the Excel row limit; split the batch',
      'Hàng hóa, dịch vụ': 'Goods or service', 'Khuyến mại': 'Promotion', 'Ghi chú': 'Remark', 'Hàng hóa đặc trưng': 'Special-category goods',
      'Không thấy lỗi': 'No issue found', 'CỘNG MỌI HÓA ĐƠN ĐÃ NHẬP, ': 'TOTAL OF ALL IMPORTED INVOICES, ', 'Thiếu MST': 'No tax ID',
      'Không đọc được': 'Unreadable', 'Đã bỏ bản trùng': 'Duplicate removed',
      'Cùng nội dung nhưng thiếu chữ ký hoặc mã CQT, đã giữ file ': 'Same content but without the signature or tax authority code; kept file ', 'Giống hệt file ': 'Identical to file ',
      'Hóa đơn': 'Invoices', 'Hàng hóa': 'Line items', 'Theo thuế suất': 'By tax rate', 'Cần kiểm tra': 'To review', 'Theo người bán': 'By seller',
    },
  },

  'app.js': {
    code: [
      ["v.toLocaleString('vi-VN'", "v.toLocaleString('en-US'"],
      ["i.date.split('-').reverse().join('/')", 'i.date'],
    ],
    words: {
      'Lỗi': 'Error', 'Cần xem': 'Review', 'Lưu ý': 'Note', 'Mẫu giả - ': 'Sample - ',
      'Đang mở dữ liệu giả…': 'Opening sample data…', 'Đang đọc ': 'Reading ', ' file…': ' file(s)…', 'Có lỗi khi đọc: ': 'Error while reading: ',
      ' Các file bạn thả vào trong lúc đang đọc chưa được xử lý, hãy thả lại.': ' Files dropped while reading were not processed; drop them again.',
      'Tải Excel mẫu giả': 'Download sample Excel', 'Đã đọc xong lô hóa đơn giả.': 'Sample invoices loaded.', 'Đã đọc xong.': 'Done reading.',
      'Không tìm thấy hóa đơn nào trong các file đã chọn.': 'No invoices found in the selected files.',
      'Hóa đơn': 'Invoices', 'Cần kiểm tra': 'To review', 'File không đọc được': 'Unreadable files', 'Bản trùng đã bỏ': 'Duplicates removed',
      'Tiền thuế (VND)': 'Tax amount (VND)', 'Tổng thanh toán (VND)': 'Total payable (VND)',
      'Hai tổng trên cộng mọi hóa đơn VND đã nhập, kể cả bản cần kiểm tra.': 'Both totals add up every VND invoice in the batch, including those marked for review.',
      ' hóa đơn ngoại tệ, chưa rõ loại tiền hoặc phiếu xuất kho không được cộng.': ' invoice(s) in a foreign or unknown currency, or warehouse delivery notes, are not included.',
      'Không đọc được': 'Unreadable', 'HĐ ': 'Invoice ', 'Cần kiểm tra (': 'To review (',
      'Còn ': '', ' mục nữa trong file Excel, trang "Cần kiểm tra".': ' more item(s) in the Excel file, sheet "To review".', 'Chưa rõ': 'Unknown',
      'Đang hiện ': 'Showing the first ', ' hóa đơn đầu. File Excel có đủ ': ' invoices. The Excel file has all ', ' hóa đơn.': ' invoices.',
      'mau-gia-': 'sample-', 'bang-ke-hoa-don-': 'invoice-list-',
      'Đã tạo ': 'Created ', 'Không tạo được file Excel: ': 'Could not create the Excel file: ', 'Không đọc được thư mục: ': 'Could not read the folder: ',
    },
  },

  'xem.js': {
    code: [
      ["Intl.NumberFormat('vi-VN'", "Intl.NumberFormat('en-US'"],
      ["i.date ? i.date.split('-').reverse().join('/') : i.rawDate", 'i.date || i.rawDate'],
      [".slice(0, 10).split('-').reverse().join('/')", '.slice(0, 10)'],
    ],
    words: {
      'Chưa rõ ngày': 'Date unknown', 'Chưa có tên': 'No name given', 'Mã số thuế ': 'Tax ID ', 'Tính chất ': 'Line type ', 'Chiết khấu ': 'Discount ',
      'Nội dung khớp chữ ký': 'Content matches the signature', 'Nội dung KHÔNG khớp chữ ký': 'Content does NOT match the signature', 'Không kiểm được': 'Could not be checked',
      'người bán': 'the seller', 'người mua': 'the buyer', 'mã số thuế ': 'tax ID ', 'không ghi mã số thuế': 'no tax ID stated',
      'Tên trong chứng thư: ': 'Name on the certificate: ', 'không ghi': 'not stated', ', trùng mã số thuế ': ', same tax ID as ',
      ', cùng mã gốc nhưng khác mã chi nhánh với ': ', same base tax ID but a different branch suffix from ', ', KHÁC mã số thuế ': ', DIFFERENT tax ID from ',
      '. Có thể do ủy nhiệm lập hóa đơn, cần hỏi lại.': '. This can happen when invoicing is delegated to another company; ask to confirm.',
      '. Không so được với mã số thuế ': '. Could not be compared with the tax ID of ', ', nên chưa đối chiếu. ': ', so this was not checked. ',
      ' Không rõ thời điểm ký.': ' Signing time unknown.', ' Thời điểm ký ghi trong file: ': ' Signing time stated in the file: ',
      ', nhưng mục này không được chữ ký bảo vệ nên không chắc đúng.': ', but the signature does not protect this field, so it may be wrong.',
      ', trong thời hạn.': ', within the validity period.', ', NGOÀI thời hạn.': ', OUTSIDE the validity period.', 'Thời hạn chứng thư: ': 'Certificate valid from ', ' đến ': ' to ',
      'Công cụ chưa xác nhận được chứng thư này đúng là của cơ quan thuế.': 'The tool cannot confirm that this certificate really belongs to the tax authority.',
      'Đối chiếu chữ ký số (thử nghiệm)': 'Digital signature check (experimental)', 'Người bán': 'Seller',
      'Không thấy chữ ký số của người bán trong file': 'No digital signature of the seller found in the file',
      'File đã thay đổi sau khi ký, hoặc phần mềm xuất file ghi khác bản lúc ký. Kết quả này chưa có nghĩa là người bán làm sai: chỉ đổi khoảng trắng giữa các thẻ cũng gây ra, và phần này chưa được thử với hóa đơn thật. Hãy xin lại file gốc và tra hóa đơn tại hoadondientu.gdt.gov.vn trước khi kết luận.':
        'The file changed after signing, or the exporting software wrote it differently from the signed version. This does not mean the seller did anything wrong: changing the white space between tags is enough to cause it, and this check has not been tested on real invoices. Ask for the original file and look the invoice up at hoadondientu.gdt.gov.vn before drawing a conclusion.',
      ' Mã cơ quan thuế chưa được kiểm.': ' The tax authority code was not checked.', ' Phần biên lai nằm ngoài dữ liệu được ký.': ' The receipt part is outside the signed data.',
      'Chỉ so nội dung file với chữ ký kèm theo, khớp chưa có nghĩa là hóa đơn thật.': 'This only compares the file content with the signature inside it; a match does not prove the invoice is genuine.',
      ' Chưa kiểm chứng thư là thật hay giả, đã bị thu hồi hay chưa, cũng không tra trạng thái hóa đơn trên hệ thống thuế.':
        ' It does not check whether the certificate is genuine or revoked, and does not look up the invoice status with the tax authority.',
      'Đang đối chiếu chữ ký số…': 'Checking the digital signature…', 'Bản xem từ XML': 'Rebuilt from XML', 'Hóa đơn': 'Invoice', 'Số ': 'No. ', '   ·   Ký hiệu ': '   ·   Series ',
      'Người mua': 'Buyer', 'Chưa rõ loại tiền': 'Currency unknown', 'Hàng hóa, dịch vụ · ': 'Goods and services · ', 'STT': 'No.', 'Tên hàng hóa, dịch vụ': 'Goods or service', 'ĐVT': 'Unit',
      'Số lượng': 'Quantity', 'Đơn giá': 'Unit price', 'Thuế suất': 'Tax rate', 'Thành tiền': 'Amount', 'Không có dòng hàng trong dữ liệu XML.': 'The XML has no item lines.',
      'Theo thuế suất · ': 'By tax rate · ', 'Tiền chưa thuế': 'Pre-tax amount', 'Tiền thuế': 'Tax amount', 'Chiết khấu thương mại': 'Trade discount', 'Giảm trừ khác': 'Other deductions',
      'Phí': 'Fees', 'Tổng thanh toán': 'Total payable', 'Tỷ giá ': 'Exchange rate ', 'Thanh toán · ': 'Payment · ', 'Mã cơ quan thuế · ': 'Tax authority code · ', 'Tệp gốc · ': 'Source file · ',
      ' · Trùng với ': ' · Duplicate of ', ', đã giữ một bản.': '; one copy was kept.', 'Bỏ qua ': 'Skipped ', ' tệp phụ hoặc tệp không phải XML, ZIP.': ' helper file(s) or file(s) that are not XML or ZIP.',
      ' mục không đọc được': ' unreadable', ' bản trùng': ' duplicate(s)', ' tệp bỏ qua': ' skipped', 'Lưu ý': 'Note', 'Đã đọc ': 'Read ', ' hóa đơn.': ' invoice(s).',
      ' Có ': ' ', ' hóa đơn cần kiểm tra.': ' to review.', 'Không tìm thấy hóa đơn đọc được. Hãy chọn lại tệp XML hoặc ZIP.': 'No readable invoice found. Choose XML or ZIP files again.',
      ' · KHÔNG khớp chữ ký · ': ' · Signature does NOT match · ', 'Đối chiếu chữ ký số (thử nghiệm): ': 'Digital signature check (experimental): ', ' khớp': ' matched',
      ' có chứng thư ghi mã số thuế khác người bán)': ' with a certificate showing a tax ID different from the seller)', ' KHÔNG khớp · ': ' NOT matched · ',
      ' không kiểm được. Khớp chưa có nghĩa là hóa đơn thật.': ' could not be checked. A match does not prove the invoice is genuine.', 'Đang đọc ': 'Reading ', ' tệp…': ' file(s)…',
      'Cần xem · ': 'Review · ', 'In tất cả (': 'Print all (', 'Không mở được hóa đơn. ': 'Could not open the invoice. ', 'Đang chuẩn bị in ': 'Preparing to print ', ' hóa đơn…': ' invoices…',
      'Không in được cả lô. ': 'Could not print the batch. ',
    },
  },

  'ky.js': { words: {
    'File dùng tiền tố "': 'The file uses the prefix "', '" chưa khai báo': '" without declaring it', 'File dùng xml:base ở thẻ ngoài, công cụ chưa hỗ trợ': 'The file uses xml:base on an outer tag, which is not supported',
    'File có loại nội dung XML công cụ chưa hỗ trợ': 'The file has a kind of XML content that is not supported', 'File có khai báo DOCTYPE': 'The file has a DOCTYPE declaration', 'không ghi': 'not stated',
    'khoảng trắng dàn trang giữa các thẻ': 'the layout white space between tags', 'kiểu xuống dòng': 'the line-break style', 'khai báo ở thẻ ngoài': 'the declarations on outer tags', ' và ': ' and ',
    'Dữ liệu trong thẻ vẫn như lúc ký, chỉ khác ': 'The data inside the tags is the same as when signed; only the following differs: ', '. File có thể đã được phần mềm lưu lại': '. The file may have been re-saved by software',
    'Có nhiều thẻ trùng định danh "': 'Several tags share the identifier "', '" nên không biết chữ ký trỏ tới thẻ nào': '", so it is unclear which one the signature refers to',
    'toàn bộ file': 'the whole file', 'dữ liệu hóa đơn': 'the invoice data', 'mã cơ quan thuế': 'the tax authority code', 'thông tin và thời điểm ký': 'the signing details and time', 'phần ': 'section ',
    'Chữ ký trỏ tới dữ liệu theo cách công cụ chưa hỗ trợ': 'The signature refers to its data in a way that is not supported', 'Không tìm thấy phần được ký "': 'Could not find the signed part "', '" trong file': '" in the file',
    'Thuật toán băm chưa hỗ trợ: ': 'Unsupported hash algorithm: ', 'Mã băm ghi trong chữ ký không đúng định dạng': 'The hash stored in the signature has a wrong format',
    'Phép biến đổi dữ liệu chưa hỗ trợ: ': 'Unsupported data transform: ',
    'Chữ ký bao cả file, mà mã cơ quan thuế, mã QR, chữ ký khác hoặc thẻ bọc ngoài có thể được thêm vào sau, nên không kết luận được':
      'The signature covers the whole file, and the tax authority code, QR code, other signatures or a wrapper tag may have been added later, so no conclusion is possible',
    'Thuật toán chữ ký chưa hỗ trợ: ': 'Unsupported signature algorithm: ', 'Tham số RSA-PSS chưa hỗ trợ': 'Unsupported RSA-PSS parameters', 'Cách chuẩn hóa XML chưa hỗ trợ: ': 'Unsupported XML canonicalization: ',
    'Giá trị chữ ký trong file trống hoặc hỏng': 'The signature value in the file is empty or damaged', 'Chứng thư dùng loại khóa công cụ chưa hỗ trợ': 'The certificate uses a key type that is not supported',
    'Độ dài chữ ký không hợp với khóa trong chứng thư': 'The signature length does not fit the key in the certificate', 'Trình duyệt không nhận khóa trong chứng thư': 'The browser rejected the key in the certificate',
    'Người bán': 'Seller', 'Người mua': 'Buyer', 'Cơ quan thuế': 'Tax authority', 'Đơn vị tổng hợp': 'Data aggregator', 'Chữ ký khác': 'Other signature',
    'Phần chữ ký trong file trống': 'The signature section in the file is empty', 'Chữ ký có cấu trúc lạ': 'The signature has an unusual structure',
    'File không kèm chứng thư số nên không có khóa để kiểm': 'The file includes no certificate, so there is no key to check with',
    'Chứng thư số trong file không đọc được, có thể là file mẫu chưa ký thật': 'The certificate in the file could not be read; it may be a sample that was never really signed',
    'Trình duyệt này không có sẵn bộ kiểm mật mã': 'This browser has no built-in cryptography support', 'Chữ ký không ghi phần dữ liệu được ký': 'The signature does not say which data was signed',
    'Phần không khớp: ': 'Part that does not match: ', 'Riêng dữ liệu hóa đơn vẫn khớp mã băm trong chữ ký': 'The invoice data itself still matches the hash in the signature',
    'Phần chữ ký trong file không khớp với khóa trong chứng thư kèm theo': 'The signature in the file does not match the key in the included certificate',
    'Chữ ký này không phủ phần dữ liệu hóa đơn': 'This signature does not cover the invoice data',
    'Chứng thư kèm theo khác chứng thư ghi trong phần thông tin ký, tên bên dưới có thể không đúng người ký': 'The included certificate differs from the one named in the signing details, so the name shown may not be the real signer',
    'Chữ ký dùng SHA-1, thuật toán cũ và yếu': 'The signature uses SHA-1, an old and weak algorithm', 'Có lỗi khi kiểm chữ ký: ': 'Error while checking the signature: ',
  } },

  'doc-xlsx.js': { words: {
    'Tệp có thể có mật khẩu hoặc dùng định dạng .xls cũ. Mở trong Excel, nhập mật khẩu nếu có, rồi Lưu dưới dạng .xlsx không đặt mật khẩu hoặc CSV UTF-8.':
      'The file may be password protected or in the old .xls format. Open it in Excel, enter the password if there is one, then save it as .xlsx without a password or as CSV UTF-8.',
    'Địa chỉ ô không hợp lệ.': 'Invalid cell address.', 'Địa chỉ ô vượt giới hạn Excel.': 'Cell address is beyond the Excel limits.', 'Ngày Excel không hợp lệ': 'Invalid Excel date',
    'Không có bảng dữ liệu trên trang này.': 'This sheet has no data table.', 'Công thức chưa có giá trị lưu sẵn': 'Formula with no saved value', 'Lỗi Excel ': 'Excel error ',
    'Chỉ mục chuỗi không hợp lệ': 'Invalid string index', 'Kiểu ô chưa hỗ trợ': 'Unsupported cell type', 'Số không hợp lệ': 'Invalid number', 'Số quá dài, hãy lưu dưới dạng chữ': 'Number too long; save it as text',
    'Số dòng Excel bị lặp hoặc sai thứ tự.': 'Excel row numbers are repeated or out of order.', 'Địa chỉ ô không khớp ở dòng ': 'Cell address mismatch in row ', 'Vùng ô gộp không hợp lệ hoặc quá lớn.': 'A merged range is invalid or too large.',
    ' ô công thức. Chỉ dùng kết quả lưu sẵn, hãy tính lại và lưu sổ trước khi so.': ' formula cell(s). Only stored results are used; recalculate and save the ledger before comparing.',
    ' công thức chưa có giá trị lưu sẵn.': ' formula(s) with no saved value.', ' ô lỗi hoặc thiếu kết quả.': ' cell(s) with an error or no result.', 'Sổ có ô gộp. Tiền trong ô gộp chỉ tính một lần.': 'The ledger has merged cells. An amount in a merged cell is counted once.',
    'Tệp Excel có các phần trùng tên.': 'The Excel file has parts with the same name.', 'Sổ thiếu thành phần ': 'The workbook is missing part ', '. Hãy lưu lại dạng .xlsx.': '. Save it again as .xlsx.',
    'Trang tính quá lớn, hơn 100 MB sau khi giải nén. Hãy tách sổ theo tháng hoặc quý.': 'The sheet is too large, over 100 MB when unpacked. Split the ledger by month or quarter.', 'Không đọc thành phần XML có DOCTYPE.': 'XML parts with a DOCTYPE are not read.',
    'Thành phần Excel bị lỗi cấu trúc.': 'A part of the Excel file is malformed.', 'Thiếu đường dẫn trang tính ': 'Missing path for sheet ', 'Không tìm thấy trang tính.': 'No worksheet found.',
    'Không đọc được bảng mã. Hãy lưu CSV dưới dạng UTF-8 hoặc UTF-16.': 'Could not read the text encoding. Save the CSV as UTF-8 or UTF-16.', 'Thiếu dấu đóng ngoặc kép ở bản ghi ': 'Missing closing quote in record ',
    'CSV quá nhiều cột. Kiểm tra dấu phân cách.': 'The CSV has too many columns. Check the delimiter.', 'Sổ vượt 100 MB. Hãy tách trang cần đối chiếu.': 'The ledger is over 100 MB. Split out the sheet you need.', 'Chọn một sổ .xlsx hoặc .csv.': 'Choose one .xlsx or .csv ledger.',
  } },

  'doi-chieu.js': {
    code: [
      ["Intl.NumberFormat('vi-VN'", "Intl.NumberFormat('en-US'"], ["toLocaleString('vi-VN')", "toLocaleString('en-US')"],
      ["const showDate = (d) => " + iso, 'const showDate = (d) => d'],
      // Các chỗ mã nhận dạng chính thông báo của công cụ.
      ['/^(Hóa đơn tích hợp biên lai|Thay thế nhiều hóa đơn theo bảng kê|Hóa đơn nhiều tỷ giá)/', '/^(Invoice combined with a tax|Replaces several invoices listed|Invoice with several exchange rates)/'],
      ['/^(Không đọc được số|Thẻ lặp|Số vượt)/', '/^(Could not read number|Repeated tag|Number over)/'],
      ['/^Bản trùng/', '/^Duplicate of/'], ['/^Dòng tổng/', '/^Total row/'],
      // Trật tự từ.
      ["r.bad.push(names[k].toLowerCase() + ' bị lỗi: ' + c.err)", "r.bad.push(names[k].toLowerCase().replace('tax id', 'tax ID') + ' has an error: ' + c.err)"],
      ["'Chọn cột Số hóa đơn ở bên ' + name + '.'", "'Choose the invoice number column on the ' + name + ' side.'"],
      // Sổ bằng tiếng Anh: đổi tên cột, trạng thái, dòng tổng và ngày có tên tháng về dạng lõi đã hiểu. Sổ tiếng Việt vẫn đọc như cũ.
      ["  const TOTAL = /thanh toan", `  function enHead(s, own) {
    s = s.replace(/ (in )?vnd$/, '');
    const tax = '(vat|tax|gst)';
    const is = (re) => new RegExp(re.replace(/TAX/g, tax)).test(s);
    if (is('^TAX( rate| pct| percent)( |$)') || (is('^TAX$') && /%/.test(own))) return 'thue suat';
    if (is('^(TAX |e )?(invoice|inv) (no|number|num|nbr)( |$)|^(no|number) (of )?(TAX )?invoice$')) return 'so hoa don';
    if (is('^(document|doc|voucher|journal|entry|reference|ref) (no|number)( |$)')) return 'so chung tu';
    if (is('(^| )(tax (id|code|no|number|registration)|vat (id|code|no|number|reg|registration)|tin)( |$)'))
      return 'mst' + (is('(^| )(supplier|vendor|seller)s?( |$)') ? ' nguoi ban' : is('(^| )(customer|buyer|client|purchaser)s?( |$)') ? ' nguoi mua' : '');
    if (is('^(TAX )?(invoice )?(series|symbol)( |$)|^invoice serial( |$)')) return 'ky hieu';
    if (is('^(invoice )?(form|template)( |$)')) return 'mau so';
    if (is('^(TAX )?(invoice|issue|issued|inv) date( |$)|^date (of )?(TAX )?(invoice|issue)$')) return 'ngay hoa don';
    if (is('^((posting|document|doc|accounting|entry|transaction) )?date$')) return 'ngay';
    if (is('^(ccy|curr)$')) return 'tien te';
    if (is('^(invoice )?status( |$)')) return 'trang thai';
    if (is('^(invoice )?type$')) return 'loai hoa don';
    if (is('^(period )?debit( amount)?$')) return 'phat sinh no';
    if (is('^(period )?credit( amount)?$')) return 'phat sinh co';
    if (is('(^| )(excl|excluding|exclusive of|before|without|ex|pre) TAX( |$)|^pretax|^net( (amount|value))?$|^taxable (amount|value)$|^sub ?total$')) return 'chua thue';
    if (is('^(total |input |output )?TAX( (amount|value))?$')) return 'tien thue';
    if (is('^(grand )?total( (amount|payable|invoice|value))?$|^gross( (amount|value))?$|^(total |grand total )?(amount |value )?(incl|including|inclusive of|after|with) TAX$')) return 'tong thanh toan';
    return s;
  }
  function enState(s) {
    if (/(^| )(not|never)( |$)/.test(s)) return s;
    if (/^((invoice|has been|was) )*(cancell?ed|voided|void|deleted)( |$)/.test(s)) return 'da huy';
    if (/^((invoice|has been|was) )*replaced( by( .*)?)?$/.test(s)) return 'bi thay the';
    return /^(warehouse|internal) (delivery|transfer) note/.test(s) ? 'phieu xuat kho' : s;
  }
  const enTotal = (v) => typeof v === 'string' && v.length < 60 && /^(grand |sub ?)?totals?( (amount|payable|vnd))?$|^(grand |sub ?)?total (for |of )?(the )?(day|month|quarter|year|period|q[1-4]|20\\d\\d|jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)( |$)/.test(fold(v));
  const MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function enDate(s) {
    const m = /^(\\d{1,2})[ -]([a-z]{3})[a-z]*\\.?[ ,-]+(\\d{4}|\\d{2})$/i.exec(s) || /^()([a-z]{3})[a-z]*\\.? (\\d{1,2}),? (\\d{4})$/i.exec(s);
    const at = m ? MONTH.indexOf(m[2].toLowerCase()) + 1 : 0;
    return !at ? s : m[1] ? m[1] + '/' + at + '/' + m[3] : m[3] + '/' + at + '/' + m[4];
  }
  const TOTAL = /thanh toan`],
      ['let s = fold(title(cells, above, i)), group', 'let s = enHead(fold(title(cells, above, i)), title(cells, above, i)), group'],
      ['s = fold(text(sub)); }', 's = enHead(fold(text(sub)), text(sub)); }'],
      ['const s = fold(text(c));', 'const s = enHead(fold(text(c)), text(c));'],
      ["''), s = fold(from);", "''), s = enHead(fold(from), from);"],
      ['|mst|ma so thue)$/.test(fold(own))', '|mst|ma so thue|no|number|date|series)$/.test(fold(own))'],
      ['const s = fold(v).replace(/(^| )(khong|chua)', 'const s = enState(fold(v)).replace(/(^| )(khong|chua)'],
      ['const totalLabel = (v) => typeof v', 'const totalLabel = (v) => enTotal(v) || typeof v'],
      ['function parseDate(v, epoch) {\n    let s = clean(v);', 'function parseDate(v, epoch) {\n    let s = enDate(clean(v));'],
      // Sổ giả viết theo kiểu tiếng Anh.
      ["'Số hóa đơn;MST người bán;Ký hiệu;Ngày hóa đơn;Tiền chưa thuế;Tiền thuế;Tổng tiền'", "'Invoice no.;Supplier tax ID;Series;Invoice date;Amount before tax;VAT amount;Total amount'"],
      ["'00000101;0199999991;C26TAA;01/12/2026;600.000;60.000;660.000', '00000101;0199999991;C26TAA;01/12/2026;400.000;40.000;440.000'", "'00000101;0199999991;C26TAA;2026-12-01;600,000;60,000;660,000', '00000101;0199999991;C26TAA;2026-12-01;400,000;40,000;440,000'"],
      ["'102;0199999991;C26TAA;01/12/2026;2.500.000;200.000;2.700.000', '55;;C26TAA;01/12/2026;480.000;38.400;518.400'", "'102;0199999991;C26TAA;2026-12-01;2,500,000;200,000;2,700,000', '55;;C26TAA;2026-12-01;480,000;38,400;518,400'"],
      ["'80;0399999999;C26TAA;01/12/2026;3.000.000;300.000;3.300.000', ';;;Cộng;6.980.000;638.400;7.618.400'", "'80;0399999999;C26TAA;2026-12-01;3,000,000;300,000;3,300,000', ';;;Total;6,980,000;638,400;7,618,400'"],
      ['<Ten>Người bán giả</Ten>', '<Ten>Sample seller</Ten>'],
    ],
    heads: {
      'Nhóm': 'Group', 'Số HĐ': 'Invoice no.', 'Ký hiệu': 'Series', 'Ngày trên HĐ': 'Date on invoice', 'Ngày trong sổ': 'Date in ledger', 'Số bản HĐ': 'Invoice records', 'Số dòng sổ': 'Ledger rows',
      'Dòng trong sổ': 'Rows in ledger', 'Nguồn hóa đơn': 'Invoice source', 'Ghi chú': 'Remarks', 'Dòng': 'Row', 'Ngày': 'Date', 'Số mục': 'Items', 'Ý nghĩa': 'Meaning', 'Mục': 'Item', 'Nội dung': 'Details',
    },
    words: {
      'Số hóa đơn': 'Invoice no.', 'MST đối tác': 'Partner tax ID', 'Ký hiệu': 'Series', 'Ngày lập': 'Invoice date', 'Chưa thuế': 'Pre-tax amount', 'Tiền thuế': 'Tax amount', 'Tổng thanh toán': 'Total payable',
      'Tiền tệ': 'Currency', 'Trạng thái': 'Status', 'Loại hóa đơn': 'Invoice type', 'Mẫu số': 'Form no.',
      'Chọn dữ liệu ở cả hai bên rồi kiểm tra các cột được gợi ý.': 'Choose data on both sides, then check the suggested columns.',
      'Kiểm tra dòng tiêu đề, mã số thuế và cột tiền trước khi đối chiếu.': 'Check the header row, tax ID and amount columns before comparing.',
      'Xem trước dữ liệu': 'Data preview', 'Danh sách trong nhóm đang chọn': 'Items in the selected group', 'Chọn dòng tiêu đề có dữ liệu.': 'Choose a header row that has data.',
      'Hơn 512 cột. Hãy tách vùng cần so sang trang tính riêng.': 'More than 512 columns. Move the range you need to a separate sheet.', 'Không tên': 'Unnamed', 'Không chọn': 'Not selected',
      'MST người mua': 'Buyer tax ID', 'MST người bán': 'Seller tax ID', 'Tiền dạng chữ': 'Amounts stored as text', ' dòng dữ liệu. ': ' data row(s). ', 'chưa có giá trị': 'no saved value', 'Dòng': 'Row',
      'Đang đọc trang tính…': 'Reading the sheet…', 'Trang trống. Hãy chọn trang khác.': 'The sheet is empty. Choose another one.', 'Đang đọc dữ liệu…': 'Reading data…',
      ' hóa đơn': ' invoice(s)', ', gồm ': ', including ', ' bản trùng': ' duplicate(s)', ' mục không đọc được.': ' item(s) could not be read.', ' Bỏ qua ': ' Skipped ', ' tệp không phải hóa đơn.': ' file(s) that are not invoices.',
      'Các mục không đọc được': 'Items that could not be read', 'Số HĐ': 'No.', 'MST bán': 'Seller tax ID', 'MST mua': 'Buyer tax ID', 'Tổng': 'Total',
      'Chọn nhiều XML, ZIP hoặc chỉ một bảng Excel, CSV.': 'Choose several XML or ZIP files, or just one Excel or CSV table.', 'Trang tính': 'Sheet', ' (ẩn)': ' (hidden)', 'Dòng tiêu đề': 'Header row',
      'Dấu phân cách': 'Delimiter', 'Chấm phẩy': 'Semicolon', 'Phẩy': 'Comma', 'Xem trước tối đa 4 dòng. Kéo ngang để xem thêm cột.': 'Preview of up to 4 rows. Scroll sideways to see more columns.',
      'Lệch tiền': 'Amounts differ', 'Chỉ có ở hóa đơn': 'Only in invoices', 'Chỉ có trong sổ': 'Only in ledger', 'Không chắc': 'Uncertain', 'Không có số hóa đơn': 'No invoice number', 'Không đem so': 'Not compared', 'Khớp': 'Matched',
      'Tiền hai bên khác nhau. Lệch bằng tiền trên hóa đơn trừ tiền trong sổ; số dương nghĩa là sổ đang ghi ít hơn.': 'The amounts differ. The difference is the invoice amount minus the ledger amount; a positive number means the ledger shows less.',
      'Không thấy số và MST này trong sổ. Có thể chưa hạch toán, ghi sai số hoặc thuộc kỳ khác.': 'This number and tax ID were not found in the ledger. The invoice may not be booked yet, may be booked under a wrong number, or may belong to another period.',
      'Không thấy số và MST này ở bên hóa đơn. Có thể thiếu file hóa đơn hoặc sổ ghi sai số.': 'This number and tax ID were not found on the invoice side. The invoice file may be missing, or the ledger may have a wrong number.',
      'Thiếu thông tin hoặc có nhiều khả năng ghép. Cần người xem lại.': 'Information is missing or there is more than one possible match. A person needs to check.',
      'Thường là dòng tổng, số dư hoặc bút toán khác. Kiểm tra xem có dòng nào quên ghi số hóa đơn không.': 'Usually totals, balances or other entries. Check whether any row is missing its invoice number.',
      'Bản trùng, bản đã hủy hoặc bị thay thế, phiếu kho và ngoại tệ. Không cộng vào kết quả.': 'Duplicates, cancelled or replaced invoices, delivery notes and foreign currency. Not added to the results.',
      'Số hóa đơn, MST và các cột tiền đã chọn đều khớp.': 'The invoice number, tax ID and selected amount columns all match.',
      'Phiếu xuất kho, không phải hóa đơn bán hàng': 'Warehouse delivery note, not a sales invoice', 'Bản trùng của ': 'Duplicate of ', 'file khác': 'another file', 'Đã bị thay thế': 'Replaced by',
      'Hóa đơn gốc đã bị thay thế': 'Original invoice that has been replaced', 'Ngoại tệ ': 'Foreign currency ', 'thiếu loại tiền': 'currency is missing', 'file XML có số không đọc được': 'the XML file has a number that could not be read',
      ' không đọc được: ': ' could not be read: ', 'Dòng tổng': 'Total row', 'Dòng tổng, tiền là công thức cộng các dòng khác': 'Total row, the amount is a formula adding other rows', 'Dòng đánh số cột': 'Column-numbering row',
      'số hóa đơn': 'invoice no.', 'Ô số hóa đơn không có chữ số: ': 'The invoice number cell has no digits: ', 'Ô số hóa đơn trống': 'The invoice number cell is empty', 'ô tiền tệ trống': 'the currency cell is empty',
      'ô ': 'the ', ' gộp chung các dòng ': ' cell is merged across rows ', ' đến ': ' to ', ' của nhiều hóa đơn, không biết mỗi hóa đơn bao nhiêu': ' of several invoices, so the amount per invoice is unknown',
      'ký hiệu ghi mẫu số ': 'the series gives form no. ', ' nhưng cột mẫu số ghi ': ' but the form column says ', 'File XML không ghi số hóa đơn': 'The XML file has no invoice number',
      'Số hóa đơn có ký tự khác chữ số nên không ghép được': 'The invoice number has characters other than digits, so it could not be matched', 'Sổ gộp ': 'Ledger rows added together: ', ' dòng': '',
      'MST thiếu số 0 đầu, đã tự thêm khi so': 'The tax ID had lost its leading 0; it was restored for the comparison', ' dòng sổ đều ghi ': ' ledger rows all show a ', ' bằng đúng hóa đơn, có thể ghi lặp': ' equal to the invoice; it may be booked twice',
      'Hóa đơn bán hàng không tách tiền chưa thuế': 'Sales invoices do not state a separate pre-tax amount', 'Hóa đơn': 'Invoice', 'Sổ': 'Ledger', ' không có ': ' has no ',
      'Sổ để trống ': 'The ledger leaves this empty: ', ', hóa đơn ghi 0': '; the invoice says 0', 'Hóa đơn để trống ': 'The invoice leaves this empty: ', ', sổ ghi 0': '; the ledger says 0',
      'Mẫu số hóa đơn không giống nhau: ': 'Invoice form numbers differ: ', 'Ngày trong sổ khác ngày lập: ': 'The ledger date differs from the invoice date: ',
      'Khác năm và không có ký hiệu để chắc là cùng một hóa đơn': 'Different years, and no series to be sure it is the same invoice', 'Sổ có cùng số và MST ở các năm ': 'The ledger has the same number and tax ID in years ',
      ', không có ký hiệu để chắc là cùng một hóa đơn': ', and no series to be sure it is the same invoice', 'Không đọc được ngày: ': 'Could not read the date: ', 'Không có ký hiệu để chắc là cùng một hóa đơn': 'No series to be sure it is the same invoice',
      'Không có cột tiền nào để so ở cả hai bên': 'No amount is available on both sides to compare', 'Bên hóa đơn có ': 'On the invoice side: ',
      ' bản ghi cùng số, MST và ký hiệu; không thấy trong sổ': ' records with the same number, tax ID and series; not found in the ledger', ' bản ghi cùng số, MST và ký hiệu': ' records with the same number, tax ID and series',
      'Cùng số và MST nhưng khác ký hiệu': 'Same number and tax ID but a different series', 'Có ': '', ' hóa đơn cùng số và MST, thiếu ký hiệu để phân biệt': ' invoices share the same number and tax ID, with no series to tell them apart',
      'Cùng số và MST nhưng ký hiệu không thống nhất': 'Same number and tax ID but the series is inconsistent', 'Thiếu MST, ghép theo số và ký hiệu': 'No tax ID; matched by number and series',
      'Cùng số hóa đơn nhưng thiếu MST để ghép chắc': 'Same invoice number, but no tax ID to be sure of the match', ', có ': ', ', ' hóa đơn cùng số': ' invoices with this number', ', tiền bằng nhau': ', amounts equal', ', tiền khác nhau': ', amounts differ',
      'Thiếu MST; số này trùng với bản ghi khác đã ghép ở bên kia': 'No tax ID; this number also belongs to another record already matched on the other side', 'Thiếu MST; bên kia không có số này': 'No tax ID; the other side does not have this number',
      'dòng sổ ': 'ledger row ', 'hóa đơn ': 'invoice ', 'Sổ có dòng ': 'In the ledger: row ', ' cùng số và MST nhưng không đem so: ': ' with the same number and tax ID, which was not compared: ', 'Gần giống ': 'Similar to ', ' (số ': ' (no. ',
      ': cùng MST, cùng tiền, khác số hóa đơn': ': same tax ID, same amount, different invoice number', ': cùng số, cùng tiền, khác MST': ': same number, same amount, different tax ID',
      'Dòng sổ ': 'Ledger row ', ' ngay bên dưới để trống số hóa đơn; cộng vào thì khớp. Nên điền số hóa đơn cho các dòng này rồi so lại': ' directly below has no invoice number, and adding it makes the amounts match. Fill in the invoice number there and compare again',
      'Kiểm tra số dòng không đạt (': 'Row count check failed (', ' và ': ' and ', '). Kết quả không dùng được, hãy báo lỗi cho tác giả.': '). The result cannot be used; please report this bug.', 'tiền bằng nhau': 'amounts equal',
      ', dòng ': ', row ', 'HĐ ': 'Invoice ', '\nSổ ': '\nLedger ', '\nLệch ': '\nDifference ', '\n… và ': '\n… and ', ' mục khác': ' more',
      'Số HĐ, ký hiệu': 'Invoice no., series', 'Ngày': 'Date', 'Dòng sổ': 'Ledger rows', 'Ghi chú': 'Remarks', 'Trang ': 'Page ', ' mục': ' item(s)',
      'Hóa đơn: ': 'Invoices: ', ' bản = ': ' record(s) = ', '.\nSổ: ': '.\nLedger: ', ' dòng = ': ' row(s) = ', '.\nĐã kiểm tra, mỗi dòng nằm đúng một nhóm.': '.\nChecked: every row is in exactly one group.',
      '\nCòn ': '\n', ' mục XML không đọc được, chưa nằm trong kết quả.': ' XML item(s) could not be read and are not in the results.', 'tiền chưa thuế': 'pre-tax amount',
      'Mới so ': 'Only compared: ', '. Còn ': '. Not compared: ', ' chưa được so': '', ' vì có bên không có hoặc chưa chọn cột. Hóa đơn nằm trong nhóm Khớp vẫn có thể lệch ở phần chưa so.':
        ', because one side does not have it or no column was chosen. Invoices in the Matched group may still differ in the part that was not compared.',
      'Tổng thanh toán chưa được so. Có ': 'The total payable was not compared. ', ' hóa đơn mà tổng khác chưa thuế cộng thuế, ví dụ số ': ' invoice(s) have a total that differs from pre-tax plus tax, e.g. no. ',
      ', nên nằm trong nhóm Khớp vẫn có thể lệch tổng.': ', so invoices in the Matched group may still have a different total.',
      'Một bên không có cột MST nên các dòng cùng số hóa đơn được xếp vào Không chắc, không báo Khớp.': 'One side has no tax ID column, so rows with the same invoice number are listed as Uncertain, not as Matched.',
      'Cột số hóa đơn bên sổ có vẻ là số chứng từ nội bộ (ví dụ ': 'The invoice number column in the ledger looks like internal voucher numbers (e.g. ',
      '), nên không ghép được. Hãy chọn cột ghi số hóa đơn, hoặc xuất lại sổ có cột này. Đừng coi các mục Chỉ có ở hóa đơn là chưa vào sổ.':
        '), so nothing could be matched. Choose the column with the invoice number, or export the ledger again with that column. Do not treat items under Only in invoices as not booked.',
      'Số hóa đơn bên sổ đang lấy từ cột “': 'The ledger invoice number is taken from column “',
      '”. Nếu cột này là số phiếu nội bộ thì mọi kết quả, kể cả Khớp, đều không dùng được. Hãy mở vài dòng xem có đúng số trên hóa đơn không, hoặc xuất lại sổ có cột số hóa đơn.':
        '”. If that column holds internal voucher numbers, none of the results can be used, not even Matched. Check a few rows against the invoices, or export the ledger again with an invoice number column.',
      'Cả ': 'All ', ' hóa đơn có vẻ là ': ' invoice(s) look like ', 'mua vào': 'purchases', 'bán ra': 'sales', ' của MST ': ' of tax ID ', ', trong khi bạn đang chọn ': ', but you selected ', 'Bán ra': 'Sales', 'Mua vào': 'Purchases',
      '. Các hóa đơn này sẽ hiện như chưa có trong sổ. Hãy bỏ chúng ra rồi đối chiếu lại.': '. They will appear as missing from the ledger. Take them out and compare again.', '. Hãy đổi mục Loại hóa đơn rồi đối chiếu lại.': '. Change Invoice type and compare again.',
      'hóa đơn': 'invoice', 'sổ': 'ledger', 'Bên ': 'On the ', ' có một cột đang được chọn cho hai mục.': ' side, one column is selected for two fields.', 'Hai bên đang là cùng một trang tính (': 'Both sides are the same sheet (', ', trang ': ', sheet ',
      ') nên lúc nào cũng khớp. Hãy chọn trang khác hoặc tệp khác ở một bên.': '), so they would always match. Choose another sheet or file on one side.', ' chưa chọn cột tiền nào. ': ' side, no amount column is selected. ',
      'Hai bên chưa chọn chung cột tiền nào. ': 'The two sides have no amount column in common. ',
      'Chọn ít nhất một trong ba mục Chưa thuế, Tiền thuế, Tổng thanh toán. Với sổ chi tiết 1331, chọn cột phát sinh Nợ ở mục Tiền thuế.':
        'Choose at least one of Pre-tax amount, Tax amount or Total payable. For an account 1331 (input VAT) ledger, choose the debit column as Tax amount.',
      'Đã đối chiếu xong theo ': 'Compared by ', ' bản XML': ' XML record(s)', ', tiêu đề ở dòng ': ', header in row ', 'Cách ghép': 'Matching', 'Số hóa đơn + ': 'Invoice no. + ', ', thêm ký hiệu khi cả hai bên có': ', plus series when both sides have it',
      'Các cột tiền đã so': 'Amounts compared', 'Số bản hóa đơn': 'Invoice records', 'Số dòng sổ': 'Ledger rows', 'Cộng tiền': 'Totals',
      'Xem trang Tổng hợp. Trang Dòng sổ giữ cả các dòng cộng của tệp gốc, nên cộng cả cột sẽ bị tính hai lần.': 'See the Summary sheet. The Ledger rows sheet keeps the total rows of your original file, so adding up a whole column would count amounts twice.',
      'Giới hạn': 'Limits', 'Chỉ hỗ trợ rà soát, không thay cho đối chiếu của kế toán. Không xác thực chữ ký số hoặc trạng thái hóa đơn.': 'For review only; it does not replace reconciliation by an accountant. It does not verify digital signatures or invoice status.',
      'Lưu ý': 'Note', 'Không đọc được': 'Unreadable', ' (HĐ)': ' (invoice)', ' (sổ)': ' (ledger)', 'Lệch ': 'Difference in ', 'Kết quả': 'Results', 'Tổng hợp': 'Summary', 'Thông tin': 'Information',
      'giả-': 'sample-', 'sổ giả.csv': 'sample ledger.csv', 'doi-chieu-': 'reconciliation-', 'Đã tạo ': 'Created ', 'Không tạo được file Excel: ': 'Could not create the Excel file: ',
    },
    keep: ['replace(/đ/g', '(vnđ|vnd|đồng|đ|₫)', '(t[oổ]ng|c[oộ]ng)'],
  },
};

export const html = {
  'index.html': [
    ['<title>Gộp hóa đơn điện tử XML thành Excel, chạy ngay trên máy</title>', '<title>Vietnam e-invoice XML to Excel, in your browser</title>'],
    ['Gộp nhiều hóa đơn điện tử XML hoặc ZIP thành một file Excel, tự dò sai mã số thuế, cộng sai tiền và hóa đơn trùng. Hóa đơn không rời khỏi máy của bạn.', 'Merge Vietnamese e-invoice (hóa đơn điện tử) XML or ZIP files into one Excel file with English headings. Flags wrong tax IDs, totals that do not add up and duplicates. Files stay on your computer.'],
    ['aria-label="Công cụ liên quan"', 'aria-label="Related tools"'], ['>Xem và in hóa đơn</a>\n', '>View and print</a>\n'], ['>Đối chiếu với sổ kế toán</a>\n', '>Reconcile with ledger</a>\n'], ['>Hướng dẫn</a>', '>Guide</a>'],
    ['<h1>Gộp hóa đơn điện tử XML thành Excel</h1>', '<h1>Vietnam e-invoice XML to Excel</h1>'],
    ['Chọn file XML hoặc ZIP. Công cụ gộp thành một bảng kê .xlsx và chỉ ra hóa đơn cần xem lại.', 'Choose XML or ZIP files. The tool merges them into one .xlsx list with English headings and points out invoices that need a second look.'],
    ['aria-label="Chọn hóa đơn"', 'aria-label="Choose invoices"'], ['Kéo file hoặc thư mục vào đây', 'Drop files or a folder here'], ['>Chọn file XML, ZIP<', '>Choose XML or ZIP files<'], ['>Chọn cả thư mục<', '>Choose a folder<'], ['>Thử với hóa đơn mẫu<', '>Try sample invoices<'],
    ['Hóa đơn được đọc ngay trên máy bạn. Trang này tự chặn mọi kết nối gửi dữ liệu ra ngoài và dùng được khi ngắt mạng.', 'Invoices are read on your own computer. This page blocks its own code from sending data out, and works offline.'],
    ['<strong>Dữ liệu giả.</strong> Trong 12 file có hai bản giống nhau của hóa đơn 322 nên còn 11 hóa đơn, trong đó số 55 và 61 là cặp gốc và thay thế, còn số 118 lệch tổng thanh toán. Chọn file của bạn để thay toàn bộ lô thử.', '<strong>Made-up data.</strong> The 12 files contain invoice 322 twice, so 11 invoices remain. Numbers 55 and 61 are an original and its replacement, and the total of number 118 does not add up. Choose your own files to replace the sample batch.'],
    ['<h2>Kết quả</h2>', '<h2>Results</h2>'], ['>Tải file Excel<', '>Download Excel file<'],
    ['Việc tiếp theo: <a', 'Next: <a'], ['>đối chiếu với sổ kế toán</a> để tìm hóa đơn chưa vào sổ, hoặc <a', '>reconcile with your ledger</a> to find invoices that are not booked, or <a'], ['>xem và in từng hóa đơn</a>. Ở trang đó bạn chọn lại các file XML này.', '>view and print each invoice</a>. You choose the same XML files again there.'],
    ['aria-label="Danh sách hóa đơn"', 'aria-label="Invoice list"'],
    ['<th>Ngày</th><th>Ký hiệu</th><th>Số</th><th>MST bán</th><th>Người bán</th><th class="n">Chưa thuế</th><th class="n">Thuế</th><th class="n">Tổng</th><th>Tiền tệ</th><th>Tình trạng</th>', '<th>Date</th><th>Series</th><th>No.</th><th>Seller tax ID</th><th>Seller</th><th class="n">Pre-tax</th><th class="n">Tax</th><th class="n">Total</th><th>Currency</th><th>Status</th>'],
    ['Công cụ kiểm tra những gì', 'What the tool checks'], ['Tiền từng dòng, tiền thuế và tổng thanh toán có cộng khớp không.', 'Whether line amounts, tax and the total payable add up.'],
    ['Mã số thuế người bán, người mua có đúng định dạng và số kiểm tra không.', 'Whether the seller and buyer tax IDs (MST) have a valid format and check digit.'], ['Hóa đơn trùng, hóa đơn cùng số nhưng khác nội dung.', 'Duplicate invoices, and invoices with the same number but different content.'],
    ['Hóa đơn điều chỉnh, thay thế, thiếu mã cơ quan thuế hoặc thiếu chữ ký số.', 'Adjustment and replacement invoices, a missing tax authority code or a missing digital signature.'],
    ['<strong>Công cụ không xác thực chữ ký số và không tra trạng thái hóa đơn trên hệ thống của cơ quan thuế.</strong> Hãy tra cứu tại hoadondientu.gdt.gov.vn trước khi kê khai. Hóa đơn không bị cảnh báo vẫn có thể không hợp lệ.', '<strong>The tool does not verify digital signatures and does not look up invoice status with the tax authority.</strong> Check invoices at hoadondientu.gdt.gov.vn before filing. An invoice with no warning can still be invalid.</p>\n    <p><strong>Not tested on real invoices yet.</strong> So far it has only been tested on made-up invoices and public sample files. Names, item descriptions and other invoice data stay in Vietnamese; only headings and messages are in English.'],
    ['>Xem và in hóa đơn XML</a>', '>View and print XML invoices</a>'], ['>Hướng dẫn và ý nghĩa từng cảnh báo</a>', '>Guide and glossary</a>'], ['>Mã nguồn, báo lỗi</a>', '>Source code and bug reports</a>'],
  ],
  'xem.html': [
    ['<title>Xem và in hóa đơn XML, lưu PDF ngay trên máy</title>', '<title>Vietnam e-invoice XML viewer: read, print, save as PDF</title>'],
    ['Mở một hoặc nhiều hóa đơn điện tử XML, ZIP miễn phí. Xem hàng hóa, tiền thuế và cảnh báo, in từng hóa đơn hoặc lưu cả lô thành PDF ngay trên máy.', 'Open Vietnamese e-invoice (hóa đơn điện tử) XML or ZIP files with English labels. See items, tax and warnings, print one invoice or save the whole batch as PDF. Files stay on your computer.'],
    ['aria-label="Liên kết"', 'aria-label="Links"'], ['← Gộp XML thành Excel', '← XML to Excel'], ['Hướng dẫn và cảnh báo', 'Guide'], ['>Đối chiếu với sổ kế toán</a>', '>Reconcile with ledger</a>'],
    ['<h1>Xem và in hóa đơn XML</h1>', '<h1>View and print Vietnam e-invoices</h1>'], ['Mở một hoặc nhiều hóa đơn để kiểm tra, in trên giấy A4 hoặc lưu thành PDF.', 'Open one or more XML invoices to check them, print on A4 or save as PDF. Labels are in English; invoice data stays in Vietnamese.'],
    ['aria-label="Mở hóa đơn"', 'aria-label="Open invoices"'], ['>Chọn tệp XML, ZIP<', '>Choose XML or ZIP files<'], ['hoặc kéo thả tệp vào đây', 'or drop files here'],
    ['<strong>Đọc ngay trên máy</strong> Tệp của bạn không được gửi lên mạng.', '<strong>Read on your computer</strong> Your files are not sent anywhere.'], ['<strong>Lưu thành PDF</strong> Bấm nút in rồi chọn “Lưu dưới dạng PDF” trong hộp thoại in.', '<strong>Save as PDF</strong> Press print, then choose “Save as PDF” in the print dialog.'],
    ['aria-label="Hóa đơn trước"', 'aria-label="Previous invoice"'], ['aria-label="Chọn hóa đơn để xem"', 'aria-label="Choose an invoice to view"'], ['aria-label="Hóa đơn tiếp theo"', 'aria-label="Next invoice"'], ['>In hóa đơn này<', '>Print this invoice<'], ['>In tất cả<', '>Print all<'],
    ['Đây là bản xem lại từ dữ liệu XML, không phải bản thể hiện chính thức của bên phát hành. Công cụ chỉ đối chiếu nội dung với chữ ký số có trong file, không xác nhận hóa đơn hợp lệ hay trạng thái trên hệ thống thuế.', 'This view is rebuilt from the XML data. It is not the issuer\'s official rendering or a certified translation. The tool only compares the content with the digital signature in the file (experimental, not tested on real invoices); it does not confirm that the invoice is valid or its status with the tax authority.'],
  ],
  'doi-chieu.html': [
    ['<title>Đối chiếu hóa đơn XML, Excel với sổ kế toán ngay trên máy</title>', '<title>Reconcile Vietnam e-invoices with your ledger, in your browser</title>'],
    ['Đối chiếu hóa đơn XML, ZIP hoặc bảng Excel, CSV với sổ kế toán. Tìm dòng lệch tiền, thiếu một bên và trùng khóa. Tải kết quả Excel miễn phí, không gửi dữ liệu lên mạng.', 'Compare Vietnamese e-invoice XML, ZIP, Excel or CSV files with an accounting ledger in English or Vietnamese. Find amounts that differ and invoices missing on one side. Free Excel results; files stay on your computer.'],
    ['aria-label="Công cụ liên quan"', 'aria-label="Related tools"'], ['← Gộp XML thành Excel', '← XML to Excel'], ['>Xem và in hóa đơn</a>', '>View and print</a>'], ['Hướng dẫn, công thức Excel', 'Guide'],
    ['<h1>Đối chiếu hóa đơn với sổ kế toán</h1>', '<h1>Reconcile Vietnam e-invoices with your ledger</h1>'], ['Tìm hóa đơn lệch tiền hoặc thiếu ở một bên. Tệp được đọc ngay trên máy bạn.', 'Find invoices whose amounts differ or that are missing on one side. Files are read on your own computer.'],
    ['>Thử với dữ liệu mẫu<', '>Try sample data<'], ['>Loại hóa đơn<', '>Invoice type<'], ['Mua vào (so MST người bán)', 'Purchases (match seller tax ID)'], ['Bán ra (so MST người mua)', 'Sales (match buyer tax ID)'],
    ['<strong>Đang dùng dữ liệu giả.</strong> 5 hóa đơn và 6 dòng sổ, có một hóa đơn lệch thuế, một dòng thiếu MST, một số hóa đơn ghi sai và một dòng cộng. Khi bạn chọn tệp của mình, dữ liệu giả ở cả hai bên sẽ bị xóa.', '<strong>Using made-up data.</strong> 5 invoices and 6 ledger rows: one invoice with a tax difference, one row without a tax ID, one wrong invoice number and one total row. When you choose your own file, the sample data on both sides is cleared.'],
    ['</span> Hóa đơn</h2>', '</span> Invoices</h2>'], ['Nhiều tệp XML, ZIP hoặc một bảng Excel, CSV.', 'Several XML or ZIP files, or one Excel or CSV table.'], ['aria-label="Chọn hóa đơn"', 'aria-label="Choose invoices"'],
    ['</span> Sổ kế toán</h2>', '</span> Ledger</h2>'], ['Một tệp Excel (.xlsx) hoặc CSV (.csv).', 'One Excel (.xlsx) or CSV (.csv) file, in English or Vietnamese.'], ['aria-label="Chọn sổ kế toán"', 'aria-label="Choose the ledger"'],
    ['disabled>Đối chiếu<', 'disabled>Compare<'], ['>Tải kết quả Excel<', '>Download results in Excel<'], ['Chọn dữ liệu ở cả hai bên rồi kiểm tra các cột được gợi ý.', 'Choose data on both sides, then check the suggested columns.'],
    ['>Kết quả đối chiếu<', '>Results<'], ['aria-label="Lọc kết quả"', 'aria-label="Filter results"'], ['>Trang trước<', '>Previous page<'], ['>Trang sau<', '>Next page<'], ['<h2>Cách so sánh</h2>', '<h2>How the comparison works</h2>'],
    ['Chọn một dòng tiêu đề cho mỗi bảng. Chỉ so các dòng có dữ liệu bên dưới, gồm cả dòng ẩn. Chọn cùng loại tiền cần so ở hai bên.', 'Choose one header row for each table. All rows with data below it are compared, including hidden rows. Choose the same kind of amount on both sides.'],
    ['Ghép theo số hóa đơn và mã số thuế (MST). Bỏ số 0 đầu số hóa đơn, khoảng trắng và gạch trong MST. Có thể thêm ký hiệu và kiểm tra ngày lập.', 'Records are matched by invoice number and tax ID (MST). Leading zeros in the invoice number, and spaces and dashes in the tax ID, are ignored. You can add the series and check the invoice date. Dates typed as text, such as 03/12/2026, are read as day/month/year.'],
    ['Mỗi hóa đơn bên trái cần một bản ghi. Bên sổ, các dòng cùng khóa được cộng trước khi so. Hãy kiểm tra các nhóm nhiều dòng để tránh cộng trùng.', 'Each invoice on the left needs one record. Ledger rows with the same key are added together before comparing. Check groups with several rows to avoid double counting.'],
    ['Chỉ so VND. Với bảng không có cột tiền tệ, hãy dùng bảng chỉ có VND. Không cộng ngoại tệ, phiếu kho hay bản gốc đã nhận diện là bị thay thế.', 'Only VND is compared. If a table has no currency column, make sure it only contains VND. Foreign currency, delivery notes and originals known to be replaced are left out.'],
    ['<strong>Kết quả chỉ hỗ trợ rà soát, không thay cho đối chiếu của kế toán.</strong> Không xác thực chữ ký số hoặc tra cứu trạng thái hóa đơn.', '<strong>The results are for review only and do not replace reconciliation by an accountant.</strong> Digital signatures are not verified and invoice status is not looked up. Only tested on made-up invoices and ledgers so far, not on real ones.'],
  ],
};
