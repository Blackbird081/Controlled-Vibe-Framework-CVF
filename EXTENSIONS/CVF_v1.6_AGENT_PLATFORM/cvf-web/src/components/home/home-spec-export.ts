// Text Encoding Exception: titles belong to the Vietnamese and English Home export.
import { generateSpec } from '@/components/SpecExport';
import { getHomeExportTemplate, getHomeOutcomeAuthority, getLegacyHomeSpecFields, type HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import { getHomeCommonQuestions, isHomeCommonQuestion } from '@/lib/home-spec-common-questions';
import { highestRisk, inferRiskLevelFromText, matchesSensitiveApprovalContent, type RiskLevel } from '@/lib/risk-check';
import { normalizeRequestText } from '@/lib/physical-safety';
import type { Template } from '@/types';
import { collectHomeOpenQuestions, dedupeHomeOpenQuestions } from './home-spec-open-questions';
import { hasOutsideEffectCue } from '@/lib/home-spec-outside-effect-cues';
import { homeRiskQuestions } from './home-spec-clarify-questions';
import { homeSpecExternalRequest } from './home-spec-external-request';
import { buildHomeReadableSection, homeSpecPreviewCopy, type HomeReadableSection } from './home-spec-readable';

export const HOME_OPEN_QUESTION_LIMIT = 10;

const outsideEffects = [
    /\b(?:dang (?:bai|tin|anh|video|len)|dua [^.!?\n]{0,55} len mang|chia se [^.!?\n]{0,55} (?:cho|voi)|gui (?:(?:[^.!?\n]{1,55} )?(?:zalo|sms|messenger)|tin nhan|thong bao))\b/,
    /\b(?:publish|post (?:to|on|online)|upload|email (?:all|every|my|our)|send [^.!?\n]{0,55} by (?:sms|email))\b/,
    /\b(?:automatically (?:text|notify|email|call)|tu dong (?:nhan|goi dien|thong bao|chuyen khoan))\b/,
    /\b(?:sua|cap nhat) [^.!?\n]{0,65}(?:trang web|website)[^.!?\n]{0,65}(?:dang chay|dang hoat dong)\b/,
    /\b(?:use (?:my |our |the )?(?:openai|api) key|dung (?:khoa|ma) api)\b/,
];
const containsSecrets = /\b(?:luu|ghi nho|ghi lai) (?:mat khau|ma pin)|\b(?:store|remember) (?:the |my |our )?(?:password|pin)\b/;
const explicitSensitiveData = /\b(?:du lieu (?:ca nhan|cua tre|tre em)|thong tin ca nhan|ho so benh nhan)\b/;

export function prepareHomeSpec(
    template: Template,
    enteredValues: Record<string, string>,
    coverageValues: Record<string, string>,
    language: HomeSpecLocale,
    context: string,
    userText: string,
    suggestedAssfPackageId?: string,
    genericFieldLabels?: Record<string, string>,
    readable?: { sections: readonly HomeReadableSection[]; references?: string; authorityInput?: { text: string; details: string } },
): { markdown: string; openQuestions: string[]; riskLevel: RiskLevel } {
    const catalogTemplate = getHomeExportTemplate(template.id, 'en');
    const localized = catalogTemplate ?? template;
    const authority = getHomeOutcomeAuthority(template.id);
    const details = readable?.authorityInput?.details ?? [...Object.values(enteredValues), readable?.references ?? ''].join('\n');
    const authorityText = readable?.authorityInput?.text ?? userText;
    const riskInputs = [authorityText, details].join('\n');
    const restriction = homeSpecExternalRequest(authorityText, details);
    const normalized = normalizeRequestText(riskInputs);
    const external = Boolean(restriction) || outsideEffects.some(pattern => pattern.test(normalized));
    const sensitive = containsSecrets.test(normalized) || explicitSensitiveData.test(normalized)
        || matchesSensitiveApprovalContent(riskInputs) || homeRiskQuestions(language, riskInputs).length > 0;
    const fallback = template.id === 'home-general' || catalogTemplate ? 'R1' : 'R3';
    const contentRisk = highestRisk(inferRiskLevelFromText(riskInputs, { fallback }), external ? 'R3' : sensitive ? 'R2' : null);
    const riskLevel = highestRisk(contentRisk, authority?.riskLevel) ?? fallback;
    const firstPreview = (riskLevel === 'R0' || riskLevel === 'R1')
        && template.id === 'home-general';
    // Broader mentions still get the explicit exclusions in the bounded local preview.
    const outsidePart = firstPreview && hasOutsideEffectCue(riskInputs);
    const certifiedBoundaries = authority ? [
        '### Certified Outcome Boundaries',
        'When using a certified package, apply at least its risk floor and follow its execution boundaries below.',
        ...authority.packs.map(({ id, risk, authorityScope, executionBoundary }) => [
            `- Package \`${id}\` has a ${risk.riskLevel} risk floor and ${authorityScope.authorityLevel} authority.`,
            `  - Human review required: ${risk.humanReviewRequired ? 'yes' : 'no'}.`,
            `  - Approval required for: ${authorityScope.approvalRequiredFor.map(action => action.replaceAll('_', ' ')).join(', ')}.`,
            `  - Execution mode: ${executionBoundary.executionMode.replaceAll('_', ' ')}. Network access: ${executionBoundary.networkAccess}. File access: ${executionBoundary.fileSystemAccess}. External effects: ${executionBoundary.externalSideEffects ? 'yes' : 'no'}.`,
            `  - Blocked actions: ${executionBoundary.blockedActions.map(action => action.replaceAll('_', ' ')).join(', ')}.`,
        ].join('\n')),
    ].join('\n\n') : '';
    const questionTemplate = language === 'en' ? localized : getHomeExportTemplate(template.id, language) ?? template;
    const questionLabels = new Map([
        ...[...getLegacyHomeSpecFields(template.id, language), ...questionTemplate.fields]
            .map(field => [field.id, genericFieldLabels?.[field.id] ?? field.label] as const),
        ...getHomeCommonQuestions(language).map(field => [field.id, language === 'vi' ? field.label : field.exportLabel] as const),
    ]);
    const requiredFields = localized.fields.filter(field => field.required && !isHomeCommonQuestion(field.id));
    const requiredIds = new Set(requiredFields.map(field => field.id));
    const unknownAnswerLabel = language === 'vi' ? 'bạn chưa biết' : 'user does not know';
    const openQuestions = dedupeHomeOpenQuestions([
        ...collectHomeOpenQuestions(userText, enteredValues, questionLabels, requiredIds, unknownAnswerLabel),
        ...requiredFields.filter(field => !coverageValues[field.id]?.trim()).map(field => questionLabels.get(field.id) ?? field.label),
    ]).slice(0, HOME_OPEN_QUESTION_LIMIT);
    const markdown = generateSpec(localized, coverageValues, 'en', 'governance', context, undefined, {
        task: userText,
        userLanguage: language,
        riskLevel,
        certifiedBoundaries,
        suggestedAssfPackageId,
        openQuestions,
        firstPreview,
        outsidePart,
    });
    const readableSections = readable?.sections ?? [{ label: homeSpecPreviewCopy[language].description, value: userText.trim() }];
    const readableMarkdown = buildHomeReadableSection(language, readableSections, readable?.references, openQuestions, outsidePart);
    return { markdown: readableMarkdown + markdown, openQuestions, riskLevel };
}

export function generateHomeSpec(...args: Parameters<typeof prepareHomeSpec>): string {
    return prepareHomeSpec(...args).markdown;
}

export function makeHomeGeneralTemplate(language: HomeSpecLocale, name: string, labels: Record<string, string>): Template {
    return {
        id: 'home-general',
        name,
        icon: '',
        category: 'business',
        description: language === 'vi' ? 'Đặc tả dựa trên thông tin bạn đã nhập.' : 'A specification based on the details you entered.',
        fields: Object.entries(labels).map(([id, label]) => ({ id, label, type: 'textarea', required: id === 'goal' })),
        intentPattern: language === 'vi'
            ? 'Mục tiêu: [goal]\nKết quả cần nhận: [deliverable]'
            : 'Goal: [goal]\nRequested result: [deliverable]',
        outputExpected: [labels.deliverable],
    };
}

type ExportReceipt = { runId?: string; tier: 'local' };

export function recordHomeSpecExport(accountScope: string | undefined, receipt: ExportReceipt) {
    // Keep a small session-local receipt even when the user never requests an online export.
    const scope = accountScope ? `account:${accountScope}` : 'guest';
    const key = `cvf:home-spec-exports:v1:${scope}`;
    try {
        const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        const previous = Array.isArray(stored) ? stored.slice(-31) : [];
        sessionStorage.setItem(key, JSON.stringify([...previous, receipt]));
    } catch {
        // Storage can be disabled. The download still succeeds.
    }
}
