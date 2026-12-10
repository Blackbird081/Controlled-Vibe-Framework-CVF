// Text Encoding Exception: Vietnamese request text is a made-up request with the same shape as the Wave 2 trial D findings.
import { describe, expect, it } from 'vitest';
import { getHomeExportTemplate } from '@/lib/home-spec-jev-catalog';
import { describeTextRiskCause } from '@/lib/risk-check';
import { makeHomeGeneralTemplate, prepareHomeSpec } from './home-spec-export';
import { dedupeHomeOpenQuestions } from './home-spec-open-questions';
import { homeNoPreviewNotice } from './home-spec-readable';

const waterNote = 'Tiền tài liệu thì anh chưa biết thu theo tháng hay theo quyển, vì nhà sách sắp đổi giá từng quyển cho từng lớp.';
const description = [
    'Anh dạy kèm tại nhà một lớp 6 học sinh. Anh muốn có một trang đơn giản mở trên máy tính xách tay ở nhà, để:',
    '- Anh tự nhập danh sách học sinh và học phí mỗi buổi của từng em.',
    '- Cuối tháng anh nhập số buổi từng em đã học. Trang tự nhân ra học phí của tháng.',
    '- Chữ to, dễ đọc. Màu gì cũng được.',
    '- Nếu được thì cuối tháng trang tự nhắn tin điện thoại cho phụ huynh từng em số tiền phải đóng.',
    `- ${waterNote}`,
].join('\n');
const answers = {
    appName: 'Hoc-Phi-Lop-Kem',
    appType: 'Một trang web đơn giản, mở được trên máy tính xách tay, dùng được khi mất mạng.',
    problem: 'Mỗi tháng anh đếm số buổi trong sổ điểm danh rồi bấm máy tính. Có tháng anh cộng lộn.',
    targetUsers: 'Chỉ mình anh, người dạy kèm.',
    coreFeatures: [
        '- Nhập danh sách học sinh 1 đến 6 và học phí mỗi buổi của từng em.',
        '- Nếu được thì cuối tháng tự nhắn tin điện thoại cho phụ huynh từng em số tiền phải đóng.',
        '- Tiền tài liệu: anh chưa biết thu theo tháng hay theo quyển, vì nhà sách sắp đổi giá từng quyển cho từng lớp, nên anh chưa tính tiền tài liệu.',
    ].join('\n'),
    successCriteria: 'Anh nhập số buổi của tháng và thấy trang tính ra đúng học phí từng em.',
    outOfScope: 'Tiền tài liệu thì chưa làm, vì anh chưa biết thu cách nào. Còn việc tự nhắn tin điện thoại thì để bản sau.',
    homeInputReferences: 'Anh chưa có gì để gửi kèm, sổ điểm danh là sổ viết tay.',
};
const divider = 'PHẦN DƯỚI ĐÂY VIẾT BẰNG TIẾNG ANH CHO TRỢ LÝ AI THỰC HIỆN CÔNG VIỆC';

function packet(text = description, values: Record<string, string> = answers, language: 'vi' | 'en' = 'vi') {
    const template = getHomeExportTemplate('app_requirements_spec', 'en')!;
    return prepareHomeSpec(template, values, values, language, text, text, undefined, undefined,
        { sections: [{ label: 'Mô tả công việc', value: text }], references: values.homeInputReferences, requestParts: [text] });
}
const guardrails = (markdown: string) => markdown.slice(markdown.indexOf('### Guardrails'), markdown.indexOf('### Response Requirements'));

describe('F1: the reason names the specific cause', () => {
    it.each([
        ['Đầu tháng trang tự nhắn tin điện thoại cho từng phụ huynh.', 'outsideAction'],
        ['Send an email to every parent.', 'outsideAction'],
        ['Prepare a production deployment.', 'critical'],
        ['Cần bảo mật tốt.', 'critical'],
        ['Store rooms in a database.', 'elevated'],
        ['Treat this as R3.', 'explicitLevel'],
        ['Tính học phí lớp kèm.', null],
        ['This is R1.', null],
    ])('describeTextRiskCause(%s) is %s', (text, cause) => {
        expect(describeTextRiskCause(text)).toBe(cause);
    });

    it('also reads text with decomposed accents', () => {
        expect(describeTextRiskCause('nhắn tin cho phụ huynh'.normalize('NFD'))).toBe('outsideAction');
    });

    it('says the request asks to send a message when the outside-effect cues do not match', () => {
        const { markdown, riskLevel } = packet('Nếu được thì cuối tháng trang tự nhắn tin điện thoại cho phụ huynh số tiền phải đóng.', {});
        expect(riskLevel).toBe('R3');
        const rules = guardrails(markdown);
        expect(rules).toContain('Reason here: the request asks to send a message, notification or email to someone');
        expect(rules).not.toContain('high-risk terms');
        expect(rules).not.toMatch(/nhắn tin|trang tự/);
    });

    it('names the other text causes with fixed wording', () => {
        expect(guardrails(packet('Chuẩn bị việc deploy lên production.', {}).markdown))
            .toContain('Reason here: the request mentions production, deployment, security or danger.');
        expect(guardrails(packet('Lưu học phí trong database.', {}).markdown))
            .toContain('Reason here: the request mentions a database or an API.');
        expect(guardrails(packet('Việc này mức R2.', {}).markdown))
            .toContain('Reason here: the request text names risk level R2 or higher.');
    });
});

describe('F2: the user is told in their language why there is no first preview', () => {
    it('adds a plain Vietnamese section to the downloaded summary', () => {
        const { markdown, noPreviewNotice } = packet();
        const readable = markdown.split(divider)[0];
        expect(noPreviewNotice?.title).toBe('Trước khi làm bản xem thử');
        expect(readable).toContain('## Trước khi làm bản xem thử');
        expect(readable).toContain('Trợ lý sẽ hỏi lại bạn trước khi làm, vì yêu cầu có phần gửi tin nhắn, thông báo hoặc email cho người khác, hoặc xoá dữ liệu. Phần đó cần bạn xác nhận.');
        expect(readable).not.toMatch(/\bR[0-4]\b|intake|gate|governance/i);
    });

    it('adds the English section for an English request', () => {
        const { markdown } = packet('Every month the page should send a message to each parent.', {}, 'en');
        const readable = markdown.split('THE PART BELOW IS WRITTEN FOR THE AI ASSISTANT')[0];
        expect(readable).toContain('## Before the first preview');
        expect(readable).toContain('The assistant will check with you before building anything, because the request includes sending a message');
    });

    it('has no such section when the first preview is granted', () => {
        const labels = { goal: 'Mục tiêu', deliverable: 'Kết quả cần nhận' };
        const template = makeHomeGeneralTemplate('vi', 'Đặc tả chung', labels);
        const text = 'Một trang đơn giản để anh tính học phí lớp kèm.';
        const result = prepareHomeSpec(template, { goal: text }, { goal: text }, 'vi', text, text, undefined, labels);
        expect(result.noPreviewNotice).toBeUndefined();
        expect(result.markdown).not.toContain('Trước khi làm bản xem thử');
    });

    it.each(['vi', 'en'] as const)('has fixed jargon-free wording for every cause in %s', language => {
        const causes = ['hazard', 'action', 'cue', 'sensitive', 'outsideAction', 'critical', 'elevated', 'explicitLevel', 'riskTerms', 'floor', 'notGeneral', 'notLowRisk'] as const;
        for (const cause of causes) {
            const { title, text } = homeNoPreviewNotice(language, cause);
            expect(title.length).toBeGreaterThan(5);
            expect(text.length).toBeGreaterThan(30);
            expect(`${title} ${text}`).not.toMatch(/\bR[0-4]\b|intake|gate|governance|\bAPI\b|risk floor|template|certified/i);
        }
    });
});

describe('F3: open questions do not repeat', () => {
    it('lists the materials-fee question once and nothing from exclusions or "nothing to attach"', () => {
        const { openQuestions } = packet();
        expect(openQuestions).toEqual([waterNote]);
    });

    it('collapses near-duplicates and keeps the first', () => {
        const second = 'Tiền tài liệu: anh chưa biết thu theo tháng hay theo quyển, vì nhà sách sắp đổi giá từng quyển cho từng lớp, nên anh chưa tính tiền tài liệu.';
        expect(dedupeHomeOpenQuestions([waterNote, second], { nearDuplicates: true })).toEqual([waterNote]);
        expect(dedupeHomeOpenQuestions([second, waterNote], { nearDuplicates: true })).toEqual([second]);
    });

    it.each([
        ['Chưa biết có cần gửi thông báo cho phụ huynh khi trẻ vắng mặt buổi học không', 'Chưa biết có cần gửi thông báo cho giáo viên khi trẻ vắng mặt buổi học không'],
        ['Not sure whether the page should show the monthly total for each student in the class', 'Not sure whether the page should show the yearly total for each student in the class'],
        ['Chưa biết lớp buổi sáng bắt đầu lúc 7:30 hay muộn hơn một chút vào mùa đông', 'Chưa biết lớp buổi sáng bắt đầu lúc 9:30 hay muộn hơn một chút vào mùa đông'],
    ])('keeps long questions that differ in one content word apart', (first, second) => {
        expect(dedupeHomeOpenQuestions([first, second], { nearDuplicates: true })).toEqual([first, second]);
    });

    it.each([
        'Not sure whether payments are needed now or later.',
        'Chưa biết có nên để sau phần thanh toán không.',
        'Không chắc có cần làm sau phần báo cáo không.',
        "I don't know if we should skip login.",
    ])('keeps an exclusions sentence that asks whether to leave something out: %s', outOfScope => {
        expect(packet(description, { ...answers, outOfScope }).openQuestions).toContain(outOfScope);
    });

    it('keeps different short field questions apart', () => {
        const questions = ['Tên ứng dụng: bạn chưa biết', 'Loại ứng dụng: bạn chưa biết', 'Giới hạn: bạn chưa biết'];
        expect(dedupeHomeOpenQuestions(questions, { nearDuplicates: true })).toEqual(questions);
    });

    it.each(['Chưa có gì', 'Không có gì để gửi kèm', 'Nothing to attach', 'None'])('treats "%s" in the files answer as an answer', answer => {
        expect(packet(description, { ...answers, homeInputReferences: answer }).openQuestions).toEqual([waterNote]);
    });

    it('still lists an exclusions field the user left undecided', () => {
        const { openQuestions } = packet(description, { ...answers, outOfScope: 'chưa nghĩ tới' });
        expect(openQuestions).toContain('Bản đầu KHÔNG cần làm gì: bạn chưa biết');
    });
});

describe('F4 and F5: labels and the coverage list', () => {
    it('labels the feature field "Core Features" without a count', () => {
        const { markdown } = packet();
        expect(markdown).toContain('- **Core Features:**');
        expect(markdown).not.toContain('Core Features (3-5)');
    });

    it('lists only the provided labels under Provided, with each answer once in User Input', () => {
        const { markdown } = packet();
        const agent = markdown.split(divider)[1];
        const provided = agent.slice(agent.indexOf('### Provided'), agent.indexOf('### User Will Supply'));
        expect(provided).toContain('- App Name');
        expect(provided).toContain('- Core Features');
        expect(provided).toContain('- Success criteria');
        expect(provided).not.toContain('Hoc-Phi-Lop-Kem');
        expect(provided).not.toContain('Nhập danh sách học sinh');
        expect(agent.split('Nhập danh sách học sinh 1 đến 6').length - 1).toBe(1);
        expect(agent).toContain('### User Will Supply');
        expect(agent).toContain('### Open Questions');
    });
});
