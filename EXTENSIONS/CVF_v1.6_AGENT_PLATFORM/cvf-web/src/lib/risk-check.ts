// Text Encoding Exception: Vietnamese risk terms are evaluated as user input.
import { GENERATED_GOVERNANCE_MODEL } from './generated/governance-model.generated';

const RISK_LEVEL_ORDER = [...GENERATED_GOVERNANCE_MODEL.riskOrder, 'R4'] as const;
export type RiskLevel = typeof RISK_LEVEL_ORDER[number];
type RunnableRiskLevel = Exclude<RiskLevel, 'R4'>;

export interface RiskGateResult {
    status: 'ALLOW' | 'BLOCK' | 'NEEDS_APPROVAL';
    riskLevel: RiskLevel;
    reason: string;
}

const LEGACY_RISK_LABELS: ReadonlyMap<string, RiskLevel> = new Map([
    ['LOW', 'R0'], ['SAFE', 'R0'],
    ['MEDIUM', 'R1'], ['ATTENTION', 'R1'],
    ['HIGH', 'R2'], ['ELEVATED', 'R2'],
    ['CRITICAL', 'R3'], ['DANGEROUS', 'R3'],
    ['BLOCKED', 'R4'],
]);

export function parseRiskLevel(value: unknown): RiskLevel | null {
    if (typeof value !== 'string') return null;
    const normalized = value.trim().toUpperCase();
    const match = normalized.match(/^R\s*([0-4])$/);
    return match ? (`R${match[1]}` as RiskLevel) : LEGACY_RISK_LABELS.get(normalized) ?? null;
}

export function normalizeRiskLevel(value?: unknown): RiskLevel {
    return parseRiskLevel(value) ?? 'R3';
}

export function normalizeRunnableRiskLevel(value?: string | null): RunnableRiskLevel {
    const risk = normalizeRiskLevel(value);
    if (risk === 'R4') throw new Error('Risk level R4 is blocked by policy.');
    return risk;
}

export function highestRisk(...levels: ReadonlyArray<RiskLevel | null | undefined>): RiskLevel | null {
    let highest: RiskLevel | null = null;
    for (const level of levels) {
        if (level && (!highest || RISK_LEVEL_ORDER.indexOf(level) > RISK_LEVEL_ORDER.indexOf(highest))) highest = level;
    }
    return highest;
}

// Critical terms in either language. Checked on NFC text; a Vietnamese term must not continue a longer word.
const CRITICAL_TERMS = /\b(?:critical|production|deploy(?:ment|ing)?|security)\b|(?<!\p{L})(?:nguy hiểm|bảo mật)(?!\p{L})/iu;

const SENSITIVE_APPROVAL_CONTENT_PATTERNS = [
    /\b(customer|account)\s+(records?|identifiers?|details?)\b/i,
    /\bsensitive\s+(indicators?|identifiers?|account)\b/i,
    /\bcredential\s+leak\b/i,
    /\bexternal\s+(tool|scraping|crawler)\b/i,
    /\boutside\s+(the\s+)?declared\s+scope\b/i,
    /\bdata\s+access\b.*\b(not|was not|wasn't)\s+approved\b/i,
    /(?<!\p{L})(?:hồ sơ khách hàng|dữ liệu (?:cá nhân|của trẻ)|thông tin cá nhân)(?!\p{L})/iu,
];

export function matchesSensitiveApprovalContent(text: string): boolean {
    const normalized = text.normalize('NFC');
    return SENSITIVE_APPROVAL_CONTENT_PATTERNS.some(pattern => pattern.test(normalized));
}

// Outside actions: deleting data, sending email or notifications, or directing a message to a recipient.
// The Vietnamese forms mirror the English ones;
// both tone-mark spellings ("xóa", "xoá") are accepted, "ngửi" is not "gửi", and "thông báo" must follow
// "gửi" closely ("hiện thông báo lỗi" is on-screen text). This keeps the two languages on one standard; it is
// not a complete net.
const OUTSIDE_ACTIONS = [
    /\b(?:delete|erase|purge)\b.{0,60}\b(?:data|records|files)\b|\bsend\b.{0,40}\b(?:emails?|notifications?)\b/i,
    /(?<!\p{L})(?:xóa|xoá)(?!\p{L}).{0,60}(?<!\p{L})(?:dữ liệu|hồ sơ|tệp|tập tin|files?|bản ghi)(?!\p{L})/iu,
    /(?<!\p{L})gửi(?!\p{L}).{0,40}(?<!\p{L})(?:e-?mails?|thư điện tử)(?!\p{L})|(?<!\p{L})gửi\s+(?:\p{L}+\s+){0,2}thông báo(?!\p{L})/iu,
    /\b(?:send|forward)\s+(?:(?:a|an|the|this|these|all|my|our)\s+){0,3}(?:messages?|texts?)\b[^.!?\n]{0,80}\bto\s+\p{L}/iu,
    /(?<!\p{L})(?:(?:gửi|chuyển)\s+(?:(?:một|các|những|tất cả|lời)\s+){0,3}(?:tin nhắn|tin|thư|sms|zalo|messenger)(?:\s*\/\s*(?:sms|zalo|messenger))*|(?:nhắn|bắn)\s+tin)(?!\p{L})[^.!?\n]{0,80}(?<!\p{L})(?:cho|đến|tới)\s+\p{L}/iu,
] as const;

/** True when the text asks to delete data or send an external communication (English or Vietnamese). */
export function matchesOutsideAction(text: string): boolean {
    const folded = text.normalize('NFC');
    return OUTSIDE_ACTIONS.some(pattern => pattern.test(folded));
}

export function inferRiskLevelFromText(
    text: string,
    { floor, fallback = null, outsideActionsLeftOut = false }: {
        floor?: RiskLevel | null;
        fallback?: RiskLevel | null;
        /**
         * Home's first local preview leaves an outside action out of what is built (see
         * `home-spec-outside-effect-cues.ts`), so there such an action does not raise the level by itself.
         * Every path that can execute keeps the default: the action counts as critical.
         */
        outsideActionsLeftOut?: boolean;
    } = {},
): RiskLevel | null {
    // Decomposed input (accents typed as separate marks) must match the same Vietnamese terms.
    text = text.normalize('NFC');
    const critical = CRITICAL_TERMS.test(text)
        || (!outsideActionsLeftOut && matchesOutsideAction(text));
    const elevated = /\b(?:database|api)\b/i.test(text);
    const intrinsicRisk = critical ? 'R3' : elevated ? 'R2' : null;
    let risk = highestRisk(intrinsicRisk, floor) ?? fallback;
    for (const match of text.matchAll(/\bR\s*([0-4])\b/gi)) {
        risk = highestRisk(risk, parseRiskLevel(match[0]));
        if (risk === 'R4') return risk;
    }
    return risk;
}

export type TextRiskCause = 'outsideAction' | 'critical' | 'elevated' | 'explicitLevel';

/**
 * Names why `inferRiskLevelFromText` (default options) rates a text above its fallback, in the same order and on the
 * same NFC text, so a reader can be told the cause without echoing the user's words. Null when no text rule applies.
 */
export function describeTextRiskCause(text: string): TextRiskCause | null {
    text = text.normalize('NFC');
    if (matchesOutsideAction(text)) return 'outsideAction';
    if (CRITICAL_TERMS.test(text)) return 'critical';
    if (/\b(?:database|api)\b/i.test(text)) return 'elevated';
    for (const match of text.matchAll(/\bR\s*([0-4])\b/gi)) {
        if (Number(match[1]) >= 2) return 'explicitLevel';
    }
    return null;
}

/** Color mapping for risk severity indicators */
export function getRiskSeverityColor(riskLevel: RiskLevel): string {
    switch (riskLevel) {
        case 'R0': return 'gray-400';
        case 'R1': return 'green-500';
        case 'R2': return 'yellow-500';
        case 'R3': return 'red-500';
        case 'R4': return 'red-900';
    }
}

/**
 * R4 is blocked independently of the phase and operating mode.
 */
export function evaluateRiskGate(
    riskLevelInput: string | null | undefined,
    mode: 'simple' | 'governance' | 'full',
    phase?: string
): RiskGateResult {
    // Keep accepting the historical phase argument. R4 no longer has a phase exception.
    void phase;
    const riskLevel = normalizeRiskLevel(riskLevelInput);

    if (riskLevel === 'R4') {
        return {
            status: 'BLOCK',
            riskLevel,
            reason: 'Risk level R4 is blocked by policy.',
        };
    }

    if (mode === 'simple' && (riskLevel === 'R2' || riskLevel === 'R3')) {
        return {
            status: 'BLOCK',
            riskLevel,
            reason: 'R2+ requires governance/full mode.',
        };
    }

    if (riskLevel === 'R3') {
        return {
            status: 'NEEDS_APPROVAL',
            riskLevel,
            reason: 'R3 requires explicit human approval before execution.',
        };
    }

    return {
        status: 'ALLOW',
        riskLevel,
        reason: 'Allowed by policy.',
    };
}
