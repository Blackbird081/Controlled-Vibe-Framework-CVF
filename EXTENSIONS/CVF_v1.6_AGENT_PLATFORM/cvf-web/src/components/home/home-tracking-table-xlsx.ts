// Text Encoding Exception: worksheets, worked examples and instructions are written in Vietnamese.
import { strToU8, zipSync } from 'fflate';
import {
    columns, normalizeOverdueDays, trackingColumnLabel, trackingCurrencies, trackingProfiles, trackingUnits,
    visibleTrackingFields, type TrackingColumn, type TrackingTableOptions,
} from './home-tracking-table-schema';

export const TRACKING_XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const sheetNames = ['Theo dõi', 'Ví dụ', 'Hướng dẫn'] as const;
const mainNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const lastRow = 104;
const firstRow = 5;

const style = { text: 1, heading: 2, date: 3, time: 4, number: 5, vnd: 6, usd: 7, title: 8, guide: 9, inputText: 10 };
const styles = `<styleSheet xmlns="${mainNS}">
<numFmts count="5">
<numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>
<numFmt numFmtId="165" formatCode="hh:mm"/>
<numFmt numFmtId="166" formatCode="#,##0.##"/>
<numFmt numFmtId="167" formatCode="#,##0&quot; ₫&quot;"/>
<numFmt numFmtId="168" formatCode="#,##0.00&quot; USD&quot;"/>
</numFmts>
<fonts count="3"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1E3556"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2D4564"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
${[164, 165, 166, 167, 168].map(id => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const headerTypes = { text: style.inputText, date: style.date, time: style.time, number: style.number, quantity: style.number };
const numberFields = new Set<TrackingColumn>([
    'amount', 'tuition', 'paid', 'tuitionPaid', 'debtBalance', 'tuitionBalance', 'value',
    'hours', 'quantity', 'output', 'opening', 'received', 'distributed', 'stock',
]);
const instructions = [
    '1. Nhập dữ liệu của bạn vào trang Theo dõi. Trang Ví dụ dùng dữ liệu giả.',
    '2. Nhập ngày theo ngày/tháng/năm, giờ theo giờ:phút. Dùng cùng đơn vị và loại tiền trong bảng.',
    '3. Dùng mũi tên trên dòng tiêu đề để lọc. Cột Tình trạng có công thức ở các bảng phù hợp.',
    '4. Dòng tổng tính dữ liệu trên trang Theo dõi. Giữ nguyên các ô có công thức.',
    '5. Khi dùng hết dòng, chèn thêm dòng trong vùng lọc, sao chép công thức và kiểm tra vùng tổng.',
    '6. Chừa chỗ điền sau. Chỉ chia sẻ với người có quyền xem. Nếu điền dữ liệu trẻ em, sức khỏe, giấy tờ hoặc lương, hãy đặt mật khẩu và tránh chia sẻ công khai.',
];

function xml(text: string): string {
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function columnName(index: number): string {
    return String.fromCharCode(65 + index);
}

function valueCell(ref: string, value: number | string | undefined, format: number): string {
    if (typeof value === 'number') return `<c r="${ref}" s="${format}"><v>${value}</v></c>`;
    if (value === undefined) return `<c r="${ref}" s="${format}"/>`;
    return `<c r="${ref}" s="${format}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}

function formulaCell(ref: string, formula: string, format: number): string {
    return `<c r="${ref}" s="${format}"><f>${xml(formula)}</f></c>`;
}

function row(number: number, cells: string, height?: number): string {
    return `<row r="${number}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells}</row>`;
}

function sheet(rows: string, widths: number[], filter?: string): string {
    const view = filter
        ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        : '';
    const sized = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('');
    return `<worksheet xmlns="${mainNS}">${view}<sheetFormatPr defaultRowHeight="15"/><cols>${sized}</cols><sheetData>${rows}</sheetData>${filter ? `<autoFilter ref="${filter}"/>` : ''}</worksheet>`;
}

function fakeValue(field: TrackingColumn, index: number): number | string | undefined {
    const suffix = ['A', 'B', 'C'][index];
    const text: Partial<Record<TrackingColumn, string>> = {
        customer: `Khách mẫu ${suffix}`, student: `Học viên mẫu ${suffix}`,
        employee: `Nhân viên mẫu ${suffix}`, household: `Chủ hộ mẫu ${suffix}`,
        fullName: `Khách mẫu ${suffix}`, handledBy: `Người xử lý mẫu ${suffix}`,
        incident: ['Giao hàng mẫu', 'Ghi nhận sự việc mẫu', 'Bàn giao mẫu'][index],
        owner: `Người phụ trách mẫu ${suffix}`, code: `MẪU-0${index + 1}`, lot: `MẪU-0${index + 1}`,
        item: `Mặt hàng mẫu ${suffix}`, name: `Dòng mẫu ${suffix}`, work: `Việc mẫu ${suffix}`,
        group: 'Nhóm mẫu', period: 'Kỳ mẫu', tuitionPeriod: 'Kỳ mẫu', notes: 'Dữ liệu giả',
        phase: ['Chưa xác nhận', 'Đã xác nhận', 'Chưa xác nhận'][index],
    };
    const kind = columns[field][1];
    if (kind === 'text') return text[field];
    if (kind === 'date') return field === 'done' && index !== 1 ? undefined : 46027 + index;
    if (field === 'start') return [22, 8, 14][index] / 24;
    if (field === 'end') return [6, 12, 20][index] / 24;
    if (field === 'checkIn') return [8, 9, 11][index] / 24;
    if (field === 'checkOut') return [9, 10, 12][index] / 24;
    const numbers: Partial<Record<TrackingColumn, number[]>> = {
        amount: [100, 80, 90], tuition: [100, 80, 90], paid: [0, 30, 90], tuitionPaid: [0, 30, 90],
        quantity: [2, 4, 6], output: [2, 4, 6], price: [10, 12, 15],
        opening: [10, 4, 30], received: [2, 0, 5], distributed: [8, 0, 9], minimum: [5, 4, 8],
    };
    return numbers[field]?.[index];
}

function trackingRows(fields: TrackingColumn[], currency: TrackingTableOptions['currency'], example: boolean): string {
    const index = new Map(fields.map((field, i) => [field, i]));
    const stopRow = example ? firstRow + 2 : lastRow;
    function cellsAt(rowNumber: number) {
        const addr = (field: TrackingColumn) => {
            const position = index.get(field);
            return position === undefined ? '' : `${columnName(position)}${rowNumber}`;
        };
        const debt = (full: TrackingColumn, paid: TrackingColumn) =>
            `IF(${addr(full)}="","",MAX(0,${addr(full)}-${addr(paid)}))`;
        const dueStatus = (due: TrackingColumn, balance: TrackingColumn) =>
            `IF(OR(${addr(due)}="",${addr(balance)}="",${addr(balance)}<=0),"",IF(TODAY()-${addr(due)}>'Hướng dẫn'!$B$8,"Quá ngưỡng","Chưa quá ngưỡng"))`;
        const qty = addr('quantity') || addr('output');
        const due = addr('appointment') || addr('due');
        const formulas: Partial<Record<TrackingColumn, string>> = {
            debtBalance: debt('amount', 'paid'),
            tuitionBalance: debt('tuition', 'tuitionPaid'),
            debtStatus: dueStatus('debtDue', 'debtBalance'),
            tuitionStatus: dueStatus('tuitionDue', 'tuitionBalance'),
            hours: `IF(OR(${addr('start')}="",${addr('end')}=""),"",ROUND(24*MOD(${addr('end')}-${addr('start')},1),2))`,
            stock: `IF(COUNT(${addr('opening')},${addr('received')},${addr('distributed')})=0,"",SUM(${addr('opening')},${addr('received')})-${addr('distributed')})`,
            stockStatus: `IF(OR(${addr('stock')}="",${addr('minimum')}=""),"",IF(${addr('stock')}<${addr('minimum')},"Dưới ngưỡng","Đủ tồn"))`,
            value: `IF(OR(${qty}="",${addr('price')}=""),"",${qty}*${addr('price')})`,
            reminderStatus: `IF(${due}="","",IF(${addr('done')}<>"","Đã hoàn tất",IF(TODAY()>${due},"Quá hạn","Chưa đến hạn")))`,
        };
        return fields.map(field => {
            const kind = columns[field][1];
            const format = kind === 'money' ? (currency === 'VND' ? style.vnd : style.usd) : headerTypes[kind];
            const formula = formulas[field];
            return formula ? formulaCell(addr(field), formula, format)
                : valueCell(addr(field), example ? fakeValue(field, rowNumber - firstRow) : undefined, format);
        }).join('');
    }
    return Array.from({ length: stopRow - firstRow + 1 }, (_, i) => {
        const rowNumber = firstRow + i;
        return row(rowNumber, cellsAt(rowNumber));
    }).join('');
}

export function createTrackingWorkbook(options: TrackingTableOptions): Uint8Array {
    const fields = visibleTrackingFields(options);
    if (!fields.length) throw new Error('TRACKING_COLUMNS_REQUIRED');
    const currency = trackingCurrencies.includes(options.currency) ? options.currency : 'VND';
    const unit = trackingUnits.includes(options.unit) ? options.unit : 'đơn vị';
    const overdueDays = normalizeOverdueDays(options.overdueDays);
    const profile = trackingProfiles[options.profile];
    const widths = fields.map(field => Math.max(17, trackingColumnLabel(field, unit).length + 5, columns[field][1] === 'text' ? 22 : 0));
    const header = row(4, fields.map((field, i) => valueCell(`${columnName(i)}4`, trackingColumnLabel(field, unit), style.heading)).join(''), 24);
    const countField = 'count' in profile ? profile.count : undefined;
    const totals = fields.map((field, i) => {
        const name = columnName(i);
        const format = columns[field][1] === 'money' ? (currency === 'VND' ? style.vnd : style.usd) : style.number;
        const range = `${name}${firstRow}:${name}${lastRow}`;
        if (field === countField) return formulaCell(`${name}3`, `COUNTA(${range})`, format);
        return numberFields.has(field) ? formulaCell(`${name}3`, `SUM(${range})`, format) : '';
    }).join('');
    const caption = row(1, valueCell('A1', profile.label, style.title), 24);
    const openReminders = options.profile === 'reminders' && fields.includes('reminderStatus');
    const reminderColumn = openReminders ? columnName(fields.indexOf('reminderStatus')) : '';
    const reminderRange = `${reminderColumn}${firstRow}:${reminderColumn}${lastRow}`;
    const totalLabel = row(2, valueCell('A2', openReminders ? 'Số việc chưa hoàn tất' : 'Tổng theo cột', style.text)
        + (openReminders ? formulaCell('B2', `COUNTIF(${reminderRange},"Quá hạn")+COUNTIF(${reminderRange},"Chưa đến hạn")`, style.number) : ''));
    const tracking = sheet(caption + totalLabel + row(3, totals) + header + trackingRows(fields, currency, false), widths,
        `A4:${columnName(fields.length - 1)}${lastRow}`);
    const example = sheet(row(1, valueCell('A1', 'Ví dụ · Dữ liệu giả', style.title), 24) + header + trackingRows(fields, currency, true), widths);
    const guideRows = instructions.map((line, i) => row(i + 2, valueCell(`A${i + 2}`, line, style.guide), i === 5 ? 42 : 32)).join('');
    const guide = sheet(row(1, valueCell('A1', 'Hướng dẫn', style.title), 24) + guideRows
        + row(8, valueCell('A8', 'Ngưỡng quá hạn (ngày)', style.text) + valueCell('B8', overdueDays, style.number))
        + row(9, valueCell('A9', 'Đơn vị và loại tiền', style.text) + valueCell('B9', `${unit} · ${currency}`, style.text)), [106, 23]);
    const leafParts = {
        'xl/worksheets/sheet1.xml': tracking, 'xl/worksheets/sheet2.xml': example, 'xl/worksheets/sheet3.xml': guide, 'xl/styles.xml': styles,
    };
    const workbook = `<workbook xmlns="${mainNS}" xmlns:r="${relNS}"><sheets>${sheetNames.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>`;
    const rootRel = `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${relNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const workbookRel = `<Relationships xmlns="${packageNS}">${sheetNames.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relNS}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId4" Type="${relNS}/styles" Target="styles.xml"/></Relationships>`;
    const types = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheetNames.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
    const parts = {
        '[Content_Types].xml': types, '_rels/.rels': rootRel, 'xl/workbook.xml': workbook,
        'xl/_rels/workbook.xml.rels': workbookRel, ...leafParts,
    };
    return zipSync(Object.fromEntries(Object.entries(parts).map(([filename, content]) =>
        [filename, strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${content}`)])), { level: 3 });
}
