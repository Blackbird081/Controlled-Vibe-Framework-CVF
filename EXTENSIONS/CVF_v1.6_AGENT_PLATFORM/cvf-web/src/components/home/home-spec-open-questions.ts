const unknown = /\b(?:chua (?:biet|nghi|co|xac dinh|quyet)|khong (?:biet|ro|chac|co)|not sure|unsure|(?:do not|don't|does not|doesn't) know|(?:have not|haven't|has not|hasn't) (?:thought|decided)|no\b[^.!?]*\byet|(?:do not|don't|does not|doesn't) have)\b/;
const shortUnknown = /^(?:chua (?:biet|nghi(?: (?:toi|den|ve))?|xac dinh|quyet(?: dinh)?)|khong (?:biet|ro|chac)|(?:i(?:'m| am) )?(?:not sure|unsure)|(?:i )?(?:do not|don't) know|(?:i )?(?:have not|haven't) (?:thought(?: about it)?|decided)|unknown)$/;
const routineNegative = /\b(?:khong co (?:gi kho|van de|tro ngai)|khong biet lap trinh|(?:do not|don't) know how to code)\b/g;
const genericTopic = '(?:(?:cac |nhung )?(?:chi tiet|thong tin|muc|phan) (?:khac|con lai)|cho khong biet|(?:the )?(?:other|remaining) (?:details|information)|the rest)';
const genericTopicPrefix = new RegExp(`^${genericTopic}\\s*[:\\u2013\\u2014-]\\s*`);
const genericTopicSuffix = new RegExp(`\\s+(?:(?:ve|about) )?${genericTopic}$`);
const vagueUnknown = /^(?:(?:chua biet|khong (?:biet|ro|chac)) (?:cu the )?(?:la gi|gi|the nao)|(?:(?:i|we) )?(?:do not|don't) know what (?:it|that|this) is)$/;

// In the first-version exclusions answer, these wordings state what is left out ("chua lam", "de ban sau", "not now").
const leftOut = /\b(?:(?:chua|khong) (?:lam|can|nhat thiet)|(?:ban|de|lam|tinh) sau|bo qua|not (?:now|needed|built|included|yet)|(?:leave|left) (?:it |this |that )?out|skip|later|out of scope|(?:will|would) not (?:build|do|include|need)|won't|(?:do not|don't) need|no need)\b/;
// ...unless the sentence asks whether to leave it out ("co nen de sau ... khong", "whether", "if"): that stays a question.
const asksWhether = /\b(?:whether|if)\b|\bco (?:nen|can|phai)\b.*\bkhong$/;

const listMarker = /^(?:[-*\u2022\u2013]|\d+[.)])\s+/u;
// In the files/samples/links answer, saying there is nothing yet is the answer, not an open question.
const noneYet = /^(?:(?:toi|minh|em|chi|anh|co|chung toi|chung minh) )?(?:chua|khong) co (?:gi\b|tep|file|mau|duong dan|link|tai lieu)|^(?:(?:i|we) (?:have|has) )?no (?:files?|samples?|links?|documents?)\b|^(?:(?:i|we) (?:have|has) )?nothing (?:to (?:attach|send)|yet)\b|^none\b/;

function normalizeForMatching(text: string) {
    return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('\u0111', 'd')
        .replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
}

function segments(text: string) {
    return text.split(/\r?\n|(?<=[.!?;])\s+/u).map(part => part.trim()).filter(Boolean);
}

function isTopiclessUncertainty(body: string): boolean {
    return body.split(/[,;]\s*/).every((part) => {
        const clause = part.trim().replace(/^(?:and|va)\s+/, '');
        const short = clause.replace(/ (?:nua|gi them|gi khac|anything else|any more|yet)$/, '');
        return shortUnknown.test(short) || vagueUnknown.test(short) || /^(?:chua co|not yet)$/.test(clause);
    });
}

export function normalizeHomeOpenQuestion(text: string): string {
    return normalizeForMatching(text).replaceAll("'", '').replace(/\p{P}+/gu, ' ').replace(/\s+/g, ' ').trim();
}

const MIN_WORDS_AFTER_LABEL = 4;
// A "label:" lead-in is short text without digits before the first colon, so a time such as "7:30" is never one.
const labelLeadIn = /^[^:\d]{1,60}:/u;
// Joining words that a restatement may add or drop; every other word of the shorter sentence must be in the longer.
const fillerWords: ReadonlySet<string> = new Set(['thi', 'la', 'nen', 'va', 'ma', 'then', 'so', 'and', 'the', 'a', 'an']);
// Short items such as "App name: you do not know yet" differ by one word and must stay separate; only sentences collapse.
const MIN_WORDS_FOR_NEAR_DUPLICATE = 10;

/** Word set of a question for near-duplicate matching: no "label:" lead-in, accents, case or punctuation. */
function questionWords(question: string): Set<string> {
    const text = question.normalize('NFC');
    const label = text.match(labelLeadIn)?.[0];
    const rest = label ? text.slice(label.length) : text;
    const body = label && normalizeHomeOpenQuestion(rest).split(' ').filter(Boolean).length >= MIN_WORDS_AFTER_LABEL ? rest : text;
    return new Set(normalizeHomeOpenQuestion(body).split(' ').filter(Boolean));
}

function isNearDuplicate(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
    const [shorter, longer] = a.size <= b.size ? [a, b] : [b, a];
    if (shorter.size < MIN_WORDS_FOR_NEAR_DUPLICATE) return false;
    // One changed content word ("parents" vs "teachers", "monthly" vs "yearly") makes it a different question.
    for (const word of shorter) if (!longer.has(word) && !fillerWords.has(word)) return false;
    return true;
}

/**
 * Drops repeats, keeping the first: identical after normalization. With `nearDuplicates`, also a long sentence whose
 * words, apart from joining words, all appear in another (the export lists one request restated in several fields once).
 */
export function dedupeHomeOpenQuestions(questions: string[], { nearDuplicates = false }: { nearDuplicates?: boolean } = {}): string[] {
    const kept: Array<{ key: string; words: Set<string> }> = [];
    return questions.filter((question) => {
        const key = normalizeHomeOpenQuestion(question);
        const words = questionWords(question);
        if (kept.some(entry => entry.key === key || (nearDuplicates && isNearDuplicate(entry.words, words)))) return false;
        kept.push({ key, words });
        return true;
    });
}

export function collectHomeOpenQuestions(
    description: string,
    answers: Record<string, string>,
    labels: ReadonlyMap<string, string>,
    requiredFields: ReadonlySet<string>,
    unknownAnswerLabel: string,
): string[] {
    const specific = new Set<string>();
    const required = new Set<string>();
    const optional = new Set<string>();

    function collect(text: string, fieldId?: string) {
        for (const raw of segments(text)) {
            // A sentence from the user's own bullet list is judged and rendered without its marker, so it never reads "- - ...".
            const sentence = raw.replace(listMarker, '');
            const match = normalizeForMatching(sentence).replace(/[.!?;]+$/u, '');
            const withoutGenericTopic = match.replace(genericTopicPrefix, '').replace(genericTopicSuffix, '');
            const body = withoutGenericTopic.replace(/^(?:toi|minh|em|chung toi|chung minh|we)\s+/, '');
            if (isTopiclessUncertainty(body)) {
                const label = fieldId && labels.get(fieldId);
                if (fieldId && label && withoutGenericTopic === match) {
                    const bucket = requiredFields.has(fieldId) ? required : optional;
                    bucket.add(`${label.replace(/[?:]$/u, '')}: ${unknownAnswerLabel}`);
                }
            } else if (body !== 'khong co'
                // A sentence that says what the first version leaves out is a statement, not a question.
                && !(fieldId === 'outOfScope' && leftOut.test(body) && !asksWhether.test(body))
                && !(fieldId === 'homeInputReferences' && noneYet.test(match) && !unknown.test(match.replace(noneYet, '')))
                && unknown.test(body.replace(routineNegative, ''))) {
                specific.add(sentence);
            }
        }
    }

    collect(description);
    for (const [id, answer] of Object.entries(answers)) collect(answer, id);
    return [...specific, ...required, ...optional];
}
