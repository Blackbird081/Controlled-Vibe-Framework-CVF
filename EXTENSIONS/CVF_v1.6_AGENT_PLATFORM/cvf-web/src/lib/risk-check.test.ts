/**
 * @vitest-environment jsdom
 * Text Encoding Exception: Vietnamese risk phrases are test inputs.
 */
import { describe, it, expect } from 'vitest';
import { evaluateEnforcement } from './enforcement';
import { normalizeRiskLevel, inferRiskLevelFromText, evaluateRiskGate, matchesSensitiveApprovalContent } from './risk-check';

describe('risk-check', () => {
    it('keeps the higher content risk when the requested risk is R0', () => {
        const result = evaluateEnforcement({
            mode: 'governance',
            content: 'Prepare a production deployment.',
            budgetOk: true,
            cvfRiskLevel: 'R0',
        });
        expect(result.riskGate?.riskLevel).toBe('R3');
        expect(result.status).toBe('NEEDS_APPROVAL');
    });

    describe('normalizeRiskLevel', () => {
        it('returns R3 for undefined/null', () => {
            expect(normalizeRiskLevel(undefined)).toBe('R3');
            expect(normalizeRiskLevel(null)).toBe('R3');
        });

        it('returns R3 for empty string', () => {
            expect(normalizeRiskLevel('')).toBe('R3');
        });

        it('normalizes standard Rx strings', () => {
            expect(normalizeRiskLevel('R0')).toBe('R0');
            expect(normalizeRiskLevel('R1')).toBe('R1');
            expect(normalizeRiskLevel('R2')).toBe('R2');
            expect(normalizeRiskLevel('R3')).toBe('R3');
            expect(normalizeRiskLevel('R4')).toBe('R4');
        });

        it('normalizes with spaces and case variations', () => {
            expect(normalizeRiskLevel('r 2')).toBe('R2');
            expect(normalizeRiskLevel('  R 3  ')).toBe('R3');
            expect(normalizeRiskLevel('r0')).toBe('R0');
        });

        it('returns R3 for invalid input', () => {
            expect(normalizeRiskLevel('R5')).toBe('R3');
            expect(normalizeRiskLevel('exampleR0')).toBe('R3');
            expect(normalizeRiskLevel('abc')).toBe('R3');
        });
    });

    describe('inferRiskLevelFromText', () => {
        it('returns null for empty input', () => {
            expect(inferRiskLevelFromText('')).toBe(null);
        });

        it('matches "Risk Level: Rx"', () => {
            expect(inferRiskLevelFromText('This has Risk Level: R3 in it')).toBe('R3');
        });

        it('matches "risk: Rx"', () => {
            expect(inferRiskLevelFromText('risk: R2')).toBe('R2');
        });

        it('matches standalone R0-R4', () => {
            expect(inferRiskLevelFromText('Classified as R4 threat')).toBe('R4');
        });

        it('returns null when no risk pattern found', () => {
            expect(inferRiskLevelFromText('This is a simple message with no risk')).toBe(null);
        });

        it('uses the highest signal regardless of where it appears', () => {
            expect(inferRiskLevelFromText('R0 intake label; risk: R2; production deployment')).toBe('R3');
            expect(inferRiskLevelFromText('R0 intake label; R4 marked operation')).toBe('R4');
        });

        it('treats Vietnamese delete-data and send-email requests like their English counterparts', () => {
            expect(inferRiskLevelFromText('Delete all customer records')).toBe('R3');
            expect(inferRiskLevelFromText('Xóa dữ liệu khách hàng cũ')).toBe('R3');
            expect(inferRiskLevelFromText('Xoá hết hồ sơ học sinh năm ngoái')).toBe('R3');
            expect(inferRiskLevelFromText('Send emails to every parent')).toBe('R3');
            expect(inferRiskLevelFromText('Gửi email nhắc lịch cho khách')).toBe('R3');
            expect(inferRiskLevelFromText('Tự động gửi thông báo cho phụ huynh')).toBe('R3');
        });

        it('matches decomposed Vietnamese input the same as precomposed input', () => {
            for (const phrase of ['Xóa dữ liệu khách hàng', 'Xoá dữ liệu khách hàng', 'Gửi email cho khách', 'nguy hiểm', 'bảo mật']) {
                expect(inferRiskLevelFromText(phrase.normalize('NFD'))).toBe('R3');
            }
            expect(matchesSensitiveApprovalContent('Xem hồ sơ khách hàng'.normalize('NFD'))).toBe(true);
        });

        it('does not interpret ordinary emphasis as a risk signal', () => {
            expect(inferRiskLevelFromText('Trang này rất quan trọng'.normalize('NFD'))).toBeNull();
            expect(inferRiskLevelFromText('This is important', { fallback: 'R3' })).toBe('R3');
            expect(inferRiskLevelFromText('Important production deployment')).toBe('R3');
        });

        it('lets Home leave outside actions out without lowering other critical terms', () => {
            for (const phrase of ['Xoá dữ liệu khách hàng cũ', 'Gửi email nhắc lịch cho khách', 'Send emails to every parent', 'Delete all customer records']) {
                expect(inferRiskLevelFromText(phrase, { outsideActionsLeftOut: true, fallback: 'R1' })).toBe('R1');
            }
            expect(inferRiskLevelFromText('Gửi email về lỗi bảo mật', { outsideActionsLeftOut: true })).toBe('R3');
            expect(inferRiskLevelFromText('Send emails before the production deployment', { outsideActionsLeftOut: true })).toBe('R3');
        });

        it('does not raise ordinary Vietnamese requests or words that only contain a cue syllable', () => {
            expect(inferRiskLevelFromText('Làm trang giới thiệu tiệm bánh')).toBe(null);
            expect(inferRiskLevelFromText('Ngửi mùi email cũ')).toBe(null);
            expect(inferRiskLevelFromText('Xóa nút thừa trên trang')).toBe(null);
            expect(inferRiskLevelFromText('Gửi lời chào')).toBe(null);
            expect(inferRiskLevelFromText('Trang có nút gửi, hiển thị thông báo lỗi')).toBe(null);
            expect(inferRiskLevelFromText('Form liên hệ: gửi tin, hiện thông báo thành công')).toBe(null);
        });
    });

    describe('evaluateRiskGate', () => {
        it('blocks R4 in any mode', () => {
            const r1 = evaluateRiskGate('R4', 'simple');
            expect(r1.status).toBe('BLOCK');
            const r2 = evaluateRiskGate('R4', 'governance');
            expect(r2.status).toBe('BLOCK');
            const r3 = evaluateRiskGate('R4', 'full');
            expect(r3.status).toBe('BLOCK');
            expect(evaluateRiskGate('R4', 'full', 'FREEZE').status).toBe('BLOCK');
        });

        it('blocks R2+ in simple mode', () => {
            expect(evaluateRiskGate('R2', 'simple').status).toBe('BLOCK');
            expect(evaluateRiskGate('R3', 'simple').status).toBe('BLOCK');
        });

        it('requires approval for R3 in governance mode', () => {
            const res = evaluateRiskGate('R3', 'governance');
            expect(res.status).toBe('NEEDS_APPROVAL');
            expect(res.reason).toContain('human approval');
        });

        it('requires approval for R3 in full mode', () => {
            const res = evaluateRiskGate('R3', 'full');
            expect(res.status).toBe('NEEDS_APPROVAL');
        });

        it('allows R0 and R1 in all modes', () => {
            for (const mode of ['simple', 'governance', 'full'] as const) {
                expect(evaluateRiskGate('R0', mode).status).toBe('ALLOW');
                expect(evaluateRiskGate('R1', mode).status).toBe('ALLOW');
            }
        });

        it('allows R2 in governance and full modes', () => {
            expect(evaluateRiskGate('R2', 'governance').status).toBe('ALLOW');
            expect(evaluateRiskGate('R2', 'full').status).toBe('ALLOW');
        });

        it('returns correct riskLevel in result', () => {
            const res = evaluateRiskGate('R2', 'governance');
            expect(res.riskLevel).toBe('R2');
        });

        it('normalizes null/undefined input to R3', () => {
            expect(evaluateRiskGate(null, 'simple').riskLevel).toBe('R3');
            expect(evaluateRiskGate(undefined, 'simple').riskLevel).toBe('R3');
        });
    });
});
