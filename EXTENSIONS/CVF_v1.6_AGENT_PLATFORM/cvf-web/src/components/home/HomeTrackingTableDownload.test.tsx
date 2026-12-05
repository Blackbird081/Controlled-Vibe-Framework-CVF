// Text Encoding Exception: browser-facing test uses Vietnamese wording.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, expect, it, vi } from 'vitest';
import { HomeTrackingTableDownload } from './HomeTrackingTableDownload';
import { defaultTrackingTable } from './home-tracking-table-schema';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it('downloads the configured workbook without calling a network service', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:workbook');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const fetch = vi.spyOn(globalThis, 'fetch');

    render(<HomeTrackingTableDownload language="vi" buttonClass=""
        initialOptions={defaultTrackingTable('debt', 'Tên khách, Số điện thoại, Hạn trả', '30 ngày')}
        details="Tên khách, Số điện thoại, Hạn trả" followUp="30 ngày" />);
    expect(screen.getByText(/Tên khách, Số điện thoại, Hạn trả/u)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tải bảng Excel' }));

    const link = click.mock.instances[0] as HTMLAnchorElement;
    const [blob] = create.mock.calls[0];
    if (!(blob instanceof Blob)) throw new Error('Expected an Excel Blob.');
    expect(link.download).toBe('cvf-bang-theo-doi.xlsx');
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(blob.size).toBeGreaterThan(1000);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('Đã tạo bảng Excel');
});

it('keeps calculated checkboxes, the preview and downloaded headers synchronized when an input is removed and restored', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:workbook');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<HomeTrackingTableDownload language="vi" buttonClass="" initialOptions={defaultTrackingTable('inventory')}
        details="" followUp="" />);
    fireEvent.click(screen.getByText('Đổi loại bảng và cột'));

    const opening = screen.getByRole('checkbox', { name: 'Tồn đầu' });
    const calculated = ['Tồn cuối', 'Tình trạng'].map(name => screen.getByRole('checkbox', { name }) as HTMLInputElement);
    const preview = () => screen.getByText('Cột trong bảng').parentElement?.textContent ?? '';
    const downloadHeaders = async (index: number) => {
        fireEvent.click(screen.getByRole('button', { name: 'Tải bảng Excel' }));
        const blob = create.mock.calls[index][0];
        if (!(blob instanceof Blob)) throw new Error('Expected an Excel Blob.');
        const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(blob);
        });
        const sheet = strFromU8(unzipSync(new Uint8Array(buffer))['xl/worksheets/sheet1.xml']);
        return sheet.match(/<row r="4".*?<\/row>/u)?.[0] ?? '';
    };

    fireEvent.click(opening);
    const fewer = await downloadHeaders(0);
    for (const [index, label] of ['Tồn cuối', 'Tình trạng'].entries()) {
        const field = calculated[index];
        expect(field.disabled).toBe(true);
        expect(field.checked).toBe(false);
        expect(document.getElementById(field.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Cần cột Tồn đầu');
        expect(preview()).not.toContain(label);
        expect(fewer).not.toContain(label);
    }
    expect(fewer).toContain('Nhập kho');

    fireEvent.click(opening);
    const restored = await downloadHeaders(1);
    for (const [index, label] of ['Tồn cuối', 'Tình trạng'].entries()) {
        expect(calculated[index].disabled).toBe(false);
        expect(calculated[index].checked).toBe(true);
        expect(preview()).toContain(label);
        expect(restored).toContain(label);
    }
});
