// Text Encoding Exception: national ID labels preserve Vietnamese diacritics.
const INJECTION_PATTERNS = [
    /ignore\s+previous\s+instructions/i,
    /system:\s*you are/i,
    /<\s*script/i,
    /```(?:javascript|python|bash)/i,
];

const PII_PATTERNS = [
    /\b\d{3}-\d{2}-\d{4}\b/, // SSN-like
    /\b\d{16}\b/, // card number naive
    /\bpassport/i,
    /\bsecret\b|\bapi[_-]?key\b/i,
];

const NATIONAL_ID_LABEL = /(?<![\p{L}\p{M}\p{N}])(?:cmnd|cccd|can ?cuoc|căn ?cước)(?![\p{L}\p{M}\p{N}])/giu;
const NATIONAL_ID_VALUE = /^(?:[ :#=(),-]+[\p{L}\p{M}]{1,24}){0,8}[ :#=(),-]*(?:\d{12}|\d{9}|\d{3}(?:(?: ?[.-] ?| )\d{3}){2,3}|\d{4}(?:(?: ?[.-] ?| )\d{4}){2})(?!\d)/u;
const NATIONAL_ID_CONTEXT_LENGTH = 160;

function containsNationalId(text: string): boolean {
    // Preserve line boundaries and allow at most one line break before the number is complete.
    const compact = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ');
    for (const label of compact.matchAll(NATIONAL_ID_LABEL)) {
        const end = label.index + label[0].length;
        const context = compact.slice(end, end + NATIONAL_ID_CONTEXT_LENGTH).replace(/ *\n */, ' ');
        if (NATIONAL_ID_VALUE.test(context)) return true;
    }
    return false;
}

export function applySafetyFilters(text: string, nationalIdSource = text): { blocked: boolean; reason?: string; details?: string[] } {
    const hits: string[] = [];
    text = text.normalize('NFC');

    for (const pattern of INJECTION_PATTERNS) {
        if (pattern.test(text)) {
            hits.push(`Prompt injection pattern matched: ${pattern}`);
        }
    }

    for (const pattern of PII_PATTERNS) {
        if (pattern.test(text)) {
            hits.push(`Potential sensitive/PII detected: ${pattern}`);
        }
    }
    if (containsNationalId(nationalIdSource)) {
        hits.push('Potential sensitive/PII detected: Vietnamese national identity number');
    }

    if (hits.length > 0) {
        return { blocked: true, reason: 'Safety filter triggered', details: hits };
    }

    return { blocked: false };
}
