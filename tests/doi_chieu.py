"""Bộ lớn cho trang đối chiếu: 2.000 hóa đơn giả, khoảng 5.000 dòng sổ, đáp án biết trước.
python tests/doi_chieu.py tao <thư mục>    tạo hoa-don.zip, so.xlsx, so.csv, mong-doi.json
python tests/doi_chieu.py kiem <thư mục>   đọc các file ket-qua-*.xlsx bằng openpyxl và đối chiếu đáp án
"""
import csv
import datetime as dt
import json
import random
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl
from openpyxl.styles import Font

cmd, out = sys.argv[1], Path(sys.argv[2])
NAMES = {"ok": "Khớp", "diff": "Lệch tiền", "left": "Chỉ có ở hóa đơn", "right": "Chỉ có trong sổ",
         "unsure": "Không chắc", "none": "Không có số hóa đơn", "skip": "Không đem so"}


def xml(i):
    return (f'<?xml version="1.0" encoding="UTF-8"?><HDon><DLHDon><TTChung><KHMSHDon>{i["form"]}</KHMSHDon><KHHDon>{i["serial"]}</KHHDon>'
            f'<SHDon>{i["no"]}</SHDon><NLap>{i["date"]}</NLap><DVTTe>{i["cur"]}</DVTTe></TTChung><NDHDon><NBan><Ten>Người bán giả</Ten>'
            f'<MST>{i["mst"]}</MST></NBan><NMua><Ten>Bên mua giả</Ten><MST>0399999999</MST></NMua><DSHHDVu><HHDVu><TChat>1</TChat>'
            f'<THHDVu>Hàng</THHDVu><ThTien>{i["net"]}</ThTien></HHDVu></DSHHDVu><TToan><TgTCThue>{i["net"]}</TgTCThue><TgTThue>{i["tax"]}</TgTThue>'
            f'<TgTTTBSo>{i["total"]}</TgTTTBSo></TToan></NDHDon></DLHDon></HDon>')


def make():
    out.mkdir(parents=True, exist_ok=True)
    rnd = random.Random(20261225)
    sellers = [f"0{rnd.randrange(10**8, 10**9)}" for _ in range(80)]
    inv, rows, truth = [], [], []
    for k in range(2000):
        net = rnd.randrange(50_000, 90_000_000)
        tax = round(net * rnd.choice([0, 5, 8, 10]) / 100)
        inv.append(dict(no=1000 + k, mst=sellers[k % 80] + ("-001" if k % 7 == 0 else ""), serial=rnd.choice(["C26TAA", "K26TBB"]), form="1", cur="VND",
                        date=str(dt.date(2026, 10, 1) + dt.timedelta(days=rnd.randrange(90))), net=net, tax=tax, total=net + tax))

    def post(i, parts, **change):
        """Chia một hóa đơn thành nhiều dòng sổ có tổng đúng bằng giá trị cần ghi."""
        want = {**i, **change}
        left = [want["net"], want["tax"]]
        for p in range(parts):
            a = left[0] if p == parts - 1 else rnd.randrange(0, left[0] // 2 + 1)
            b = left[1] if p == parts - 1 else rnd.randrange(0, left[1] // 2 + 1)
            left = [left[0] - a, left[1] - b]
            rows.append(dict(want, net=a, tax=b, total=a + b))

    for k, i in enumerate(inv):
        kind = ("diff" if k % 23 == 0 else "left" if k % 29 == 0 else "typo" if k % 31 == 0 else "nomst" if k % 37 == 0
                else "serial" if k % 41 == 0 else "usd" if k % 43 == 0 else "ok")
        parts = rnd.choice([1, 2, 3, 4])
        if kind == "ok":
            post(i, parts)
        elif kind == "diff":
            d = rnd.choice([-1000, -1, 1, 5000])
            post(i, parts, net=i["net"] + d)
        elif kind == "typo":
            post(i, parts, no=i["no"] + 50000)
        elif kind == "nomst":
            post(i, parts, mst="")
        elif kind == "serial":
            post(i, parts, serial="C26TZZ")
        elif kind == "usd":
            i["cur"] = "USD"
            post(i, parts)
        g = {"typo": "left", "nomst": "unsure", "serial": "unsure", "usd": "skip"}.get(kind, kind)
        truth.append((str(i["no"]), g))
        extra = {"typo": (str(i["no"] + 50000), "right"), "usd": (str(i["no"]), "unsure")}.get(kind)
        if extra:
            truth.append(extra)
    rnd.shuffle(rows)
    for n in range(0, len(rows), 400):
        rows.insert(n + n // 400, None)  # dòng cộng xen giữa sổ
    none = sum(r is None for r in rows) + 1
    groups = Counter(g for _, g in truth)
    groups["none"] = none

    with zipfile.ZipFile(out / "hoa-don.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for i in inv:
            z.writestr(f'{i["no"]}.xml', xml(i))

    head = ["Ngày ghi sổ", "Số chứng từ", "Ký hiệu HĐ", "Số hóa đơn", "Ngày hóa đơn", "MST người bán", "Diễn giải", "Tiền chưa thuế", "Thuế GTGT", "Tổng tiền"]
    table = []
    for k, r in enumerate(rows):
        if r is None:
            table.append([None] * 6 + ["Cộng chuyển sang", 1, 2, 3])
            continue
        d = dt.date.fromisoformat(r["date"])
        mst = r["mst"]
        if k % 5 == 0 and len(mst) == 10:
            mst = int(mst)  # Excel làm mất số 0 đầu
        elif k % 5 == 1:
            mst = mst.replace("-", "")
        table.append([d + dt.timedelta(days=3), f"PK{k}", ("1" if k % 3 else "") + r["serial"], r["no"] if k % 2 else str(r["no"]).zfill(8), d, mst or None,
                      "Mua của Tổng công ty Giả", r["net"], r["tax"], r["total"]])
    table.append([None] * 6 + ["Tổng cộng", *(sum(t[c] for t in table if t[1]) for c in (7, 8, 9))])

    wb = openpyxl.Workbook()
    wb.active.title = "Bìa"
    wb.active["A1"] = "Trang bìa"
    ws = wb.create_sheet("1331")
    ws.append(["SỔ CHI TIẾT TÀI KHOẢN 1331 (DỮ LIỆU GIẢ)"])
    ws.merge_cells("A1:J1")
    ws.append(["Quý IV năm 2026"])
    ws.append(head)
    for c in ws[3]:
        c.font = Font(bold=True)
    for r in table:
        ws.append(r)
    for r in ws.iter_rows(min_row=4):
        r[0].number_format = r[4].number_format = "dd/mm/yyyy"
        for c in r[7:]:
            c.number_format = "#,##0"
    wb.save(out / "so.xlsx")
    with open(out / "so.csv", "w", encoding="utf-16", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(head)
        for r in table:
            w.writerow([v.strftime("%d/%m/%Y") if isinstance(v, dt.date) else f"{v:,}".replace(",", ".") if c > 6 else "" if v is None else v for c, v in enumerate(r)])
    hard()
    order = ["diff", "left", "right", "unsure", "none", "skip", "ok"]
    ledgers = ["so.xlsx", "so.csv"] + (["so-excel.xlsx"] if (out / "so-excel.xlsx").exists() else [])
    (out / "mong-doi.json").write_text(json.dumps({"nhom": {k: groups[k] for k in order if groups[k]}, "so": ledgers, "dong": len(table),
                                                   "dap_an": sorted(truth), "tong": {c: sum(i[c] for i in inv) for c in ("net", "tax", "total")}}), encoding="utf8")
    print(len(inv), "hóa đơn,", len(table), "dòng sổ", dict(groups))


def hard():
    """Sổ nhỏ có các kiểu ô khó. Số và ngày khớp với hóa đơn 1 đến 6 trong DC20."""
    from openpyxl.cell.rich_text import CellRichText, TextBlock
    from openpyxl.cell.text import InlineFont
    from openpyxl.utils.datetime import CALENDAR_MAC_1904
    wb = openpyxl.Workbook()
    wb.epoch = CALENDAR_MAC_1904
    ws = wb.active
    ws.append(["Số hóa đơn", "MST", "Ngày hóa đơn", "Tiền chưa thuế", "Tổng tiền"])
    d = dt.date(2026, 12, 1)
    ws.append([CellRichText("000", TextBlock(InlineFont(b=True), "1")), "0199999991", d, 1000000, 1100000])
    ws.append([2, "0199999991", d, 600000, 660000])
    ws.append([None, None, None, 400000, 440000])
    for c in "ABC":
        ws.merge_cells(f"{c}3:{c}4")
    ws.append([3, "0199999991", d, 1000000, "=D5*1.1"])
    ws.append([4, "0199999991", d, 1000000, "#N/A"])
    ws["E6"].data_type = "e"
    ws.append([5, 199999991, d, 1000000, 1100000])
    ws["B7"].number_format = "0000000000"
    ws.append(["Cộng tháng 12", None, None, 5000000, 5500000])
    ws.merge_cells("A8:C8")
    ws.row_dimensions[2].hidden = True
    h = wb.create_sheet("Ẩn")
    h.append(["Số hóa đơn", "MST", "Ký hiệu", "Ngày hóa đơn", "Tiền chưa thuế", "Tiền thuế", "Tổng tiền"])
    h.sheet_state = "hidden"
    wb.save(out / "kho.xlsx")
    # Tiêu đề hai tầng, ô gộp, kiểu bảng kê mua vào.
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["BẢNG KÊ MUA VÀO (DỮ LIỆU GIẢ)"])
    ws.append(["STT", "Chứng từ", None, "Hóa đơn", None, None, "Người bán", None, "Giá trị HHDV mua vào chưa có thuế", "Thuế suất", "Tiền thuế GTGT", "Đã thanh toán"])
    ws.append([None, "Số", "Ngày", "Ký hiệu", "Số", "Ngày", "Tên", "Mã số thuế"])
    ws.append([1, "PK9", dt.date(2026, 12, 20), "1C26TAA", "00000001", d, "Công ty Giả", "0199999991", 1000000, "10%", 100000, 0])
    for m in ("A2:A3", "B2:C2", "D2:F2", "G2:H2", "I2:I3", "J2:J3", "K2:K3", "L2:L3"):
        ws.merge_cells(m)
    wb.save(out / "hai-tang.xlsx")


def check():
    want = json.loads((out / "mong-doi.json").read_text("utf8"))
    for name in want["so"]:
        wb = openpyxl.load_workbook(out / f"ket-qua-{name}.xlsx")
        assert wb.sheetnames == ["Kết quả", "Dòng sổ", "Tổng hợp", "Thông tin"], wb.sheetnames
        ws = wb["Kết quả"]
        head = [c.value for c in ws[1]]
        rows = [dict(zip(head, r)) for r in ws.iter_rows(min_row=2, values_only=True)]
        back = {v: k for k, v in NAMES.items()}
        got = sorted((r["Số HĐ"].split("\n")[0].lstrip("0"), back[r["Nhóm"]]) for r in rows if r["Nhóm"] != NAMES["none"])
        assert got == [tuple(t) for t in want["dap_an"]], "từng hóa đơn phải vào đúng nhóm"
        # Tính lại từ chính file sổ, không dùng mã của trang.
        src = openpyxl.load_workbook(out / (name if name.endswith("xlsx") else "so.xlsx"), data_only=True)["1331"]
        shift = 0 if name.endswith("xlsx") else 2  # CSV không có hai dòng đầu
        ledger = {n - shift: [c.value for c in r] for n, r in enumerate(src.iter_rows(min_row=4), 4)}
        seen = []
        for r in rows:
            lines = [int(v) for v in str(r["Dòng trong sổ"] or "").split(", ") if v]
            assert len(lines) == r["Số dòng sổ"]
            seen += lines
            for col, k in (("Chưa thuế", 7), ("Tiền thuế", 8), ("Tổng thanh toán", 9)):
                if lines:
                    assert r[col + " (sổ)"] == sum(ledger[n][k] for n in lines), (name, r["Số HĐ"], col)
                if r["Nhóm"] == NAMES["diff"]:
                    assert r["Lệch " + col.lower()] == r[col + " (HĐ)"] - r[col + " (sổ)"]
            if r["Nhóm"] == NAMES["ok"]:
                assert r["Tổng thanh toán (HĐ)"] == r["Tổng thanh toán (sổ)"]
                assert {str(ledger[n][3]).lstrip("0") for n in lines} == {r["Số HĐ"].split("\n")[0].lstrip("0")}
        assert sorted(seen) == sorted(ledger), "mỗi dòng sổ đúng một lần"
        assert len(ledger) == want["dong"]
        for col, k in (("Chưa thuế", "net"), ("Tiền thuế", "tax"), ("Tổng thanh toán", "total")):
            assert sum(r[col + " (HĐ)"] or 0 for r in rows) == want["tong"][k]
        by = defaultdict(list)
        for r in wb["Dòng sổ"].iter_rows(min_row=2, values_only=True):
            by[r[1]].append(r[0])
        for r in wb["Tổng hợp"].iter_rows(min_row=2, values_only=True):
            assert r[3] == len(by[r[0]]), r[0]
        print(name, "đúng:", len(rows), "mục,", len(ledger), "dòng sổ")


make() if cmd == "tao" else check()
