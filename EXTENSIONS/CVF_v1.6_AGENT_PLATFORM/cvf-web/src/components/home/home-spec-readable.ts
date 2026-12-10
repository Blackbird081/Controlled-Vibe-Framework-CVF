// Text Encoding Exception: Vietnamese user-facing copy shared by the Home preview and the downloaded file.
import type { HomeSpecLocale } from '@/lib/home-spec-jev-catalog';

/** Strings shown in the on-screen preview; the downloaded file reuses them so the two cannot disagree. */
export const homeSpecPreviewCopy = {
    vi: {
        outcome: 'Loại kết quả', description: 'Mô tả công việc', clarification: 'Thông tin làm rõ',
        fromUserContext: 'Lấy từ phần bạn mô tả (chưa nhập riêng)',
        howTo: 'Cách dùng tệp này',
        provided: 'Đã có', userWillSupply: 'Người dùng sẽ bổ sung', openQuestions: 'Câu hỏi mở',
        noMaterials: 'Chưa ghi tệp, mẫu hay đường dẫn sẽ gửi thêm.',
        nothingOpen: 'Chưa thấy chi tiết nào cần hỏi thêm theo mẫu này.',
        checkOpen: 'Trợ lý sẽ xác định chi tiết nào còn cần làm rõ trước khi làm phần phụ thuộc.',
    },
    en: {
        outcome: 'Outcome', description: 'Work description', clarification: 'Clarification',
        fromUserContext: 'Taken from the description you entered',
        howTo: 'How to use this file',
        provided: 'Provided', userWillSupply: 'User will supply', openQuestions: 'Open questions',
        noMaterials: 'No files, examples or links listed for later.',
        nothingOpen: 'This template has no unanswered details flagged.',
        checkOpen: 'These details will be clarified before any work that depends on them.',
    },
} as const;

const downloadCopy = {
    vi: {
        title: 'Bản mô tả yêu cầu của bạn (để bạn kiểm tra)',
        howToText: 'Phần này tóm tắt bằng tiếng Việt những gì bạn đã nêu, để bạn kiểm tra trước khi giao. Phần bên dưới đường kẻ được viết bằng tiếng Anh cho trợ lý AI sẽ thực hiện công việc. Hãy gửi nguyên tệp cho trợ lý đó.',
        divider: 'PHẦN DƯỚI ĐÂY VIẾT BẰNG TIẾNG ANH CHO TRỢ LÝ AI THỰC HIỆN CÔNG VIỆC',
        outsideTitle: 'Phần chưa làm trong bản đầu',
        outsideText: 'Nếu việc của bạn có phần gửi tin, gửi thư, đăng lên mạng, kết nối tài khoản, dùng dữ liệu thật hoặc xoá, sửa tệp có sẵn, bản đầu sẽ chưa làm phần đó. Bản đầu chỉ làm phần chạy trên máy của bạn, không gửi hay kết nối gì ra ngoài. Trợ lý sẽ nói rõ phần nào chưa làm và hỏi bạn muốn xử lý thế nào.',
    },
    en: {
        title: 'Your specification (for you to check)',
        howToText: 'This part summarizes what you provided so you can check it before handing the file over. The part below the divider is the technical version for the AI assistant that will do the work. Send the whole file to that assistant.',
        divider: 'THE PART BELOW IS WRITTEN FOR THE AI ASSISTANT THAT WILL DO THE WORK',
        outsideTitle: 'Left out of the first version',
        outsideText: 'If your request includes sending messages or email, publishing, connecting an account, using real personal data, or deleting or changing existing files, the first version leaves that part out. It only does the part that runs on your own device and sends or connects nothing. The assistant will say which part was left out and ask how you want it handled.',
    },
} as const;

export type HomeReadableSection = { label: string; value: string };

/** Why the first local preview is withheld; the same categories drive the agent rule and the user-facing note below. */
export type HomeNoPreviewCause =
    | 'hazard' | 'action' | 'cue' | 'sensitive'
    | 'outsideAction' | 'critical' | 'elevated' | 'explicitLevel' | 'riskTerms'
    | 'floor' | 'notGeneral' | 'notLowRisk';

export type HomeNoPreviewNotice = { title: string; text: string };

const noPreviewNoticeCopy = {
    vi: {
        title: 'Trước khi làm bản xem thử',
        lead: 'Trợ lý sẽ hỏi lại bạn trước khi làm, vì',
        causes: {
            hazard: 'trong mô tả có nhắc đến một nguy cơ về an toàn. Bạn cần xác nhận trước khi tiếp tục.',
            action: 'yêu cầu nghe như nhờ đặt hàng, đặt chỗ, thanh toán hoặc gửi gì đó cho người khác. Phần đó cần bạn xác nhận.',
            cue: 'yêu cầu có phần đăng lên mạng, chia sẻ, gửi tin, tự động thông báo hoặc dùng mã truy cập để kết nối với dịch vụ khác. Phần đó cần bạn xác nhận.',
            sensitive: 'yêu cầu có nhắc đến thông tin cá nhân, mật khẩu hoặc dữ liệu nhạy cảm. Phần đó cần bạn xác nhận.',
            outsideAction: 'yêu cầu có phần gửi tin nhắn, thông báo hoặc email cho người khác, hoặc xoá dữ liệu. Phần đó cần bạn xác nhận.',
            critical: 'yêu cầu có nhắc đến việc chạy thật trên mạng, bảo mật hoặc điều nguy hiểm. Phần đó cần bạn xác nhận.',
            elevated: 'yêu cầu có nhắc đến cơ sở dữ liệu hoặc kết nối với phần mềm khác. Phần đó cần bạn xác nhận.',
            explicitLevel: 'trong yêu cầu có ghi một mức rủi ro cao. Bạn cần xác nhận trước khi làm.',
            riskTerms: 'yêu cầu có từ ngữ cho thấy việc này cần cẩn thận hơn. Bạn cần xác nhận trước khi làm.',
            floor: 'loại kết quả bạn chọn cần được xem kỹ hơn trước khi làm. Bạn cần xác nhận trước khi làm.',
            notGeneral: 'đây không phải một yêu cầu nhỏ, đơn giản nên cần hỏi thêm cho đủ thông tin.',
            notLowRisk: 'yêu cầu này cần được xem kỹ hơn một yêu cầu nhỏ, đơn giản. Bạn cần xác nhận trước khi làm.',
        },
    },
    en: {
        title: 'Before the first preview',
        lead: 'The assistant will check with you before building anything, because',
        causes: {
            hazard: 'the description mentions a safety hazard. You need to confirm before it goes on.',
            action: 'the request sounds like asking to order, book, pay or send something to someone. That part needs your confirmation.',
            cue: 'the request includes posting online, sharing, sending messages, automatic notifications or using an access key. That part needs your confirmation.',
            sensitive: 'the request mentions personal information, passwords or sensitive data. That part needs your confirmation.',
            outsideAction: 'the request includes sending a message, notification or email to someone else, or deleting data. That part needs your confirmation.',
            critical: 'the request mentions going live online, security or something dangerous. That part needs your confirmation.',
            elevated: 'the request mentions a database or a connection to other software. That part needs your confirmation.',
            explicitLevel: 'the request names a high risk level. You need to confirm before it is built.',
            riskTerms: 'the request uses words that suggest it needs more care. You need to confirm before it is built.',
            floor: 'the kind of result you chose needs a closer look before it is built. You need to confirm before it is built.',
            notGeneral: 'this is not a small, simple request, so more details are needed first.',
            notLowRisk: 'this request needs a closer look than a small, simple one. You need to confirm before it is built.',
        },
    },
} as const;

/** Plain-language note, in the user's language, for why no first preview is built; fixed wording, never user text. */
export function homeNoPreviewNotice(language: HomeSpecLocale, cause: HomeNoPreviewCause): HomeNoPreviewNotice {
    const copy = noPreviewNoticeCopy[language];
    return { title: copy.title, text: `${copy.lead} ${copy.causes[cause]}` };
}

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

const requestLabels: ReadonlySet<string> = new Set(Object.values(homeSpecPreviewCopy).flatMap(copy => [copy.description, copy.clarification]));

/**
 * State the request once: a later section whose value only repeats the work description or the clarification
 * (ignoring spacing) is dropped. Two other answers that happen to share a value (for example "Không có") both stay.
 * Values listed in `keep` are placeholders that carry their own label, so they are never dropped.
 */
export function dedupeHomeReadableSections<T extends HomeReadableSection>(sections: readonly T[], keep: readonly string[] = []): T[] {
    const requestValues = new Set<string>();
    return sections.filter(section => {
        const key = collapse(section.value);
        if (!key || keep.includes(section.value)) return true;
        if (requestLabels.has(section.label)) {
            if (requestValues.has(key)) return false;
            requestValues.add(key);
            return true;
        }
        return !requestValues.has(key);
    });
}

export function buildHomeReadableSection(
    language: HomeSpecLocale,
    sections: readonly HomeReadableSection[],
    references: string | undefined,
    openQuestions: readonly string[],
    outsidePart = false,
    noPreviewNotice?: HomeNoPreviewNotice,
): string {
    const t = homeSpecPreviewCopy[language];
    const d = downloadCopy[language];
    return [
        `# ${d.title}`,
        `## ${t.provided}`,
        ...dedupeHomeReadableSections(sections, [t.fromUserContext]).map(section => `**${section.label}**\n\n${section.value}`),
        `## ${t.userWillSupply}`,
        references?.trim() ? references : t.noMaterials,
        `## ${t.openQuestions}`,
        openQuestions.length ? t.checkOpen : t.nothingOpen,
        ...(openQuestions.length ? [openQuestions.map(question => `- ${question}`).join('\n')] : []),
        ...(outsidePart ? [`## ${d.outsideTitle}`, d.outsideText] : []),
        ...(noPreviewNotice ? [`## ${noPreviewNotice.title}`, noPreviewNotice.text] : []),
        `## ${t.howTo}`,
        d.howToText,
        `---\n\n**${d.divider}**`,
    ].join('\n\n') + '\n\n';
}

export const HOME_TEXT_LIMIT = 3000;

const groupThousands = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Same grouping in both languages, for example "1 054 / 3 000". */
export function formatHomeCharacterCount(length: number): string {
    return `${groupThousands(length)} / ${groupThousands(HOME_TEXT_LIMIT)}`;
}
