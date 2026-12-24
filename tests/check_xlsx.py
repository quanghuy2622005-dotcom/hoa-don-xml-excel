"""Đọc lại file Excel do tests/run.mjs tải về bằng openpyxl (bộ đọc độc lập)."""
import datetime
import sys
from pathlib import Path

import openpyxl

wb = openpyxl.load_workbook(sys.argv[1])
assert wb.sheetnames == ["Hóa đơn", "Hàng hóa", "Theo thuế suất", "Cần kiểm tra", "Theo người bán"], wb.sheetnames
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
assert ws.auto_filter.ref == "A1:Y4" and not any(v is not None for v in rows[3].values())
totals = {r["Tiền tệ"]: r["Tổng thanh toán"] for r in rows[4:]}
assert totals == {"VND": 1370000 + 999, "USD": 15.75}, totals
assert wb["Hàng hóa"].max_row == 1 + 5
assert [r[0].value for r in wb["Cần kiểm tra"].iter_rows(min_row=2)] == ["Cần xem", "Không đọc được", "Đã bỏ bản trùng"]
sellers = wb["Theo người bán"]
assert sellers.auto_filter.ref == "A1:I3"
assert sellers["B2"].value == a["Người bán"] and sellers["B2"].data_type == "s"
assert [row[2:8] for row in sellers.iter_rows(min_row=2, values_only=True)] == [
    ("VND", 2, 2500000, 240000, 1370999, 1), ("USD", 1, 15.75, 0, 15.75, 0)
]

demo = openpyxl.load_workbook(Path(sys.argv[1]).with_name("mau-gia.xlsx"))
ws = demo["Hóa đơn"]
assert ws.auto_filter.ref == "A1:Y12" and all(c.value is None for c in ws[13])
assert ws["O14"].value == 36024270
assert all(ws[f"V{n}"].value.startswith("Mẫu giả - ") for n in range(2, 13))
summary = list(demo["Theo người bán"].iter_rows(min_row=2, values_only=True))
assert len(summary) == 6
assert [sum(r[k] for r in summary) for k in range(3, 8)] == [11, 33597000, 2517270, 36024270, 3]
for seller in summary:
    group = [r for r in ws.iter_rows(min_row=2, max_row=12, values_only=True)
             if (r[6], r[15]) == (seller[0], seller[2])]
    assert len(group) == seller[3]
    assert tuple(sum(r[k] for r in group) for k in (10, 11, 14)) == seller[4:7]
    assert sum(r[1] in ("Lỗi", "Cần xem") for r in group) == seller[7]
print("File Excel và lô hóa đơn giả đúng")
