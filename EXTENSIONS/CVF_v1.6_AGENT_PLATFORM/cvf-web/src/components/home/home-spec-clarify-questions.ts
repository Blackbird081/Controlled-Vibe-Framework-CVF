// Text Encoding Exception: Vietnamese user-facing copy for the guiding questions of the Home clarification step.
import { hasOutsideEffectCue } from '@/lib/home-spec-outside-effect-cues';
import type { HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import { normalizeRequestText } from '@/lib/physical-safety';
import catalog from '@/data/home-ask-back.vi.json';
import { findHomeSpecDeliverable } from './home-spec-deliverable';

export interface HomeClarifyGuidance {
    questions: string[];
    fields: { id: string; label: string }[];
    hint: string;
}

const copy = {
    vi: {
        device: 'Ai sẽ dùng, và dùng trên điện thoại hay máy tính?',
        audience: 'Ai sẽ dùng kết quả này?',
        record: 'Cần ghi lại hoặc hiện ra những thông tin gì?',
        outsideMentioned: 'Nếu việc của bạn có phần tự gửi, đăng lên mạng hoặc kết nối tài khoản: bạn muốn trang tự làm, hay chỉ chuẩn bị sẵn để bạn tự gửi?',
        outsideAsk: 'Trang có cần tự gửi, đăng lên mạng hay kết nối tài khoản nào không?',
        hint: "Điều gì chưa biết, cứ ghi 'chưa biết'.",
    },
    en: {
        device: 'Who will use it, and on a phone or a computer?',
        audience: 'Who will use the result?',
        record: 'What information should it record or show?',
        outsideMentioned: 'If your request includes sending, posting online or connecting an account: should the page do it by itself, or only get it ready for you to send?',
        outsideAsk: 'Does the page need to send anything, post online or connect to any account?',
        hint: "If you do not know something, just write 'don't know'.",
    },
} as const;

const stripAccents = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

// Checked on accent-stripped, lower-cased text so typing without accents still counts as a mention.
const DEVICE_MENTION = /(?<![\p{L}\p{N}])(?:dien thoai|may tinh|may tinh bang|laptop|tablet|ipad|iphone|android|smartphone|mobile|phone|computer|desktop|pc|macbook|windows)(?![\p{L}\p{N}])/u;

export function mentionsHomeDevice(text: string): boolean {
    return DEVICE_MENTION.test(stripAccents(text.normalize('NFC').toLowerCase()));
}

export function homeRiskQuestions(language: HomeSpecLocale, requestText: string) {
    const text = normalizeRequestText(requestText);
    const practicalUse = /\b(?:luu|thu thap|ghi lai|tai len|truy cap|theo doi|(?:lap|tao) (?:bang|danh sach)|(?:bang|danh sach) (?:quan ly|diem danh|luong)|quan ly ho so|nhac (?:(?:toi|minh|em|anh|chi) )?uong|store|collect|record|upload|track|remind|manage (?:files|records))\b/;
    if (!practicalUse.test(text) || /\b(?:du lieu gia|du lieu gia lap|synthetic data|fictional data)\b/.test(text)) return [];
    const vi = language === 'vi';
    const questions = [];
    if (/\b(?:tre em|hoc sinh|be trai|be gai|mau giao|child(?:ren)?|minors?|pupils?)\b/.test(text)) {
        questions.push({ id: 'childDataChoice', label: vi
            ? `Dữ liệu trẻ em cần được bảo vệ. ${catalog.sensitive_data_access.question}`
            : 'Children’s information needs extra care. Who may see it, and which details can you leave out?' });
    }
    if (/\b(?:thuoc|benh|suc khoe|kham benh|medication|medicine|patient|health)\b/.test(text)) {
        questions.push({ id: 'healthDataChoice', label: vi
            ? 'Chỉ dùng lịch hoặc hướng dẫn đã có của nhân viên y tế. Bạn muốn chừa trống những thông tin sức khỏe riêng tư nào?'
            : 'Follow existing medical instructions. Which private health details can you leave out?' });
    }
    const personalData = /\b(?:so dien thoai|dia chi|can cuoc|cccd|ho so rieng|du lieu ca nhan|thong tin ca nhan|(?:bang|muc|tien|tra|tinh) luong|luong (?:nhan vien|cua)|contact details|phone numbers?|addresses?|personal data|identity (?:card|number)|salar(?:y|ies)|payroll)\b/;
    if (personalData.test(text) || /(?<!\p{L})lương(?!\p{L})/iu.test(requestText.normalize('NFC'))) {
        questions.push({ id: 'personalDataChoice', label: vi ? catalog.pii_without_number.question
            : 'What personal details are necessary, and can you leave blanks for those details?' });
    }
    return questions;
}

/** Questions are keyed by the fields they fill, so a later step can reuse the answers. */
export function buildHomeClarifyGuidance(language: HomeSpecLocale, requestText: string, values: Record<string, string> = {}): HomeClarifyGuidance {
    const c = copy[language];
    const requestedDeliverable = findHomeSpecDeliverable(requestText.split(/[\n;.!?]+/).map(part => part.trim()));
    const fields = [
        ...homeRiskQuestions(language, requestText),
        { id: 'context', label: mentionsHomeDevice(requestText) ? c.audience : c.device },
        ...(!requestedDeliverable ? [{ id: 'deliverable', label: c.record }] : []),
        { id: 'constraints', label: hasOutsideEffectCue(requestText) ? c.outsideMentioned : c.outsideAsk },
    ].filter(field => !values[field.id]?.trim()).slice(0, 3);
    return { questions: fields.map(field => field.label), fields, hint: c.hint };
}
