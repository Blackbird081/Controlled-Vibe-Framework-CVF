// Text Encoding Exception: Vietnamese instructions and private-data prompts are localized.
import { applyDLPPatterns } from '@/lib/dlp-filter-core';
import { normalizeRequestText } from '@/lib/physical-safety';
import type { HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import type { Template } from '@/types';
import { prepareHomeSpec } from './home-spec-export';
import type { HomeReadableSection } from './home-spec-readable';

export const assistantCopy = {
    vi: {
        action: 'Dùng với trợ lý AI của bạn',
        hide: 'Đóng hướng dẫn',
        steps: [
            'Mở trợ lý AI bạn đang dùng, chẳng hạn ChatGPT, Gemini hoặc Claude. Bạn có thể dùng gói miễn phí đang có.',
            'Xem bản nháp bên dưới, xóa dữ liệu thật, rồi bấm Sao chép câu lệnh và dán vào trợ lý.',
            'Đối chiếu kết quả với danh sách kiểm bên dưới.',
        ],
        privacy: 'Trước khi dán, hãy xóa dữ liệu nhạy cảm thật như họ tên, số giấy tờ, số điện thoại, thông tin trẻ em, sức khỏe, lương và khóa API.',
        redacted: 'CVF đã lược bỏ phần có thể chứa dữ liệu riêng. Hãy kiểm tra và sửa bản nháp trước khi sao chép.',
        omitted: '[Chừa chỗ để bổ sung bằng dữ liệu giả hoặc đã ẩn danh]',
        promptLabel: 'Câu lệnh để dán vào trợ lý AI',
        copy: 'Sao chép câu lệnh',
        copied: 'Đã sao chép câu lệnh.',
        manual: 'Chưa sao chép tự động được. Hãy sao chép phần văn bản đang được chọn.',
        checkTitle: 'Danh sách kiểm kết quả',
        checks: [
            'Kết quả đúng với việc cần làm và đáp ứng các tiêu chí thành công trong bản mô tả.',
            'Kết quả có đủ các phần và đúng định dạng đã yêu cầu.',
            'Thông tin chưa có được ghi rõ và hỏi lại. Dữ liệu thật và hành động bên ngoài vẫn do bạn kiểm soát.',
        ],
        instruction: 'Hãy trả lời bằng tiếng Việt. Nếu thiếu thông tin cần thiết, hãy hỏi lại trước khi làm phần phụ thuộc. Chỉ soạn bản nháp theo bản mô tả. Không gửi, đăng, thanh toán hoặc thực hiện việc bên ngoài.',
    },
    en: {
        action: 'Use your own AI assistant',
        hide: 'Close instructions',
        steps: [
            'Open an AI assistant you already use, such as ChatGPT, Gemini or Claude. Use your existing plan, including a free plan if you have one.',
            'Review the draft below, remove real data, then copy the prompt and paste it into your assistant.',
            'Check the result against the checklist below.',
        ],
        privacy: 'Before pasting, remove real sensitive data such as names, IDs, phone numbers, children’s information, health records, wages and API keys.',
        redacted: 'CVF removed text that might contain private data. Review and edit the draft before copying.',
        omitted: '[Leave a blank for fictional or anonymized data]',
        promptLabel: 'Prompt to paste into your AI assistant',
        copy: 'Copy prompt',
        copied: 'Prompt copied.',
        manual: 'Automatic copying is unavailable. Copy the selected text manually.',
        checkTitle: 'Results checklist',
        checks: [
            'The result meets the requested goal and the success criteria in the specification.',
            'The result includes the required sections and follows the requested format.',
            'The assistant identifies and asks about missing information. You control real data and external actions.',
        ],
        instruction: 'Reply in Vietnamese. If required information is missing, ask before doing any work that depends on it. Produce a draft only. Do not send, publish, pay or perform external actions.',
    },
} as const;

interface AssistantDraftInput {
    template: Template;
    enteredValues: Record<string, string>;
    coverageValues: Record<string, string>;
    language: HomeSpecLocale;
    originalText: string;
    suggestedAssfPackageId?: string;
    genericFieldLabels?: Record<string, string>;
    sections: readonly (HomeReadableSection & { id?: string })[];
    references?: string;
}

const privateFields = new Set(['sample', 'recipient', 'homeInputReferences']);
const phoneOrId = /(?:^|[^\d])(?:\+84|0)\d(?:[ .-]?\d){8,10}(?!\d)|(?:^|[^\d])(?:\d[ .-]?){11}\d(?!\d)/u;
const privateValue = /\b(?:cccd|cmnd|can cuoc|ho chieu|mat khau|khoa api|so dien thoai|sdt|ho ten|ten khach|ten nhan vien|chu ho|ten hoc vien|muc luong|luong cua|chan doan|di ung|benh an|suc khoe|phone|full name|salary|medical record|api key|password)\s*[:=]|\b(?:luong cua|ho so benh nhan|so can cuoc cua)\b/u;

export function hasPrivateAssistantText(text: string): boolean {
    return phoneOrId.test(text) || privateValue.test(normalizeRequestText(text)) || applyDLPPatterns(text).wasRedacted;
}

export function prepareAssistantDraft(input: AssistantDraftInput): { prompt: string; redacted: boolean } {
    const copy = assistantCopy[input.language];
    let redacted = false;
    function safe(text: string, field?: string) {
        if (text.trim() && ((field && privateFields.has(field)) || hasPrivateAssistantText(text))) {
            redacted = true;
            return copy.omitted;
        }
        return text;
    }
    const clean = (fields: Record<string, string>) =>
        Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, safe(value, field)]));
    const enteredValues = clean(input.enteredValues);
    const coverageValues = clean(input.coverageValues);
    const sections = input.sections.map(section => ({
        label: section.label,
        value: safe(section.value, section.id?.replace(/^(?:field|intake)-/u, '')),
    }));
    const originalText = safe(input.originalText);
    if (input.references?.trim()) redacted = true;
    const spec = prepareHomeSpec(input.template, enteredValues, coverageValues, input.language, originalText, originalText,
        input.suggestedAssfPackageId, input.genericFieldLabels, {
            sections, references: input.references?.trim() ? copy.omitted : undefined,
            authorityInput: { text: input.originalText, details: [...Object.values(input.enteredValues), input.references ?? ''].join('\n') },
        });
    const prompt = [copy.instruction, spec.markdown.trim(), `## ${copy.checkTitle}\n${copy.checks.map(item => `- ${item}`).join('\n')}`].join('\n\n');
    return { prompt, redacted };
}
