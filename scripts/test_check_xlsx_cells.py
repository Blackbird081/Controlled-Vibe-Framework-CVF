"""Check package delivery with the standard library and workbook exports with XlsxWriter."""
import json
import subprocess
import sys
import tempfile
import unittest
import unicodedata
import zipfile
from pathlib import Path

try:
    import xlsxwriter
except ImportError:
    xlsxwriter = None

SCRIPT = (Path(__file__).resolve().parents[1] / "docs/reference/agent_system_skills/packages"
          / "cvf-engineering-frontend-ui/scripts/check_xlsx_cells.py")
SPEC = {"sheet": "Kiem tra", "columns": {
    "Ma": {"type": "text"}, "Ten": {"type": "text"}, "So luong": {"type": "number"},
    "Ghi chu nguon": {"type": "text"}, "Nhan xet": {"type": "text", "editable": True}}}
ROWS = [("00123", "=1+1", -5, "https://example.invalid/a"), ("A-7", "+ban sao", 12, "@ghi chu")]


def build(path, *, safe):
    options = {"strings_to_formulas": not safe, "strings_to_urls": not safe}
    with xlsxwriter.Workbook(str(path), options) as book:
        sheet = book.add_worksheet("Kiem tra")
        writable = book.add_format({"locked": False})
        sheet.write_row(0, 0, list(SPEC["columns"]))
        if safe:
            sheet.protect("")
        for r, (code, name, qty, note) in enumerate(ROWS, 1):
            if safe:
                sheet.write_string(r, 0, code)
                sheet.write_string(r, 1, name)
                sheet.write_number(r, 2, qty)
                sheet.write_string(r, 3, note)
                sheet.write_blank(r, 4, None, writable)
            else:
                sheet.write(r, 0, int(code) if code.isdigit() else code)  # loses leading zero
                sheet.write(r, 1, name)  # "=1+1" becomes a formula
                sheet.write_string(r, 2, str(qty))  # number stored as text
                sheet.write(r, 3, note)  # URL becomes a hyperlink
                sheet.write_blank(r, 4, None)  # comment cell left locked


class ExcelPackageDelivery(unittest.TestCase):
    def test_export_recommendations(self):
        # Text Encoding Exception: Vietnamese prompts exercise Unicode matching.
        root = Path(__file__).resolve().parents[1]
        cli = root / "governance/compat/run_skill_control_plane_inventory.py"
        skill_id = "cvf-engineering-frontend-ui"
        exports = (
            "Xuất file Excel", "Xuất tệp .xlsx", "Xuất báo cáo ra Excel",
            "XUẤT EXCEL", unicodedata.normalize("NFD", "xuất ra XLSX"),
            "xuat file excel", "Excel export", "Export to .xlsx",
        )
        others = ("Đọc file Excel", "Nhập file XLSX", "Read Excel", "Import XLSX", "Export CSV")
        for prompt in exports + others:
            with self.subTest(prompt=prompt):
                output = subprocess.check_output([
                    sys.executable, "-X", "utf8", "-B", str(cli), "--runtime-only",
                    "--spec-text", prompt, "--json"], cwd=root)
                rows = json.loads(output)["recommendations"]
                if prompt in exports:
                    self.assertTrue(rows)
                    self.assertEqual(rows[0]["skillId"], skill_id)
                    self.assertTrue(rows[0]["matchedSignals"])
                else:
                    self.assertNotIn(skill_id, [row["skillId"] for row in rows])

    def test_export_signals_reach_core_and_web(self):
        root = Path(__file__).resolve().parents[1]
        plane = root / "docs/reference/agent_system_skills/control_plane"
        web = root / "EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web/public/data"
        skill_id = "cvf-engineering-frontend-ui"

        def frontend(rows, key="skillId"):
            row, = (s for s in rows if s[key] == skill_id)
            return row

        profiles = json.loads((plane / "source/skill-selection-profiles.json").read_bytes())
        inventory = json.loads((plane / "generated/skill-inventory.json").read_bytes())
        packages = json.loads((web / "assf-skill-control-plane.json").read_bytes())
        index = json.loads((web / "skills-index.json").read_bytes())
        skills = [s for category in index["categories"] for s in category["skills"]]
        source = frontend(profiles["profiles"])
        for row in (frontend(inventory["records"])["selection"],
                    frontend(packages["runtimePackages"]), frontend(skills, "id")):
            for field in ("specSignals", "recommendedWhen"):
                self.assertEqual(row[field], source[field])

    def test_index_to_reader(self):
        root = Path(__file__).resolve().parents[1]
        index = root / "docs/reference/agent_system_skills/generated/skill-index.json"
        rows = json.loads(index.read_bytes())["skills"]
        skill_id = "cvf-engineering-frontend-ui"
        row, = (s for s in rows if s["skillId"] == skill_id)
        self.assertTrue({"Excel export", "Excel", "XLSX"}.issubset(row["triggerPatterns"]))
        loader = root / "governance/compat/run_assf_runtime_package_loader.py"
        packet = json.loads(subprocess.check_output([
            sys.executable, "-B", str(loader), "--skill-id", skill_id, "--task-class",
            "ui-review", "--include-instruction-bodies", "--json"], cwd=root))
        receipt, = packet["skillUsageReceipts"]
        self.assertEqual(receipt["skillId"], skill_id)
        self.assertEqual(receipt["packageRootPath"], row["canonicalRoot"])
        item, = packet["items"]
        command = "python -I -B scripts/check_xlsx_cells.py --help"
        self.assertIn(command, item["instructionBody"])
        package = (root / receipt["packageRootPath"]).parent
        help_text = subprocess.check_output([sys.executable, *command.split()[1:]], cwd=package)
        self.assertIn(b'"columns"', help_text)


@unittest.skipUnless(xlsxwriter, "xlsxwriter is required to create test workbooks")
class CheckXlsxCells(unittest.TestCase):
    def run_check(self, folder, saved, spec_data=SPEC):
        spec = folder / "spec.json"
        spec.write_text(json.dumps(spec_data), "utf-8")
        return subprocess.run([sys.executable, "-I", "-B", str(SCRIPT), str(spec), str(saved)],
                              capture_output=True, text=True)

    def test_correct_and_wrong_exports(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            good, bad = folder / "good.xlsx", folder / "bad.xlsx"
            build(good, safe=True)
            build(bad, safe=False)
            ok = self.run_check(folder, good)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            wrong = self.run_check(folder, bad)
            self.assertEqual(wrong.returncode, 1, wrong.stdout + wrong.stderr)
            counts = json.loads(wrong.stdout)
            self.assertEqual(counts["unexpectedFormula"], 1)
            self.assertGreaterEqual(counts["wrongType"], 3)  # 00123 as number, two quantities as text
            self.assertEqual(counts["unexpectedLink"], 1)
            self.assertEqual(counts["editableLocked"], 2)
            self.assertEqual(counts["sheetNotProtected"], 1)
            for secret in ("00123", "=1+1", "example.invalid"):
                self.assertNotIn(secret, wrong.stdout + wrong.stderr)

    def test_unreadable_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            junk = folder / "junk.xlsx"
            junk.write_bytes(b"not a zip")
            self.assertEqual(self.run_check(folder, junk).returncode, 2)

    def workbook(self, path, headers, rows):
        with xlsxwriter.Workbook(str(path), {"strings_to_formulas": False}) as book:
            sheet = book.add_worksheet("Kiem tra")
            sheet.write_row(0, 0, headers)
            for index, row in enumerate(rows, 1):
                sheet.write_row(index, 0, row)

    def rewrite_sheet(self, path, transform):
        with zipfile.ZipFile(path) as archive:
            files = {name: archive.read(name) for name in archive.namelist()}
        name = "xl/worksheets/sheet1.xml"
        files[name] = transform(files[name])
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
            for name, data in files.items():
                archive.writestr(name, data)

    def assert_mismatch(self, result):
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)

    def test_sparse_formula_column_and_header_protection(self):
        spec = {"columns": {"Note": {"type": "text", "editable": True},
                            "Total": {"type": "formula"}},
                "rows": [["a", None], ["b", "=1+1"]]}
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for unlocked_header in (False, True):
                book = folder / "totals.xlsx"
                with xlsxwriter.Workbook(str(book)) as workbook:
                    sheet = workbook.add_worksheet()
                    writable = workbook.add_format({"locked": False})
                    sheet.protect("")
                    sheet.write_row(0, 0, ["Note", "Total"], writable if unlocked_header else None)
                    sheet.write_column(1, 0, ["a", "b"], writable)
                    sheet.write_formula(2, 1, "=1+1")
                result = self.run_check(folder, book, spec)
                self.assertEqual(result.returncode, int(unlocked_header), result.stdout + result.stderr)
                self.assertEqual(json.loads(result.stdout)["readOnlyUnlocked"], 2 if unlocked_header else 0)

    def test_duplicate_headers(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "duplicate.xlsx"
            self.workbook(book, ["Name", "Name"], [["a", "b"]])
            self.assert_mismatch(self.run_check(folder, book, {"columns": {"Name": {"type": "text"}}}))

    def test_disabled_sheet_protection(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "disabled.xlsx"
            build(book, safe=True)
            self.rewrite_sheet(book, lambda xml: xml.replace(b'sheet="1"', b'sheet="0"'))
            self.assert_mismatch(self.run_check(folder, book))

    def test_hyperlink_range_crosses_into_disallowed_column(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "links.xlsx"
            with xlsxwriter.Workbook(str(book)) as workbook:
                sheet = workbook.add_worksheet("Kiem tra")
                sheet.write_row(0, 0, ["Allowed", "Denied"])
                sheet.write_url(1, 0, "https://example.invalid")
                sheet.write_string(1, 1, "text")
            self.rewrite_sheet(book, lambda xml: xml.replace(b'ref="A2" r:id=', b'ref="A2:B2" r:id='))
            spec = {"columns": {"Allowed": {"type": "text", "link": True},
                                "Denied": {"type": "text"}}}
            self.assert_mismatch(self.run_check(folder, book, spec))

    def test_missing_expected_formula_and_empty_sheet(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "formula.xlsx"
            self.workbook(book, ["Formula"], [["not a formula"]])
            spec = {"columns": {"Formula": {"type": "formula"}}}
            self.assert_mismatch(self.run_check(folder, book, spec))
            with xlsxwriter.Workbook(str(book)) as workbook:
                workbook.add_worksheet("Kiem tra")
            self.assert_mismatch(self.run_check(folder, book, spec))

    def test_malformed_spec(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "valid.xlsx"
            self.workbook(book, ["Name"], [["value"]])
            for spec in ([], {"columns": []}, {"columns": {"Name": "text"}},
                         {"columns": {"Name": {"type": "invalid"}}},
                         {"columns": {"Name": {"type": "text"}}, "rows": "invalid"}):
                with self.subTest(spec=spec):
                    result = self.run_check(folder, book, spec)
                    self.assertEqual(result.returncode, 2, result.stdout + result.stderr)

    def test_expected_rows_values_and_count(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "rows.xlsx"
            with xlsxwriter.Workbook(str(book)) as workbook:
                sheet = workbook.add_worksheet("Kiem tra")
                sheet.write_row(0, 0, ["Text", "Number", "Formula", "Blank"])
                sheet.write_string(1, 0, "00123")
                sheet.write_number(1, 1, 5)
                sheet.write_formula(1, 2, "=1+1")
            spec = {"columns": {"Text": {"type": "text"}, "Number": {"type": "number"},
                                "Formula": {"type": "formula"}, "Blank": {"type": "text"}},
                    "rows": [["00123", 5, "=1+1", None]]}
            good = self.run_check(folder, book, spec)
            self.assertEqual(good.returncode, 0, good.stdout + good.stderr)
            spec["rows"] = [["00124", 6, "=2+2", None], ["extra", 1, "=1+1", None]]
            bad = self.run_check(folder, book, spec)
            self.assert_mismatch(bad)
            counts = json.loads(bad.stdout)
            self.assertGreaterEqual(counts["wrongValue"], 3)
            self.assertGreater(counts["wrongRowCount"], 0)

    def test_expected_blank_string_encodings_and_rejections(self):
        spec = {"columns": {"Value": {"type": "number"}}, "rows": [[None]]}
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            book = folder / "blank.xlsx"
            cases = [
                (b'<c r="A2" t="inlineStr"></c>', 0),
                (b'<c r="A2" t="inlineStr"><is><t></t></is></c>', 0),
                (b'<c r="A2" t="inlineStr"><is><t> </t></is></c>', 1),
                (b'<c r="A2" t="inlineStr"><v>0</v></c>', 2),
                (b'<c r="A2" t="inlineStr"><is><bad/></is></c>', 2),
                (b'<c r="A2" t="inlineStr"><is><r><t> </t></r></is></c>', 1),
                (b'<c r="A2" t="inlineStr"><is><r/></is></c>', 2),
                (b'<c r="A2" t="s"><v>999</v></c>', 2),
                (b'<c r="A2" t="s"/>', 2),
                (b'<c r="A2"><f>1+1</f><v>0</v></c>', 1),
                (b'<c r="A2"><v>0</v></c>', 1),
            ]
            for cell, expected_code in cases:
                with self.subTest(cell=cell):
                    self.workbook(book, ["Value"], [["value"]])
                    self.rewrite_sheet(book, lambda xml: xml.replace(
                        b'<c r="A2" t="s"><v>1</v></c>', cell))
                    result = self.run_check(folder, book, spec)
                    self.assertEqual(result.returncode, expected_code, result.stdout + result.stderr)

            self.workbook(book, ["Value"], [[""]])
            # Supply a valid shared empty string and refer to it explicitly.
            self.rewrite_sheet(book, lambda xml: xml.replace(
                b'</sheetData>', b'<row r="2"><c r="A2" t="s"><v>1</v></c></row></sheetData>'))
            with zipfile.ZipFile(book) as archive:
                files = {name: archive.read(name) for name in archive.namelist()}
            files["xl/sharedStrings.xml"] = files["xl/sharedStrings.xml"].replace(
                b'</sst>', b'<si><t></t></si></sst>')
            with zipfile.ZipFile(book, "w", zipfile.ZIP_DEFLATED) as archive:
                for name, data in files.items():
                    archive.writestr(name, data)
            result = self.run_check(folder, book, spec)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            spec["rows"] = [[1]]
            self.assert_mismatch(self.run_check(folder, book, spec))

    def test_saved_formula_numbers_are_reported_as_not_checked(self):
        spec = {"columns": {"Code": {"type": "text"}, "Qty": {"type": "number"}, "Total": {"type": "formula"}},
                "rows": [["00123", 5, "=B2*2"]]}
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for saved, without in [(10, 0), (8, 0), (0, 0), ("", 1)]:
                with self.subTest(saved=saved):
                    book = folder / "saved.xlsx"
                    with xlsxwriter.Workbook(str(book)) as workbook:
                        sheet = workbook.add_worksheet()
                        sheet.write_row(0, 0, ["Code", "Qty", "Total"])
                        sheet.write_string(1, 0, "00123")
                        sheet.write_number(1, 1, 5)
                        sheet.write_formula(1, 2, "=B2*2", None, saved)
                    result = self.run_check(folder, book, spec)
                    # The expression matches, so the exit code stays 0 even for a wrong saved number.
                    self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                    self.assertEqual(json.loads(result.stdout)["notChecked"],
                                     {"formulaSavedValues": 1, "formulaWithoutSavedValue": without})
            plain = folder / "plain.xlsx"
            self.workbook(plain, ["Value"], [["a"]])
            result = self.run_check(folder, plain, {"columns": {"Value": {"type": "text"}}})
            self.assertEqual(json.loads(result.stdout)["notChecked"],
                             {"formulaSavedValues": 0, "formulaWithoutSavedValue": 0})


if __name__ == "__main__":
    unittest.main()
