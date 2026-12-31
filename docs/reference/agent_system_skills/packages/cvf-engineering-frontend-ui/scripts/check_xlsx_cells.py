"""Check a small synthetic XLSX export independently. Only counts are printed.

Example JSON spec (first sheet by default, exact headers on row 1):
{"columns":{"Code":{"type":"text"},"Qty":{"type":"number"},"Total":{"type":"formula"},
"Note":{"type":"text","editable":true}},"rows":[["00123",-5,"=B2*2",null]]}
Optional "sheet" selects a name. "link":true allows hyperlinks for that column.
Rows follow spec column order. Omit rows for type-only checks on nonempty data.
Use null for blanks (including empty inline or shared strings) and [] for an empty export.
Whitespace is not blank. Dates use serial numbers.
Check date display, formula calculations and app permissions separately.
A formula cell is compared by its expression only. The number saved beside it, which a
reader that does not recalculate shows, is never compared. "notChecked" counts those cells
and, among them, the ones with nothing saved. A saved error such as #DIV/0! counts as saved,
so a zero there does not mean the numbers are right. It does not change the exit code.
This checks explicit cell styles, not inherited row or column formatting.
"""
from decimal import Decimal, InvalidOperation
import argparse
import json
import re
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "p": "http://schemas.openxmlformats.org/package/2006/relationships"}
TYPES = {"text", "number", "formula"}


def column_index(ref):
    match = re.fullmatch(r"([A-Z]{1,3})([1-9][0-9]{0,6})", ref)
    if not match or int(match[2]) > 1048576:
        raise ValueError("Bad cell reference")
    letters = match[1]
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    if n > 16384:
        raise ValueError("Bad column")
    return n - 1, int(match[2])


def string_value(item):
    # Only display text counts. Phonetic annotations are not part of the value.
    ns = "{" + NS["m"] + "}"
    parts = []
    if (item.text or "").strip():
        raise ValueError("Unexpected string content")
    for child in item:
        if child.tag in (ns + "rPh", ns + "phoneticPr"):
            continue
        if child.tag == ns + "r":
            nodes = child.findall("m:t", NS)
            if len(nodes) != 1:
                raise ValueError("Invalid rich text run")
            child = nodes[0]
        if child.tag != ns + "t" or len(child):
            raise ValueError("Bad string")
        parts.append(child.text or "")
    return "".join(parts)


def load(path, sheet_name):
    with zipfile.ZipFile(path) as book:
        if sum(entry.file_size for entry in book.infolist()) > 32 * 1024 * 1024:
            raise ValueError("Use a smaller synthetic fixture")
        workbook = ET.fromstring(book.read("xl/workbook.xml"))
        rels = ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
        targets = {r.get("Id"): r.attrib["Target"] for r in rels.findall("p:Relationship", NS)}
        sheets = workbook.findall("m:sheets/m:sheet", NS)
        chosen = next((s for s in sheets if sheet_name in (None, s.get("name"))), None)
        if chosen is None:
            raise ValueError("Sheet not found")
        target = targets[chosen.get(f"{{{NS['r']}}}id")].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        sheet = ET.fromstring(book.read(target))
        shared = []
        if "xl/sharedStrings.xml" in book.namelist():
            for si in ET.fromstring(book.read("xl/sharedStrings.xml")).findall("m:si", NS):
                shared.append(string_value(si))
        unlocked = set()
        if "xl/styles.xml" in book.namelist():
            xfs = ET.fromstring(book.read("xl/styles.xml")).findall("m:cellXfs/m:xf", NS)
            for i, xf in enumerate(xfs):
                prot = xf.find("m:protection", NS)
                if (prot is not None and prot.get("locked") in ("0", "false")
                        and xf.get("applyProtection") not in ("0", "false")):
                    unlocked.add(i)
    return sheet, shared, unlocked


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate spec key")
    return result


def validate(spec):
    if not isinstance(spec, dict) or set(spec) - {"columns", "sheet", "rows"}:
        raise ValueError("Invalid spec")
    if "sheet" in spec and not isinstance(spec["sheet"], str):
        raise ValueError("Invalid sheet name")
    columns = spec["columns"]
    if not isinstance(columns, dict) or not columns:
        raise ValueError("Missing column definitions")
    for name, rule in columns.items():
        if (not name.strip() or not isinstance(rule, dict)
                or set(rule) - {"type", "editable", "link"} or rule.get("type") not in TYPES
                or any(type(rule.get(k, False)) is not bool for k in ("editable", "link"))):
            raise ValueError("Invalid column definition")
    if "rows" in spec:
        rows = spec["rows"]
        if not isinstance(rows, list) or any(not isinstance(row, list) or len(row) != len(columns)
                                              for row in rows):
            raise ValueError("Invalid expected rows")
        for row in rows:
            for value, rule in zip(row, columns.values()):
                if value is None:
                    continue
                if rule["type"] == "number":
                    if type(value) not in (int, Decimal) or not Decimal(value).is_finite():
                        raise ValueError("Invalid expected number")
                elif not isinstance(value, str) or (rule["type"] == "formula" and not value.startswith("=")):
                    raise ValueError("Invalid expected text or formula")
    return columns


def read_cell(cell, shared):
    if cell is None:
        return None, None
    formula = cell.find("m:f", NS)
    if formula is not None:
        return "formula", "=" + (formula.text or "")
    kind = cell.get("t", "n")
    raw = cell.findtext("m:v", namespaces=NS)
    if kind == "inlineStr":
        if any(child.tag != f"{{{NS['m']}}}is" for child in cell) or len(cell) > 1:
            raise ValueError("Bad inline string")
        inline = cell.find("m:is", NS)
        return "text", "" if inline is None else string_value(inline)
    if raw is None:
        if kind == "s":
            raise ValueError("Bad shared string")
        return None, None
    if kind == "s":
        index = int(raw)
        if not 0 <= index < len(shared):
            raise ValueError("Bad shared string")
        return "text", shared[index]
    if kind == "str":
        return "text", raw
    if kind == "n":
        number = Decimal(raw)
        if not number.is_finite():
            raise ValueError("Bad number")
        return "number", number
    return "other", raw


def check(path, spec):
    columns = validate(spec)
    sheet, shared, unlocked = load(path, spec.get("sheet"))
    cells, header = {}, {}
    for cell in sheet.findall("m:sheetData/m:row/m:c", NS):
        pos = column_index(cell.get("r", ""))
        if pos in cells:
            raise ValueError("Duplicate cell")
        cells[pos] = cell
        col, row = pos
        if row == 1:
            kind, name = read_cell(cell, shared)
            if kind != "text" or name in header:
                return 1, {"invalidHeader": 1}
            header[name] = col
    if set(header) != set(columns):
        return 1, {"missingHeaders": len(columns.keys() - header.keys()),
                   "extraHeaders": len(header.keys() - columns.keys())}
    rules = {header[name]: rule for name, rule in columns.items()}
    last_row = max(row for col, row in cells)
    if last_row * len(columns) > 2_000_000:
        raise ValueError("Use a smaller synthetic fixture")
    counts = dict(wrongType=0, unexpectedFormula=0, unexpectedLink=0, editableLocked=0,
                  readOnlyUnlocked=0, sheetNotProtected=0, wrongValue=0, wrongRowCount=0,
                  undeclaredCells=sum(col not in rules for col, row in cells))
    formulas = unsaved = 0
    expected = spec.get("rows")
    counts["wrongRowCount"] = int(last_row == 1 if expected is None else len(expected) != last_row - 1)
    protection = sheet.find("m:sheetProtection", NS)
    protected = protection is not None and protection.get("sheet") in ("1", "true")
    staff_input = any(rule.get("editable") for rule in columns.values())
    if staff_input and not protected:
        counts["sheetNotProtected"] = 1
    if staff_input or protected:
        counts["readOnlyUnlocked"] += sum(
            int(cells[col, 1].get("s", "0")) in unlocked for col in rules)
        if (sheet.find("m:mergeCells", NS) is not None
                or any(int(col.get("style", "0")) in unlocked for col in sheet.findall("m:cols/m:col", NS))
                or any(int(row.get("s", "0")) in unlocked for row in sheet.findall("m:sheetData/m:row", NS))):
            raise ValueError("Use explicit cell styles on an unmerged table")
    for link in sheet.findall("m:hyperlinks/m:hyperlink", NS):
        refs = link.get("ref", "").split(":")
        left, top = column_index(refs[0])
        right, bottom = column_index(refs[-1])
        if len(refs) > 2 or left > right or top > bottom:
            raise ValueError("Invalid hyperlink range")
        if top == 1 or any(not rules.get(i, {}).get("link") for i in range(left, right + 1)):
            counts["unexpectedLink"] += 1
    for i, (name, rule) in enumerate(columns.items()):
        for row in range(2, last_row + 1):
            cell = cells.get((header[name], row))
            kind, value = read_cell(cell, shared)
            if kind == "formula":
                formulas += 1
                unsaved += not (cell.findtext("m:v", namespaces=NS) or "").strip()
            compare = expected is not None and row - 2 < len(expected)
            if compare and expected[row - 2][i] is None and kind == "text" and value == "" and cell.get("t") in ("inlineStr", "s"):
                kind, value = None, None
            allow_blank = expected[row - 2][i] is None if compare else rule["type"] != "formula"
            if kind == "formula" and rule["type"] != kind:
                counts["unexpectedFormula"] += 1
            elif kind != rule["type"] and (kind is not None or not allow_blank):
                counts["wrongType"] += 1
            if compare and value != expected[row - 2][i]:
                counts["wrongValue"] += 1
            editable = cell is not None and int(cell.get("s", "0")) in unlocked
            if editable != rule.get("editable", False):
                counts["readOnlyUnlocked" if editable else "editableLocked"] += 1
    code = int(any(counts.values()))
    counts["notChecked"] = {"formulaSavedValues": formulas, "formulaWithoutSavedValue": unsaved}
    return code, counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("spec", type=Path)
    parser.add_argument("saved", type=Path)
    args = parser.parse_args()
    try:
        spec = json.loads(args.spec.read_text("utf-8-sig"), parse_float=Decimal, object_pairs_hook=unique_object)
        code, result = check(args.saved, spec)
    except (OSError, LookupError, TypeError, ValueError, InvalidOperation, RuntimeError,
            zipfile.BadZipFile, ET.ParseError):
        parser.error("Check the local workbook, sheet and column specification.")
    print(json.dumps(result, sort_keys=True))
    raise SystemExit(code)
