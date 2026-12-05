// Text Encoding Exception: the end-user flows and privacy cases use Vietnamese copy.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HomeSpecAccountScope } from '@/lib/hooks/useHomeSpecInput';
import { HomeSpecComposer } from './HomeSpecComposer';

vi.mock('@/lib/home-spec-jev-client', () => ({
    requestHomeSpecJev: vi.fn(async (body?: { action: string }) => body?.action === 'choose'
        ? { decision: 'clarify', topNoMatch: true }
        : null),
}));

const introduction = 'CVF giúp bạn viết rõ việc cần làm thành một bản mô tả yêu cầu. Để có sản phẩm, bạn dùng bản này với trợ lý AI của bạn, hoặc với các lựa chọn bên dưới.';

function openHome(template: string | undefined, goal: string, values: Record<string, string> = {}) {
    sessionStorage.setItem('cvf:home-spec-input:v1:g4-fixture', JSON.stringify({ goal, extra: '', values }));
    return render(<HomeSpecAccountScope.Provider value={{ accountScope: 'g4-fixture', canUseSavedProviderKey: false }}>
        <HomeSpecComposer language="vi" initialTemplate={template} library={<p>Thư viện mẫu</p>} />
    </HomeSpecAccountScope.Provider>);
}

async function openDraft() {
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dùng loại kết quả này' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xem lại' }));
    await screen.findByRole('article');
}

function openAssistant() {
    fireEvent.click(screen.getByRole('button', { name: 'Dùng với trợ lý AI của bạn' }));
    return screen.getByRole('textbox', { name: 'Câu lệnh để dán vào trợ lý AI' }) as HTMLTextAreaElement;
}

afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'clipboard');
});

it('offers the Excel download for a confirmed tracking table and retains the G2 introduction', async () => {
    openHome('tracking_table', 'Soạn sổ ghi nợ cho khách ở cửa hàng.', {
        subject: 'Ghi nợ của khách', details: 'Tên khách, Số điện thoại, Hạn trả', followUp: '30 ngày',
    });
    expect(screen.getByText(introduction)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tải bảng Excel' })).toBeNull();

    await openDraft();
    expect(screen.getByText(introduction)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tải bảng Excel' })).toBeTruthy();
    const workbook = screen.getByRole('region', { name: 'Bảng Excel dùng ngay' });
    expect(within(workbook).getByText(/Tên khách, Số điện thoại, Hạn trả/u)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Làm ngay/u })).toBeNull();
});

it.each([
    ['Tôi cần một cách ghi lại hàng từng tuần.', 'Đầu tuần, nhóm tôi kiểm tồn kho.', 'Tồn kho'],
    ['Tôi cần ghi việc của quầy tiếp đón.', 'Tôi cần ghi lịch hẹn của khách.', 'Nhắc lịch'],
])('offers a specific workbook below the confirmed general specification: %s', async (goal, context, profile) => {
    openHome(undefined, goal);
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo bản mô tả yêu cầu chung' }));
    fireEvent.change(screen.getByLabelText('Bối cảnh'), { target: { value: context } });
    expect(screen.queryByRole('button', { name: 'Tải bảng Excel' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Xem lại' }));
    const spec = await screen.findByRole('article');
    const workbook = screen.getByRole('region', { name: 'Bảng Excel dùng ngay' });
    expect(spec.compareDocumentPosition(workbook) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(workbook).getByText('Việc này có thể ghi bằng bảng. Bạn có thể tải bảng Excel làm sẵn.')).toBeTruthy();
    fireEvent.click(within(workbook).getByText('Đổi loại bảng và cột'));
    expect((within(workbook).getByRole('combobox', { name: 'Loại bảng' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe(profile);
});

it('offers the workbook on another template when the confirmed request maps to a specific profile', async () => {
    openHome('documentation', 'Viết hướng dẫn quản lý tồn kho tại quầy.');
    await openDraft();
    expect(screen.getByRole('button', { name: 'Tải bảng Excel' })).toBeTruthy();
});

it.each(['tracking_table', 'documentation'])('withholds the Excel button from an R4 draft in %s', async template => {
    openHome(template, 'Ghi lại tồn kho cho kỳ kiểm kê R4.');
    await openDraft();
    expect(screen.getByText(/\| Risk Level \| R4 \|/u)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tải bảng Excel' })).toBeNull();
});

it('offers only the external-assistant handoff for another template, with a copyable local draft', async () => {
    const writeText = vi.fn(async () => {});
    const fetch = vi.spyOn(globalThis, 'fetch');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const goal = 'Soạn hướng dẫn sắp xếp kệ sách cho ca sáng.';
    openHome('documentation', goal);
    await openDraft();
    expect(screen.queryByRole('button', { name: 'Tải bảng Excel' })).toBeNull();
    const before = fetch.mock.calls.length;

    const textarea = openAssistant();
    const guide = screen.getByRole('region', { name: 'Dùng với trợ lý AI của bạn' });
    expect(within(guide).queryByRole('link')).toBeNull();
    expect(within(guide).getByText(/hãy xóa dữ liệu nhạy cảm thật/u)).toBeTruthy();
    expect(within(guide).getByRole('heading', { name: 'Danh sách kiểm kết quả' })).toBeTruthy();
    expect(textarea.value).toContain(goal);
    expect(textarea.value).toContain('Hãy trả lời bằng tiếng Việt. Nếu thiếu thông tin cần thiết, hãy hỏi lại');
    expect(textarea.value).toContain('Danh sách kiểm kết quả');

    fireEvent.click(within(guide).getByRole('button', { name: 'Sao chép câu lệnh' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(textarea.value));
    expect(fetch.mock.calls).toHaveLength(before);
});

it('removes detected private inputs and selects the preview when clipboard permission is unavailable', async () => {
    const writeText = vi.fn(async () => { throw new Error('clipboard denied'); });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    openHome('tracking_table', 'Soạn sổ ghi nợ cho khách ở cửa hàng.', {
        subject: 'Ghi nợ của khách',
        details: 'Tên khách: PRIVATE_LABEL_CANARY.',
        sample: 'PRIVATE_ROW_CANARY',
        homeInputReferences: 'PRIVATE_REFERENCE_CANARY',
        followUp: 'Điện thoại 090-234-5678',
    });
    await openDraft();

    const textarea = openAssistant();
    expect(textarea.value).toContain('Soạn sổ ghi nợ');
    expect(textarea.value).not.toMatch(/PRIVATE_[A-Z_]+|090-234-5678/u);
    expect(screen.getByText(/CVF đã lược bỏ phần có thể chứa dữ liệu riêng/u)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sao chép câu lệnh' }));
    await waitFor(() => expect(screen.getByText(/Chưa sao chép tự động được/u)).toBeTruthy());
    expect(textarea.selectionEnd - textarea.selectionStart).toBe(textarea.value.length);
});

it('keeps a hazard on the existing help screen before either deliverable appears', async () => {
    openHome('tracking_table', 'Nước đang chảy lên ổ cắm điện ngay bây giờ.');
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(await screen.findByRole('link', { name: /114/u })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tải bảng Excel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dùng với trợ lý AI của bạn' })).toBeNull();
});
