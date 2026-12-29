// Text Encoding Exception: Vietnamese user input exercises the localized prompt paths.
import { describe, expect, it } from 'vitest';
import { generateSpec } from '@/components/SpecExport';
import { CVF_FACTUAL_SAFETY_INSTRUCTION, CVF_SYSTEM_PROMPT } from '@/lib/ai/types';
import { buildExecutionPrompt } from './execute-prompt-contract';
import { getCVFSystemPrompt } from './cvf-system-prompt';
import { generateIntent, getTemplateById } from '@/lib/templates';
import { OPEN_QUESTIONS_HEADING, shortenHandoff } from './open-questions';
import { buildIntakeWorkingBrief } from './spec-export-english-working-brief';

const INPUTS = {
  en: { errorSymptom: 'Clicking Save leaves the page blank', stepsToReproduce: 'Enter a negative number, click Save', whenItStarted: 'After adding Notes' },
  vi: { errorSymptom: 'Bấm Lưu thì màn hình trắng', stepsToReproduce: 'Nhập số âm rồi bấm Lưu', whenItStarted: 'Sau khi thêm cột Ghi chú' },
};
const CLAIMS_DONE = /How I Fixed|I fixed|Test Results|test case results|\| Result \|/i;

describe('bug report form states what was really done', () => {
  const template = getTemplateById('non_coder_debug')!;

  for (const lang of ['en', 'vi'] as const) {
    const execute = buildExecutionPrompt({
      templateId: template.id, templateName: template.name,
      intent: generateIntent(template, INPUTS[lang]), inputs: INPUTS[lang],
    });
    const exported = (['simple', 'governance', 'full'] as const).map(mode => generateSpec(template, INPUTS[lang], lang, mode));

    it(`${lang}: neither path asks for a completed fix or test result`, () => {
      for (const prompt of [execute, ...exported]) expect(prompt).not.toMatch(CLAIMS_DONE);
    });

    it(`${lang}: both paths still ask for a usable proposal and test cases`, () => {
      for (const prompt of [execute, ...exported]) {
        expect(prompt).toContain('## Proposed Fix');
        expect(prompt).toContain('| Test | Input | Expected | Status |');
        expect(prompt).toContain('mark every test "Not run"');
        expect(prompt).toContain('At least 3 test cases with status');
        expect(prompt).toContain('The developer or coding agent runs them');
      }
    });
  }

  it('the main export brief carries the same honesty rule', () => {
    const brief = buildIntakeWorkingBrief(template, INPUTS.vi, 1);
    expect(brief).toContain('Report only work you really performed');
    expect(brief).toContain('mark every test you did not run "Not run"');
    expect(brief).not.toMatch(CLAIMS_DONE);
  });

  it('execute and chat system prompts forbid claiming unperformed work', () => {
    for (const prompt of [CVF_SYSTEM_PROMPT, getCVFSystemPrompt('vi'), getCVFSystemPrompt('en')]) {
      expect(prompt).toContain('Never claim that you changed files, ran code or tests');
    }
  });
});

describe('handover between agents keeps open questions', () => {
  const long = 'x'.repeat(3000);

  it('carries late open questions past the shortened text', () => {
    const text = shortenHandoff(`${long}\n## ${OPEN_QUESTIONS_HEADING}\n1. Ai duyệt phiếu? Tạm giả định: trưởng ca\n## Notes\n${long}`);
    expect(text).toContain('Ai duyệt phiếu? Tạm giả định: trưởng ca');
    expect(text).not.toContain('Notes');
    expect(text.length).toBeLessThan(1800);
  });

  it('keeps numbered sub-headings and ignores a later mention of the title', () => {
    const text = shortenHandoff(`${long}\n## ${OPEN_QUESTIONS_HEADING}\n### 1. Ai duyệt phiếu?\nTạm giả định: trưởng ca\n### 2. Lưu bao lâu?\n## Next\nSee "${OPEN_QUESTIONS_HEADING}" above.`);
    for (const part of ['1. Ai duyệt phiếu?', 'Tạm giả định: trưởng ca', '2. Lưu bao lâu?']) expect(text).toContain(part);
    expect(text).not.toContain('See "');
  });

  it('accepts the title in bold and still stops at the next heading', () => {
    const text = shortenHandoff(`${long}\n**${OPEN_QUESTIONS_HEADING}:**\n- Ai duyệt?\n### Notes\nrest`);
    expect(text).toContain('- Ai duyệt?');
    expect(text).not.toContain('rest');
  });

  const T = OPEN_QUESTIONS_HEADING;
  it.each([
    ['plain heading', `## ${T}\n1. Ai duyệt?`],
    ['sub-headings', `## ${T}\n### 1. Ai duyệt?\n## Next`],
    ['Windows line ends', `## ${T}\r\n### 1. Ai duyệt?\r\n## Next`],
    ['bold title, numbered sub-heading', `**${T}**\n### 1. Ai duyệt?`],
    ['bold title, same line', `**${T}:** Ai duyệt?`],
    ['plain title, same line', `${T}: Ai duyệt?`],
    ['number inside bold', `## **4. ${T}**\nAi duyệt?`],
    ['count after title', `## ${T} (2)\nAi duyệt?`],
    ['bulleted title', `- **${T}:**\n  - Ai duyệt?`],
    ['colon', `### ${T}:\nAi duyệt?`],
    ['numbered heading', `## 5. ${T}\nAi duyệt?`],
    ['closing marks', `## ${T} ##\nAi duyệt?`],
    ['comment in a code block', `## ${T}\n\`\`\`\n# note\n\`\`\`\nAi duyệt?`],
    ['an early mention followed by long text', `${T} are listed at the end.\n${long}${long}\n## ${T}\nAi duyệt?`],
    ['a later empty section', `## ${T}\nAi duyệt?\n## Mine\n## ${T}\nNone`],
  ])('keeps questions under this title shape: %s', (_shape, tail) => {
    expect(shortenHandoff(`${long}\n${tail}`)).toContain('Ai duyệt?');
  });

  it('leaves short output alone and does not repeat questions already kept', () => {
    expect(shortenHandoff('short')).toBe('short');
    const early = shortenHandoff(`## ${OPEN_QUESTIONS_HEADING}\n1. Ai duyệt?\n## Notes\n${long}`);
    expect(early.match(/Ai duyệt/g)).toHaveLength(1);
  });
});

describe('assistant may ask when a missing decision changes the result', () => {
  it('no localized system prompt forbids questions', () => {
    for (const prompt of [CVF_SYSTEM_PROMPT, getCVFSystemPrompt('vi'), getCVFSystemPrompt('en')]) {
      expect(prompt).not.toMatch(/KHÔNG HỎI CÂU HỎI|NO QUESTIONS|Tự giả định mọi thứ|Make all assumptions/i);
    }
  });

  it('missing decision: one question, options, a recommendation and a free answer in both languages', () => {
    const vi = getCVFSystemPrompt('vi');
    for (const part of ['hỏi MỘT câu quan trọng nhất', '2-3 lựa chọn', 'lựa chọn bạn khuyên kèm lý do', 'cho user trả lời khác']) expect(vi).toContain(part);
    const en = getCVFSystemPrompt('en');
    for (const part of ['ask the ONE most important question', '2-3 realistic options', 'recommend one with a reason', 'accept a different answer']) expect(en).toContain(part);
  });

  it('enough information: act at once and do not ask again or push technical choices', () => {
    for (const part of ['ĐỦ THÔNG TIN THÌ LÀM NGAY', 'KHÔNG HỎI LẠI']) expect(getCVFSystemPrompt('vi')).toContain(part);
    for (const part of ['ACT WHEN YOU HAVE ENOUGH', "DON'T ASK AGAIN"]) expect(getCVFSystemPrompt('en')).toContain(part);
  });

  it('keeps the shared safety rules last in every prompt', () => {
    for (const lang of ['vi', 'en'] as const) expect(getCVFSystemPrompt(lang).endsWith(CVF_FACTUAL_SAFETY_INSTRUCTION)).toBe(true);
    expect(CVF_SYSTEM_PROMPT).toContain(CVF_FACTUAL_SAFETY_INSTRUCTION);
  });
});
