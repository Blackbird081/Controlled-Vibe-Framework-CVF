// Text Encoding Exception: routing distinguishes Vietnamese spellings and diacritics.
import aliases from '@/data/home-template-aliases.vi.json';
import { routeEligibleHomeKeywords } from '@/lib/home-spec-keyword-router';
import { resolveHomeOutcomeId } from '@/lib/home-spec-jev-catalog';
import { buildIndex, matchAlias, type WeightedPhrase } from '@/lib/home-template-alias-matcher';
import { homeSpecExternalRequest } from './home-spec-external-request';
import { isPersonalMessageRequest } from './home-spec-personal-message';

function readPhrases(rows: (string | number)[][]): WeightedPhrase[] {
    return rows.flatMap(([phrase, weight]) => typeof phrase === 'string' && typeof weight === 'number'
        ? [[phrase, weight]] : []);
}

const aliasIndex = buildIndex({ templates: Object.fromEntries(Object.entries(aliases.templates).flatMap(([id, entry]) =>
    resolveHomeOutcomeId(id) ? [[id, { aliases: readPhrases(entry.aliases), aliasesEn: readPhrases(entry.aliasesEn),
        negative: entry.negative }]] : [])) });
const aliasOptions = { minScore: 3, minMargin: 1.5, fuzz: 0.5, tokenWeight: 0.5, bagCap: 8, negPenalty: 2 };

const dialectWords = new Map([
    ['hông', 'không'], ['mần', 'làm'], ['nớ', 'đó'], ['rứa', 'vậy'],
    ['dzô', 'vào'], ['dzo', 'vào'], ['tui', 'tôi'],
]);

export function normalizeHomeAliasDialect(text: string): string {
    return text.normalize('NFC')
        .replace(/(?<![\p{L}\p{M}])(?:hông|mần|nớ|rứa|dzô|dzo|tui)(?![\p{L}\p{M}])/giu,
            word => dialectWords.get(word.toLowerCase()) ?? word)
        .replace(/(?<![\p{L}\p{M}])coi (?:giùm|gium)(?![\p{L}\p{M}])/giu, 'xem giúp')
        .replace(/(?<![\p{L}\p{M}])(?:mình muốn|tôi muốn|minh muon|toi muon) man(?= (?:giup|gium|mot|cai|bang|mau)\b)/giu,
            phrase => phrase.replace(/man$/i, 'làm'))
        .replace(/(?<![\p{L}\p{M}])làm răng (?=(?:để|mà)(?![\p{L}\p{M}]))/giu, 'làm sao ')
        .replace(/(?<![\p{L}\p{M}])(làm|cần) chi(?=\s*(?:[?!,.]|$))/giu, '$1 gì');
}

export function homeSpecPreflight(goal: string, detail: string) {
    return {
        external: homeSpecExternalRequest(goal, detail),
        personalMessage: isPersonalMessageRequest(goal),
    };
}

export function suggestHomeTemplate(text: string) {
    // Vietnamese "vs" often means "với". Keep real comparison cues and English comparisons.
    const vietnamese = /[àáạảãâăđêôơư]|\b(?:mik|minh|muon|lam|giup|cho|can|voi|khong)\b/iu.test(text);
    const comparison = /\b(?:so sánh|so sanh|so với|so voi|versus|compare|choose between)\b/iu.test(text);
    const keywordText = vietnamese && !comparison ? text.replace(/\bvs\b\.?/gi, 'với') : text;
    const keyword = routeEligibleHomeKeywords(keywordText);
    if (keyword.confidence === 'strong' && keyword.recommendedTemplateId) {
        return { id: keyword.recommendedTemplateId, source: 'keyword' as const };
    }
    const standard = matchAlias(text, aliasIndex, aliasOptions).templateId;
    const dialect = standard ? text : normalizeHomeAliasDialect(text);
    const candidate = standard ?? (dialect !== text ? matchAlias(dialect, aliasIndex, aliasOptions).templateId : null);
    const id = candidate ? resolveHomeOutcomeId(candidate) : null;
    return id ? { id, source: 'alias' as const } : null;
}
