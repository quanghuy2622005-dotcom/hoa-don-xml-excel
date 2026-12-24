"""Đọc lại file Excel do tests/run.mjs tải về bằng openpyxl (bộ đọc độc lập)."""
import datetime
import sys

import openpyxl

wb = openpyxl.load_workbook(sys.argv[1])
assert wb.sheetnames == ["Hóa đơn", "Hàng hóa", "Theo thuế suất", "Cần kiểm tra"], wb.sheetnames
ws = wb["Hóa đơn"]
head = [c.value for c in ws[1]]
rows = [dict(zip(head, [c.value for c in r])) for r in ws.iter_rows(min_row=2)]
a, b, usd = rows[:3]
assert a["Số HĐ"] == "00000012", a["Số HĐ"]            # giữ số 0 ở đầu
assert a["MST người bán"] == "0100109106"
assert a["Ngày lập"] == datetime.datetime(2026, 12, 1)
assert (a["Tiền chưa thuế"], a["Tiền thuế"], a["Tổng thanh toán"]) == (1250000, 120000, 1370000)
assert a["Người bán"] == '=HYPERLINK("http://x","bấm") & <b>'
cell = ws.cell(2, head.index("Người bán") + 1)
assert cell.data_type in ("s", "inlineStr"), cell.data_type  # là chữ, không phải công thức
assert b["Tình trạng"] == "Cần xem" and "khác tổng thanh toán" in b["Chi tiết cảnh báo"]
assert usd["Tiền tệ"] == "USD" and usd["Tổng thanh toán"] == 15.75 and usd["Tỷ giá"] == 25810
totals = {r["Tiền tệ"]: r["Tổng thanh toán"] for r in rows[3:]}
assert totals == {"VND": 1370000 + 999, "USD": 15.75}, totals
assert wb["Hàng hóa"].max_row == 1 + 5
assert [r[0].value for r in wb["Cần kiểm tra"].iter_rows(min_row=2)] == ["Cần xem", "Không đọc được", "Đã bỏ bản trùng"]
print("File Excel đúng")
