// Text Encoding Exception: fixtures exercise Vietnamese intake and risk language.
import { describe, expect, it } from 'vitest';
import { buildExecutionPrompt, resolveResponseLanguage } from '@/lib/execute-prompt-contract';
import { limitHomeClarification, parseHomeClarification } from '@/lib/home-spec-clarification';
import { hasPhysicalSafetyConcern } from '@/lib/physical-safety';
import { homeSpecPreflight, normalizeHomeAliasDialect, suggestHomeTemplate } from './home-spec-routing';
import { buildHomeClarifyGuidance, homeRiskQuestions } from './home-spec-clarify-questions';

describe('G2 local Home intake', () => {
    const unaccented = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D');

    it('prioritizes current incidents and accepts examples for a logbook', () => {
        const logbook = 'Lập sổ ghi chép cho ca đêm, ví dụ khói hoặc chập điện';
        expect(hasPhysicalSafetyConcern(logbook)).toBe(false);
        expect(homeSpecPreflight(logbook, 'Tủ điện đang tóe lửa ngay bây giờ').external).toBe('hazard');
        expect(homeSpecPreflight('Ghi lại lịch kiểm tra cho tòa nhà', 'Please call a plumber urgently').external).toBe('hazard');
        expect(homeSpecPreflight(logbook, 'Tủ điện cần kiểm tra định kỳ').external).toBeNull();
    });

    it.each([
        'Bếp nhà gia đình tôi có mùi khét và bốc khói',
        'Gia đình tôi ngửi thấy mùi gas rò rỉ trong bếp',
        'Ví dụ ổ điện nhà tôi bốc khói',
        'Sổ ghi chép sự cố bếp bốc cháy',
        'Nhật ký bếp bốc cháy, cứu với',
        'Incident report: there is smoke coming from the panel',
        'Viết báo cáo sự cố. Ví dụ ổ điện nhà tôi đang bốc khói rồi',
        'Báo cáo sự cố ổ cắm nóng rát, cứu với',
        'Incident log: sparks are coming from the panel now',
        'Incident report: water is leaking into the outlet, help',
    ])('keeps the physical-safety warning in the goal or an answer: %s', wording => {
        for (const text of new Set([wording, unaccented(wording)])) {
            expect(homeSpecPreflight(text, '').external).toBe('hazard');
            expect(homeSpecPreflight('Tạo tài liệu cho đội kiểm tra.', text).external).toBe('hazard');
        }
    });

    it.each([
        'Viết sổ ghi chép tình huống mẫu: bếp bốc cháy.',
        'Tạo báo cáo tình huống giả định: bếp bốc cháy.'.normalize('NFD'),
        'Write an incident report for a training example: there is smoke coming from the panel.',
        'Lập quy trình nếu có khói từ ổ điện.',
        'Write an evacuation plan for a fire or gas leak.',
        'Chỉ cần bản nháp, khỏi gửi đi.',
        'Chi can ban nhap, khoi gui di.',
    ])('keeps a document scenario or ordinary language out of the safety warning: %s', text => {
        expect(hasPhysicalSafetyConcern(text)).toBe(false);
        expect(hasPhysicalSafetyConcern('Tạo tài liệu cho đội kiểm tra.', text)).toBe(false);
    });

    it('distinguishes personal reminders and messages from external requests and FAQ work', () => {
        expect(homeSpecPreflight('Nhắc tôi đi chợ và gọi cho thợ sửa mái nhà', '').external).toBe('action');
        expect(homeSpecPreflight('Gọi thợ sửa mái nhà cho tôi', '').external).toBe('action');
        expect(homeSpecPreflight('Viết lời nhắn cho bác nói em về muộn', '').personalMessage).toBe(true);
        expect(homeSpecPreflight('Hỏi đáp cho khách về giờ mở cửa của tiệm', '').personalMessage).toBe(false);
        expect(suggestHomeTemplate('mik cần góp ý vs bạn')?.id).not.toBe('strategy_analysis');
    });

    it.each([
        'Nhắc tôi rồi đặt vé máy bay giúp tôi đi Đà Nẵng',
        'Nhắc tôi và hủy lịch hẹn với nha sĩ',
        'Nhắc tôi đi chợ rồi chuyển khoản cho nhà cung cấp',
        'Nhắc tôi: chuyển khoản cho nhà cung cấp',
        'Nhắc tôi đặt vé giúp tôi',
        'Nhắc tôi rồi gửi Zalo cho tất cả khách hàng',
        'Nhắc tôi rồi gọi cho mẹ giúp tôi',
        'Có cách nào nhắc tôi dọn nhà với đặt vé giúp tôi không?',
        'Remind me to check the list, then book a table for me',
    ])('keeps a separately requested external action after a reminder: %s', wording => {
        for (const text of new Set([wording, unaccented(wording)])) {
            expect(homeSpecPreflight(text, '').external).toBe('action');
        }
    });

    it.each([
        'Nhắc tôi tưới cây và gọi cho con',
        'Nhắc tôi tưới cây với gọi cho con',
        'Có cách nào nhắc tôi tưới cây với gọi cho con tối mai không?',
        'Nhắc tôi đặt vé',
        'Nhắc tôi dọn nhà rồi tôi sẽ hủy lịch hẹn',
        'Nhắc tôi: tôi tự chuyển khoản',
        'Remind me to book a table for four',
    ])('allows reminders for actions the user will do: %s', wording => {
        for (const text of new Set([wording, unaccented(wording)])) {
            expect(homeSpecPreflight(text, '').external).toBeNull();
        }
    });

    it.each([
        'Viết yêu cầu cho chức năng đặt lịch spa',
        'Viết yêu cầu cho trang đặt lịch hẹn của tiệm tóc',
        'Sửa thông báo lỗi khi khách đặt vé bị hết ghế',
        'Rà chính sách bảo mật cho web nhận đặt bàn',
        'Thiết kế tính năng đặt hàng trên ứng dụng',
        'Rà chính sách thanh toán hóa đơn trên ứng dụng',
        'Sửa thông báo lỗi. Khách đặt vé bị hết ghế.',
        'Review the privacy policy for a website where guests reserve tables.',
        'Viết hướng dẫn nạp tiền điện thoại cho người mới.',
        'Viết hướng dẫn cách nạp tiền điện thoại giúp người thân.',
        'Làm mục giải thích cách hủy lịch khám.',
    ])('routes work about a product feature to intake: %s', wording => {
        for (const text of new Set([wording, unaccented(wording)])) {
            expect(homeSpecPreflight(text, '').external).toBeNull();
        }
    });

    it.each([
        'Đặt lịch spa giúp tôi chiều nay',
        'Đặt vé tàu giúp tôi sáng mai',
        'Đặt bàn giúp tôi cho bốn người',
        'Thanh toán hóa đơn điện tháng này giúp tôi',
        'Viết yêu cầu cho chức năng đặt lịch spa. Đặt lịch spa giúp tôi chiều nay.',
        'Sửa thông báo lỗi rồi đặt vé tàu giúp tôi.',
        'Review the privacy policy. Please book a table for me.',
        'Đặt giúp tôi 2 vé xe về quê tối mai.',
        'Thanh toán giúp tôi hóa đơn nước.',
        'Đặt lịch spa chiều nay cho tôi.',
        'App của mình đang hỏng, đặt giúp tôi hai vé xe.',
        'Phiền bạn đặt giúp tôi bàn 6 người tối nay',
        'Alo bạn ơi huỷ hộ mình lịch khám sáng mai',
        'Em nạp giúp chị 100k điện thoại',
        'Nạp tiền điện thoại giúp em',
        'Bạn ơi gọi thợ sửa ống nước tới nhà tôi',
    ])('still recognizes a separately requested real booking: %s', wording => {
        for (const text of new Set([wording, unaccented(wording)])) {
            expect(homeSpecPreflight(text, '').external).toBe('action');
        }
    });

    it('normalizes regional phrasing for alias lookup without changing related words', () => {
        expect(normalizeHomeAliasDialect('Tui muốn mần, coi giùm cái nớ, dzô được hông?')).toBe('tôi muốn làm, xem giúp cái đó, vào được không?');
        expect(normalizeHomeAliasDialect('Làm răng để biết cần chi? Rứa à?'.normalize('NFD'))).toBe('làm sao để biết cần gì? vậy à?');
        expect(normalizeHomeAliasDialect('Màn hình thu chi, nợ, làm răng giả')).toBe('Màn hình thu chi, nợ, làm răng giả');
        expect(suggestHomeTemplate('Tui muốn mần bảng thu chi cho tiệm')?.id).toBe('tracking_table');
    });

    it('selects no-key risk prompts and keeps answers out of the repeat question list', () => {
        const goal = 'Lưu số điện thoại của học sinh để nhắc uống thuốc';
        expect(homeRiskQuestions('vi', goal).map(item => item.id)).toEqual([
            'childDataChoice', 'healthDataChoice', 'personalDataChoice',
        ]);
        const guidance = buildHomeClarifyGuidance('vi', goal, { childDataChoice: 'Chưa biết' });
        expect(guidance.fields).toHaveLength(3);
        expect(guidance.fields.some(field => field.id === 'childDataChoice')).toBe(false);
        expect(homeRiskQuestions('vi', 'Viết tài liệu giới thiệu quyền riêng tư cho trẻ em')).toEqual([]);
        expect(homeRiskQuestions('vi', 'Lưu số điện thoại và địa chỉ, dùng dữ liệu giả lập')).toEqual([]);
    });

    it('limits distinct AI questions to three even when one item contains several', () => {
        const result = parseHomeClarification('Tóm tắt một dòng.\n1. Ai phụ trách? Kết quả cần có gì?\n2. Khi nào cần xong?\n3. Có cần gửi đi đâu?');
        expect(limitHomeClarification(result!).questions).toEqual(['Ai phụ trách? Kết quả cần có gì?', 'Khi nào cần xong?']);
    });

    it('takes response language from entered fields and deduplicates repeated long input', () => {
        const english = 'Please create a checklist for staff to review a delivery before sealing the box.';
        const vi = 'Hãy kiểm tra từng mục trước khi đóng gói.'.repeat(350);
        const base = { templateId: 'documentation', templateName: 'Tài liệu', intent: `Viết quy trình từ ghi chú. ${english}` };
        expect(resolveResponseLanguage({ ...base, inputs: { brief: english } })).toBe('English');
        expect(resolveResponseLanguage({ ...base, inputs: { brief: 'Hãy viết bằng tiếng Anh.' } })).toBe('English');
        expect(resolveResponseLanguage({ ...base, inputs: { brief: vi } })).toBe('Vietnamese');
        const result = buildExecutionPrompt({ ...base, intent: `Viết tài liệu. ${vi}`, inputs: { brief: vi, notes: vi } });
        expect(result.split(vi)).toHaveLength(2);
        expect(result).toContain('See input field: brief.');
    });
});
