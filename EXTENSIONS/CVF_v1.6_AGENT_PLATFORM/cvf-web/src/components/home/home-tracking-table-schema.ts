// Text Encoding Exception: Vietnamese tracking presets and field names are product copy.
import { normalizeRequestText } from '@/lib/physical-safety';

export const TRACKING_TEMPLATE_ID = 'tracking_table';

export const columns = {
    customer: ['Tên khách', 'text'],
    student: ['Tên học viên', 'text'],
    employee: ['Tên nhân viên', 'text'],
    household: ['Chủ hộ', 'text'],
    phone: ['Số điện thoại', 'text'],
    code: ['Mã hàng', 'text'],
    lot: ['Mã lô', 'text'],
    item: ['Mặt hàng', 'text'],
    name: ['Nội dung', 'text'],
    work: ['Việc cần làm', 'text'],
    notes: ['Ghi chú', 'text'],
    group: ['Nhóm', 'text'],
    owner: ['Người phụ trách', 'text'],
    fullName: ['Họ tên', 'text'],
    vehiclePlate: ['Biển số', 'text'],
    identityDocument: ['Giấy tờ', 'text'],
    incident: ['Nội dung hoặc sự việc', 'text'],
    handledBy: ['Người xử lý', 'text'],
    period: ['Kỳ tính', 'text'],
    tuitionPeriod: ['Kỳ thu', 'text'],
    date: ['Ngày ghi', 'date'],
    entryDate: ['Ngày', 'date'],
    auditDate: ['Ngày kiểm', 'date'],
    purchaseDate: ['Ngày thu mua', 'date'],
    shiftDate: ['Ngày ca', 'date'],
    updateDate: ['Ngày cập nhật', 'date'],
    due: ['Hạn xử lý', 'date'],
    debtDue: ['Hạn trả', 'date'],
    tuitionDue: ['Hạn nộp', 'date'],
    appointment: ['Ngày hẹn', 'date'],
    done: ['Ngày hoàn tất', 'date'],
    start: ['Giờ bắt đầu', 'time'],
    end: ['Giờ kết thúc', 'time'],
    checkIn: ['Giờ vào', 'time'],
    checkOut: ['Giờ ra', 'time'],
    hours: ['Số giờ', 'number'],
    amount: ['Số tiền', 'money'],
    tuition: ['Phải nộp', 'money'],
    paid: ['Đã trả', 'money'],
    tuitionPaid: ['Đã nộp', 'money'],
    debtBalance: ['Còn phải trả', 'money'],
    tuitionBalance: ['Còn phải nộp', 'money'],
    price: ['Đơn giá', 'money'],
    value: ['Thành tiền', 'money'],
    quantity: ['Số lượng', 'quantity'],
    output: ['Sản lượng', 'quantity'],
    opening: ['Tồn đầu', 'quantity'],
    received: ['Nhập kho', 'quantity'],
    distributed: ['Xuất kho', 'quantity'],
    stock: ['Tồn cuối', 'quantity'],
    minimum: ['Ngưỡng tồn', 'quantity'],
    phase: ['Tình trạng', 'text'],
    debtStatus: ['Tình trạng', 'text'],
    tuitionStatus: ['Tình trạng', 'text'],
    stockStatus: ['Tình trạng', 'text'],
    reminderStatus: ['Tình trạng', 'text'],
} as const;

export type TrackingColumn = keyof typeof columns;
type Profile = { label: string; match: RegExp; fields: readonly TrackingColumn[]; count?: TrackingColumn };

export const trackingProfiles = {
    debt: { label: 'Ghi nợ, công nợ', match: /\b(?:ghi no|so no|cong no|khoan no|no cua khach|no khach|ban chiu)\b/u,
        fields: ['customer', 'date', 'debtDue', 'amount', 'paid', 'debtBalance', 'debtStatus'] },
    tuition: { label: 'Học phí', match: /\b(?:hoc phi|tien hoc|phi ghi danh)\b/u,
        fields: ['student', 'tuitionPeriod', 'tuitionDue', 'tuition', 'tuitionPaid', 'tuitionBalance', 'tuitionStatus'] },
    inventory: { label: 'Tồn kho', match: /\b(?:ton kho|kiem kho|nhap xuat kho|sap het hang)\b/u,
        fields: ['code', 'item', 'auditDate', 'opening', 'received', 'distributed', 'stock', 'minimum', 'stockStatus'] },
    shifts: { label: 'Chia ca',
        match: /\b(?:chia ca|xep ca|phan ca|lich ca|ca lam viec|bang ca (?:lam|truc|sang|chieu|toi|dem|cho (?:to|nhom) che bien)|lich truc(?! (?:tuyen|tiep)\b)|xep nguoi truc)\b|^ca (?:sang|chieu|toi)$|\b(?:theo doi|ghi lai|sap xep|phan cong|lap|len) (?:cac )?ca (?:sang|chieu|toi)\b|\bca (?:sang|chieu|toi)\s*(?:[,;/&]|va\b|voi\b)\s*ca (?:sang|chieu|toi)\b/u,
        fields: ['employee', 'shiftDate', 'start', 'end', 'hours', 'phase'] },
    piecework: { label: 'Lương theo sản phẩm', match: /\b(?:luong|tien cong|tra cong)\b.{0,65}\b(?:san pham|san luong|don gia)\b/u,
        fields: ['employee', 'period', 'code', 'output', 'price', 'value'] },
    procurement: { label: 'Sản lượng thu mua', match: /\b(?:thu mua|mua nong san|can nong san)\b/u,
        fields: ['lot', 'purchaseDate', 'item', 'quantity', 'price', 'value'] },
    reminders: { label: 'Nhắc lịch', match: /\b(?:nhac (?:lich|viec|dong tien|gia han)|ngay hen|lich hen|han viec|hen kham|tai kham)\b/u,
        fields: ['work', 'appointment', 'owner', 'done', 'reminderStatus'], count: 'work' },
    households: { label: 'Danh sách hộ', match: /\b(?:danh sach ho|chu ho|ho dan|ho gia dinh)\b/u,
        fields: ['household', 'group', 'updateDate', 'phase', 'notes'], count: 'household' },
    staff: { label: 'Danh sách nhân sự', match: /\b(?:danh sach nhan (?:vien|su)|so nhan su)\b/u,
        fields: ['employee', 'group', 'updateDate', 'phase', 'notes'], count: 'employee' },
    accessLog: { label: 'Sổ ghi chép ra vào và sự việc',
        match: /\b(?:so ra vao|ghi (?:lai )?nguoi ra vao|khach ra vao|so truc(?! (?:tuyen|tiep)\b)|so ghi su co|nhat ky ca(?! nhan\b))\b/u,
        fields: ['entryDate', 'checkIn', 'checkOut', 'fullName', 'incident', 'handledBy', 'notes'] },
    general: { label: 'Bảng theo dõi chung', match: /^$/u,
        fields: ['name', 'date', 'due', 'quantity', 'amount', 'done', 'reminderStatus'], count: 'name' },
} as const satisfies Record<string, Profile>;

export type TrackingProfile = keyof typeof trackingProfiles;
export const trackingUnits = ['đơn vị', 'cái', 'kg', 'tấn', 'lít', 'hộp', 'sản phẩm'] as const;
export const trackingCurrencies = ['VND', 'USD'] as const;

export interface TrackingTableOptions {
    profile: TrackingProfile;
    fields: TrackingColumn[];
    unit: typeof trackingUnits[number];
    currency: typeof trackingCurrencies[number];
    overdueDays: number;
}

const optionalFields: Partial<Record<TrackingProfile, readonly TrackingColumn[]>> = {
    general: ['customer', 'employee', 'owner'],
    procurement: ['customer'],
    accessLog: ['vehiclePlate', 'identityDocument'],
};

export function trackingFields(profile: TrackingProfile): TrackingColumn[] {
    const common: readonly TrackingColumn[] = profile === 'accessLog' ? [] : ['phone', 'notes'];
    return [...new Set([...trackingProfiles[profile].fields, ...(optionalFields[profile] ?? []), ...common])];
}

const calculatedInputs: Partial<Record<TrackingColumn, readonly TrackingColumn[]>> = {
    debtBalance: ['amount', 'paid'],
    tuitionBalance: ['tuition', 'tuitionPaid'],
    debtStatus: ['debtDue', 'debtBalance'],
    tuitionStatus: ['tuitionDue', 'tuitionBalance'],
    hours: ['start', 'end'],
    stock: ['opening', 'received', 'distributed'],
    stockStatus: ['stock', 'minimum'],
};

export function unavailableTrackingFields(options: TrackingTableOptions): ReadonlyMap<TrackingColumn, readonly TrackingColumn[]> {
    const selected = new Set(options.fields);
    const inputs = {
        ...calculatedInputs,
        value: [options.profile === 'piecework' ? 'output' : 'quantity', 'price'],
        reminderStatus: [options.profile === 'reminders' ? 'appointment' : 'due', 'done'],
    } satisfies Partial<Record<TrackingColumn, readonly TrackingColumn[]>>;
    const unavailable = new Map<TrackingColumn, readonly TrackingColumn[]>();
    // Inputs appear before formulas that depend on them, so a disabled input can explain its underlying missing columns.
    for (const [field, dependencies] of Object.entries(inputs)) {
        const missing = [...new Set(dependencies.flatMap(input => selected.has(input) ? unavailable.get(input) ?? [] : [input]))];
        if (missing.length) unavailable.set(field as TrackingColumn, missing);
    }
    return unavailable;
}

export function visibleTrackingFields(options: TrackingTableOptions): TrackingColumn[] {
    const allowed = trackingFields(options.profile);
    const unavailable = unavailableTrackingFields(options);
    return [...new Set(options.fields)].filter(field => allowed.includes(field) && !unavailable.has(field));
}

const aliases: Partial<Record<TrackingColumn, readonly string[]>> = {
    customer: ['khach hang', 'ho ten khach'], student: ['ho ten hoc vien', 'ten hoc sinh'],
    employee: ['ho ten nhan vien'], phone: ['dien thoai', 'sdt', 'phone'],
    received: ['so luong nhap'], distributed: ['so luong xuat'],
    identityDocument: ['cccd', 'can cuoc', 'cmnd', 'ho chieu'],
};

export function normalizeOverdueDays(days: number): number {
    return Number.isInteger(days) && days > 0 && days <= 365 ? days : 30;
}

export function defaultTrackingTable(profile: TrackingProfile, details = '', followUp = ''): TrackingTableOptions {
    const text = normalizeRequestText(details);
    const requested = trackingFields(profile).flatMap(field => {
        const phrases = [normalizeRequestText(columns[field][0]), ...(aliases[field] ?? [])];
        const locations = phrases.map(phrase => new RegExp(`\\b${phrase}\\b`, 'u').exec(text)?.index ?? Infinity);
        const position = Math.min(...locations);
        return Number.isFinite(position) ? [{ field, position }] : [];
    }).sort((a, b) => a.position - b.position);
    const days = normalizeRequestText(followUp).match(/\b(\d{1,3}) ngay\b/u)?.[1];
    const unit = trackingUnits.find(value => value !== 'đơn vị' && new RegExp(`\\b${normalizeRequestText(value)}\\b`, 'u').test(text));
    return {
        profile,
        fields: [...new Set([...requested.map(({ field }) => field), ...trackingProfiles[profile].fields])],
        unit: unit ?? (profile === 'piecework' ? 'sản phẩm' : 'đơn vị'),
        currency: /\busd\b/u.test(text) ? 'USD' : 'VND',
        overdueDays: normalizeOverdueDays(Number(days)),
    };
}

export function inferTrackingTable(subject: string, details: string, followUp: string, description = ''): TrackingTableOptions {
    const normalizedSubject = normalizeRequestText(subject);
    const otherAnswers = [description, details, followUp].map(normalizeRequestText);
    const profileKeys = (Object.keys(trackingProfiles) as TrackingProfile[]).filter(key => key !== 'general');
    const profile = profileKeys.find(key => trackingProfiles[key].match.test(normalizedSubject))
        ?? profileKeys.find(key => otherAnswers.some(text => trackingProfiles[key].match.test(text)))
        ?? 'general';
    return defaultTrackingTable(profile, details, followUp);
}

export function trackingColumnLabel(field: TrackingColumn, unit: TrackingTableOptions['unit']): string {
    const [label, kind] = columns[field];
    return kind === 'quantity' && unit !== 'đơn vị' ? `${label} (${unit})` : label;
}
