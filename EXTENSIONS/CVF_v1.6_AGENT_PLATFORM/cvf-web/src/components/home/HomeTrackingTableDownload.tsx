// Text Encoding Exception: Home offers Vietnamese control labels for the Vietnamese workbook.
import { useId, useState } from 'react';
import { Download } from 'lucide-react';
import type { HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import {
    columns, defaultTrackingTable, trackingColumnLabel, trackingCurrencies, trackingFields,
    trackingProfiles, trackingUnits, unavailableTrackingFields, visibleTrackingFields, type TrackingProfile, type TrackingTableOptions,
} from './home-tracking-table-schema';
import { createTrackingWorkbook, TRACKING_XLSX_MIME } from './home-tracking-table-xlsx';

const select = 'cvf-control block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 dark:border-white/15 dark:bg-[#111218]';

export function HomeTrackingTableDownload({
    language, initialOptions, details, followUp, buttonClass, suggested = false,
}: {
    language: HomeSpecLocale;
    initialOptions: TrackingTableOptions;
    details: string;
    followUp: string;
    buttonClass: string;
    suggested?: boolean;
}) {
    const vi = language === 'vi';
    const hintPrefix = useId();
    const [options, setOptions] = useState(initialOptions);
    const [message, setMessage] = useState('');
    const unavailable = unavailableTrackingFields(options);
    const visible = visibleTrackingFields(options);
    const showDeadline = options.profile === 'debt' || options.profile === 'tuition';
    const validDeadline = !showDeadline || (options.overdueDays >= 1 && options.overdueDays <= 365 && Number.isInteger(options.overdueDays));

    function download() {
        try {
            const bytes = Uint8Array.from(createTrackingWorkbook(options));
            const url = URL.createObjectURL(new Blob([bytes], { type: TRACKING_XLSX_MIME }));
            const link = Object.assign(document.createElement('a'), { href: url, download: 'cvf-bang-theo-doi.xlsx' });
            try { link.click(); }
            finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
            setMessage(vi ? 'Đã tạo bảng Excel. Mở trang Theo dõi để nhập dữ liệu của bạn.' : 'Excel file created. Open the tracking sheet to enter your data.');
        } catch {
            setMessage(vi ? 'Chưa tải được bảng. Hãy thử tải lại.' : 'The table could not be downloaded. Try the download again.');
        }
    }

    return <section className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-white/15" aria-label={vi ? 'Bảng Excel dùng ngay' : 'Ready-to-use Excel table'}>
        {suggested && <p className="text-sm">{vi ? 'Việc này có thể ghi bằng bảng. Bạn có thể tải bảng Excel làm sẵn.' : 'You can record this work in a table. Download a ready-made Excel workbook.'}</p>}
        <button type="button" className={buttonClass} onClick={download} disabled={!visible.length || !validDeadline}>
            <Download size={17} aria-hidden="true" />{vi ? 'Tải bảng Excel' : 'Download Excel table'}
        </button>
        <p className="text-sm">{vi ? 'Bảng có sẵn công thức và dòng ví dụ giả. Bạn điền dữ liệu trên máy của mình.' : 'The Vietnamese workbook includes formulas and fictional examples. Enter your own data locally.'}</p>
        <p className="text-sm">
            {visible.length
                ? <><span className="font-semibold">{vi ? 'Cột trong bảng' : 'Workbook columns'}</span> · <span lang="vi">{visible.map(field => trackingColumnLabel(field, options.unit)).join(', ')}</span></>
                : (vi ? 'Hãy chọn ít nhất một cột để tải bảng.' : 'Select at least one column to download the table.')}
        </p>
        <details className="space-y-3 text-sm">
            <summary className="cursor-pointer font-semibold">{vi ? 'Đổi loại bảng và cột' : 'Change table and columns'}</summary>
            <div className="grid gap-2 sm:grid-cols-2">
                <label>{vi ? 'Loại bảng' : 'Table type'}<select className={select} value={options.profile}
                    onChange={event => setOptions(defaultTrackingTable(event.target.value as TrackingProfile, details, followUp))}>
                    {Object.entries(trackingProfiles).map(([id, profile]) => <option key={id} value={id} lang="vi">{profile.label}</option>)}
                </select></label>
                <label>{vi ? 'Đơn vị số lượng' : 'Quantity unit'}<select className={select} value={options.unit}
                    onChange={event => setOptions({ ...options, unit: event.target.value as TrackingTableOptions['unit'] })}>
                    {trackingUnits.map(unit => <option key={unit} lang="vi">{unit}</option>)}
                </select></label>
                <label>{vi ? 'Loại tiền' : 'Currency'}<select className={select} value={options.currency}
                    onChange={event => setOptions({ ...options, currency: event.target.value as TrackingTableOptions['currency'] })}>
                    {trackingCurrencies.map(currency => <option key={currency}>{currency}</option>)}
                </select></label>
                {showDeadline && <label>{vi ? 'Ngưỡng quá hạn (ngày)' : 'Overdue threshold (days)'}
                    <input className={select} type="number" min={1} max={365} value={options.overdueDays}
                        onChange={event => setOptions({ ...options, overdueDays: event.target.valueAsNumber || 0 })} />
                    {!validDeadline && <span>{vi ? 'Nhập số nguyên từ 1 đến 365.' : 'Enter a whole number from 1 through 365.'}</span>}
                </label>}
            </div>
            <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="mb-1 font-semibold">{vi ? 'Chọn cột' : 'Choose columns'}</legend>
                {trackingFields(options.profile).map(field => {
                    const missing = unavailable.get(field);
                    const hint = `${hintPrefix}-${field}`;
                    return <div key={field}>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={!missing && options.fields.includes(field)} disabled={Boolean(missing)}
                                aria-describedby={missing ? hint : undefined} onChange={event => {
                                    const checked = event.target.checked;
                                    setOptions(current => ({ ...current, fields: checked ? [...current.fields, field] : current.fields.filter(item => item !== field) }));
                                }} /><span lang="vi">{columns[field][0]}</span>
                        </label>
                        {missing && <p id={hint} className="mt-1 text-xs">{vi ? 'Cần cột' : 'Needs'} <span lang="vi">{missing.map(input => columns[input][0]).join(', ')}</span></p>}
                    </div>;
                })}
            </fieldset>
        </details>
        {message && <p className="text-sm" role="status">{message}</p>}
    </section>;
}
