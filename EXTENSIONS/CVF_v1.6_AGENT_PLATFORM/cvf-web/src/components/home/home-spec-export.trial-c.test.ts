// Text Encoding Exception: Vietnamese request text reproduces the Wave 2 trial C counter-page request.
import { describe, expect, it } from 'vitest';
import { makeHomeGeneralTemplate, prepareHomeSpec } from './home-spec-export';

const labels = {
    goal: 'Mục tiêu', context: 'Bối cảnh', deliverable: 'Kết quả cần nhận', constraints: 'Giới hạn',
    successCriteria: 'Thế nào thì coi là xong?', outOfScope: 'Bản đầu KHÔNG cần làm gì?',
};
// Trial C (2026-12-09): a local counter page whose packet was rated R3 with a generic reason, repeated the multi-line
// description, rendered "- - ..." for a bulleted uncertainty and listed "no files yet" as an open question.
const need = [
    'Ở quầy, chị đang ghi đơn ra giấy rồi bấm máy tính cầm tay. Chị muốn có một trang đơn giản để:',
    '- Chị tự nhập danh sách món và giá, sửa giá được.',
    '- Khách gọi món nào thì bấm món đó. Bấm lộn thì bớt được. Trang tự cộng tổng tiền.',
    '- Chị chưa biết có cần chia size M và L hay không, vì tiệm đang tính bỏ size.',
].join('\n');
const extra = 'Chị và bạn làm thêm dùng ở quầy, trên máy tính bảng.';

function packet(values: Record<string, string>, goal = need, parts: string[] | undefined = [need, extra]) {
    const template = makeHomeGeneralTemplate('vi', 'Bản mô tả yêu cầu chung', labels);
    const entered = { goal, context: extra, ...values };
    const text = `${goal}\n${extra}`;
    return prepareHomeSpec(template, entered, entered, 'vi', text, text, undefined, labels,
        { sections: [{ label: 'Mô tả công việc', value: goal }], references: values.homeInputReferences, requestParts: parts });
}

const guardrails = (markdown: string) => markdown.slice(markdown.indexOf('### Guardrails'), markdown.indexOf('### Response Requirements'));

describe('Home packet reason, open questions and repeats (trial C)', () => {
    it('names why no first preview is granted, in fixed wording without copying user text into the rules', () => {
        const { markdown, riskLevel } = packet({ outOfScope: 'Không cần đưa dữ liệu lên mạng, không cần tạo tài khoản.' });
        expect(riskLevel).toBe('R3');
        const rules = guardrails(markdown);
        expect(rules).toContain('First local preview is NOT granted');
        expect(rules).toMatch(/ {2}- Reason here: the request wording reads as an outside (?:action|effect)/);
        expect(rules).not.toMatch(/dua du lieu|đưa dữ liệu|goi mon|gọi món/);
    });

    it('keeps the rules intact when the request contains replacement patterns such as $\' or $&', () => {
        const goal = "Làm trang bán hàng, gửi giá $' và $& qua zalo cho khách";
        const { markdown } = packet({}, goal, [goal]);
        expect(markdown.split('### Response Requirements').length - 1).toBe(1);
        expect(guardrails(markdown)).toContain('- Reason here:');
    });

    it('renders a bulleted uncertainty once and keeps "no files yet" out of open questions', () => {
        const { markdown, openQuestions } = packet({ homeInputReferences: 'Chị chưa có tệp, mẫu hay đường dẫn nào.' });
        expect(openQuestions).toContain('Chị chưa biết có cần chia size M và L hay không, vì tiệm đang tính bỏ size.');
        expect(openQuestions.some(question => question.includes('chưa có tệp'))).toBe(false);
        expect(markdown).not.toMatch(/^- - /m);
    });

    it('still lists a real uncertainty in the files answer', () => {
        const { openQuestions } = packet({ homeInputReferences: 'Có file Excel giá món nhưng chưa biết cột nào là giá bán.' });
        expect(openQuestions).toContain('Có file Excel giá món nhưng chưa biết cột nào là giá bán.');
    });

    it('keeps a real uncertainty that follows "none yet" in the files answer', () => {
        const { openQuestions } = packet({ homeInputReferences: 'Chưa có tệp mẫu nhưng chưa biết nên dùng định dạng nào.' });
        expect(openQuestions).toContain('Chưa có tệp mẫu nhưng chưa biết nên dùng định dạng nào.');
    });

    it('never points a short answer at Task because a short request part has the same text', () => {
        const template = makeHomeGeneralTemplate('vi', 'Bản mô tả yêu cầu chung', labels);
        const entered = { goal: need, context: 'Không', constraints: 'Không' };
        const text = `${need}\nKhông`;
        const { markdown } = prepareHomeSpec(template, entered, entered, 'vi', text, text, undefined, labels,
            { sections: [{ label: 'Mô tả công việc', value: need }], requestParts: [need, 'Không'] });
        expect(markdown.slice(markdown.indexOf('## 📝'))).not.toMatch(/(?:Giới hạn|Bối cảnh|Constraints|Context):?\*?\*?:? see Task/);
    });

    it('reads a bulleted "not known" answer as that field being undecided', () => {
        const { openQuestions } = packet({ constraints: '- Chưa biết\n- Không cần in hóa đơn' });
        expect(openQuestions).toContain('Giới hạn: bạn chưa biết');
        expect(openQuestions).not.toContain('Chưa biết');
    });

    it('states the multi-line description once in the agent part', () => {
        const { markdown } = packet({});
        const agent = markdown.slice(markdown.indexOf('## 📝'));
        expect(agent.split('Chị tự nhập danh sách món và giá').length - 1).toBe(1);
    });

    it('keeps an answer made of a few short request lines instead of pointing it at Task', () => {
        const goal = 'Làm trang ghi đơn ở quầy:\n- Màu xanh lá\n- Chữ to dễ đọc\n- Không cần in';
        const { markdown } = packet({ constraints: '- Chữ to dễ đọc\n- Không cần in' }, goal, [goal]);
        const agent = markdown.slice(markdown.indexOf('## 📝'));
        expect(agent).not.toMatch(/Giới hạn:?\*?\*?:? see Task|Constraints:?\*?\*?:? see Task/);
    });
});
