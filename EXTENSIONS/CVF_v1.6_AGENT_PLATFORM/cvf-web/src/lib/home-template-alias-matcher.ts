// Text Encoding Exception: the alias matcher documents and normalizes Vietnamese text.
/**
 * Static alias matcher for CVF Web Home (PROTOTYPE, pure TypeScript, no dependencies, no network, no LLM).
 *
 * Purpose: when the existing deterministic router (routeEligibleHomeKeywords) finds no STRONG template, look the
 * user's first sentence up in a data file of everyday phrases (home-template-aliases.vi.json) and suggest a template.
 * Final decision order proposed for Home:  existing strong match  >  alias match  >  "no template".
 * The alias matcher must run AFTER the existing safety stages (external action / hazard, personal message).
 *
 * HOW IT WORKS
 *  1. normalize(text): NFC -> lower case -> "đ"->"d" -> strip accents (NFD, remove combining marks) -> collapse
 *     repeated letters (3+ -> 1) -> punctuation to spaces -> split to tokens -> expand a small teencode map
 *     ("ko"->"khong", "dt"->"dien thoai", "mik"->"minh", "vs"->"voi", ...) -> join with single spaces.
 *     Dictionary phrases go through the SAME normalize, so accented / unaccented / teencode input meet in one form.
 *  2. For every template, every alias is searched in the token list:
 *       - contiguous token match            : weight * lengthBonus            (lengthBonus = min(1 + 0.5*(n-1), 2.5))
 *       - same order, at most 1 token gap    : 0.8 * (contiguous score)         (n >= 2)
 *       - fuzzy token overlap (unordered)    : fuzz * weight * lengthBonus      (n >= 3, >= 75% of content tokens)
 *     Matches are taken greedily by score and may not overlap the same input tokens (no double counting).
 *  2b. Bag-of-alias-words (optional, tokenWeight > 0): words and adjacent word pairs that occur in the alias lists of
 *     at most `maxDf` templates are weighted by IDF (ln(41/df)) and credited for input tokens NOT already used by a phrase
 *     match. This lets a long, rambling sentence still hit "bang ghi", "thu hoc phi" etc. The pair index is built from the
 *     dictionary only; no corpus text is involved.
 *  3. A template's score = sum of its taken matches + bag credit - negPenalty * (number of its `negative` phrases found).
 *  4. Decision: top score >= minScore AND top - second >= minMargin  -> that template, else null (abstain).
 *     Abstaining is the safe default: Home then falls back to its normal "no template" path.
 *  Parameters (minScore, minMargin, fuzz, negPenalty) are plain options; defaults were tuned on the DEV split only.
 *
 * DATA SHAPE (home-template-aliases.vi.json):
 *   { "templates": { "<templateId>": { "aliases": [["phrase", weight], ...], "aliasesEn": [[...]], "negative": ["phrase", ...] } } }
 *   weight 3 = unmistakable, 2 = strong, 1 = weak. Optional "devAdditions" arrays are bookkeeping only.
 */

export type WeightedPhrase = [string, number];
export interface AliasEntry { aliases?: WeightedPhrase[]; aliasesEn?: WeightedPhrase[]; negative?: string[] }
export interface AliasDictionary { templates: Record<string, AliasEntry> }

export interface MatcherOptions {
    minScore: number;     // minimum top score to answer
    minMargin: number;    // minimum gap between top and second template
    fuzz: number;         // multiplier for fuzzy (unordered) token overlap; 0 disables
    gapFactor: number;    // multiplier for 1-token-gap ordered match; 0 disables
    negPenalty: number;   // subtracted per negative phrase found for that template
    tokenWeight: number;  // multiplier for the bag-of-alias-words credit; 0 disables
    bagCap: number;       // maximum bag credit per template
    maxDf: number;        // words / pairs found in more than this many templates are ignored by the bag
}
export const DEFAULT_OPTIONS: MatcherOptions = { minScore: 3, minMargin: 1, fuzz: 0.4, gapFactor: 0.8, negPenalty: 4, tokenWeight: 0, bagCap: 6, maxDf: 3 };

export interface AliasMatch {
    templateId: string | null;
    best: string | null;        // top-scoring template even when the matcher abstains (for diagnostics / "did you mean")
    score: number;
    runnerUp: string | null;
    runnerUpScore: number;
    evidence: string[];         // phrases that fired for the winner (or for the best template when abstaining)
    reason: 'match' | 'below_min_score' | 'ambiguous' | 'empty';
}

// ---------- normalization ----------

/** Teencode / abbreviation tokens (applied AFTER accent folding, on whole tokens only). */
export const TEENCODE: Record<string, string> = {
    ko: 'khong', k: 'khong', hok: 'khong', hong: 'khong', kg: 'khong', khg: 'khong',
    dc: 'duoc', dk: 'duoc', dt: 'dien thoai', sdt: 'so dien thoai', mik: 'minh', mink: 'minh',
    vs: 'voi', j: 'gi', gj: 'gi', ntn: 'nhu the nao', nv: 'nhan vien', kh: 'khach hang',
    ds: 'danh sach', hs: 'ho so', bc: 'bao cao', cf: 'ca phe', fb: 'facebook', tn: 'tin nhan',
    lm: 'lam', ng: 'nguoi', trc: 'truoc', sp: 'san pham', vd: 'vi du', mn: 'moi nguoi',
    r: 'roi', z: 'vay', wa: 'qua', cx: 'cung', bn: 'bao nhieu', tl: 'tra loi', tt: 'thong tin',
    sx: 'san xuat', thg: 'thang', tg: 'thoi gian', ib: 'inbox', inb: 'inbox',     e: 'em', ae: 'anh em', nc: 'noi chuyen', ql: 'quan ly', hdsd: 'huong dan su dung',
    kd: 'kinh doanh', rui: 'roi', bit: 'biet', nhiu: 'nhieu', dg: 'dang', bt: 'binh thuong', gd: 'gia dinh', cty: 'cong ty',
};

export function foldAccents(s: string): string {
    return s.normalize('NFC').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function tokenize(text: string, expandTeencode = true): string[] {
    let s = foldAccents(text).replace(/\bm\.n\b/g, 'moi nguoi');   // "m.n" = mọi người
    s = s.replace(/(.)\1{2,}/g, '$1');                     // "khoooong" -> "khong"
    s = s.replace(/[^a-z0-9]+/g, ' ').trim();
    if (!s) return [];
    const out: string[] = [];
    for (const t of s.split(' ')) {
        const m = expandTeencode ? TEENCODE[t] : undefined;
        if (m) out.push(...m.split(' ')); else out.push(t);
    }
    return out;
}
export const normalize = (text: string): string => tokenize(text).join(' ');

// tokens that carry no topic information (used only for fuzzy overlap)
const STOP = new Set(['toi', 'minh', 'em', 'anh', 'chi', 'co', 'can', 'muon', 'lam', 'giup', 'cho', 'cua', 'va', 'la', 'cai', 'o', 'de',
    'mot', 'cac', 'nhung', 'the', 'nao', 'khong', 'duoc', 'bi', 'voi', 'ma', 'thi', 'se', 'da', 'dang', 'roi', 'ra', 'vao', 'tren', 'cua',
    'nay', 'kia', 'do', 'nua', 'qua', 'rat', 'hay', 'nen', 'viec', 'gi', 'sao', 'ai', 'tu', 'den', 've', 'theo', 'bang']);

// ---------- index ----------

interface IndexedPhrase { tokens: string[]; weight: number; raw: string; content: string[] }
export interface AliasIndex {
    templates: Map<string, { phrases: IndexedPhrase[]; negatives: string[][]; uni: Map<string, number>; bi: Map<string, number> }>;
    uniDf: Map<string, number>;
    biDf: Map<string, number>;
}

export function buildIndex(dict: AliasDictionary): AliasIndex {
    const templates: AliasIndex['templates'] = new Map();
    const uniDf = new Map<string, number>();
    const biDf = new Map<string, number>();
    for (const [id, e] of Object.entries(dict.templates)) {
        const seen = new Set<string>();
        const phrases: IndexedPhrase[] = [];
        for (const [raw, w] of [...(e.aliases ?? []), ...(e.aliasesEn ?? [])]) {
            const tokens = tokenize(raw);
            if (!tokens.length) continue;
            const key = tokens.join(' ');
            if (seen.has(key)) continue;
            seen.add(key);
            phrases.push({ tokens, weight: Number(w) || 1, raw, content: tokens.filter(t => !STOP.has(t)) });
        }
        const negatives = (e.negative ?? []).map(n => tokenize(n)).filter(t => t.length);
        const uni = new Map<string, number>();
        const bi = new Map<string, number>();
        for (const p of phrases) {
            const w = Math.min(p.weight, 3) / 3;
            for (const t of p.content) if (t.length > 1) uni.set(t, Math.max(uni.get(t) ?? 0, w));
            for (let i = 0; i + 1 < p.tokens.length; i++) {
                if (STOP.has(p.tokens[i]) && STOP.has(p.tokens[i + 1])) continue;
                const k = p.tokens[i] + ' ' + p.tokens[i + 1];
                bi.set(k, Math.max(bi.get(k) ?? 0, w));
            }
        }
        for (const k of uni.keys()) uniDf.set(k, (uniDf.get(k) ?? 0) + 1);
        for (const k of bi.keys()) biDf.set(k, (biDf.get(k) ?? 0) + 1);
        templates.set(id, { phrases, negatives, uni, bi });
    }
    return { templates, uniDf, biDf };
}

// ---------- matching ----------

const lengthBonus = (n: number) => Math.min(1 + 0.5 * (n - 1), 2.5);

/** all start indexes where `needle` occurs contiguously in `hay` */
function findContiguous(hay: string[], needle: string[]): number[] {
    const res: number[] = [];
    for (let i = 0; i + needle.length <= hay.length; i++) {
        let ok = true;
        for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) { ok = false; break; }
        if (ok) res.push(i);
    }
    return res;
}
/** ordered match with at most one skipped token between consecutive needle tokens; returns used positions or null */
function findGap1(hay: string[], needle: string[]): number[] | null {
    for (let start = 0; start < hay.length; start++) {
        if (hay[start] !== needle[0]) continue;
        const pos = [start];
        let cur = start;
        let ok = true;
        for (let j = 1; j < needle.length; j++) {
            if (hay[cur + 1] === needle[j]) cur += 1;
            else if (hay[cur + 2] === needle[j]) cur += 2;
            else { ok = false; break; }
            pos.push(cur);
        }
        if (ok) return pos;
    }
    return null;
}

interface Candidate { score: number; used: number[]; raw: string }

export function matchAlias(text: string, index: AliasIndex, opt: Partial<MatcherOptions> = {}): AliasMatch {
    const o = { ...DEFAULT_OPTIONS, ...opt };
    const hay = tokenize(text);
    if (!hay.length) return { templateId: null, best: null, score: 0, runnerUp: null, runnerUpScore: 0, evidence: [], reason: 'empty' };
    const hayStr = ' ' + hay.join(' ') + ' ';
    const hayContent = new Set(hay.filter(t => !STOP.has(t)));
    const scores: { id: string; score: number; evidence: string[] }[] = [];

    for (const [id, t] of index.templates) {
        const cands: Candidate[] = [];
        for (const p of t.phrases) {
            const n = p.tokens.length;
            const lb = lengthBonus(n);
            const hits = findContiguous(hay, p.tokens);
            if (hits.length) {
                cands.push({ score: p.weight * lb, used: p.tokens.map((_, k) => hits[0] + k), raw: p.raw });
                continue;
            }
            if (n >= 2 && o.gapFactor > 0) {
                const pos = findGap1(hay, p.tokens);
                if (pos) { cands.push({ score: o.gapFactor * p.weight * lb, used: pos, raw: p.raw + ' (gap)' }); continue; }
            }
            if (n >= 3 && o.fuzz > 0 && p.content.length >= 2) {
                const hit = p.content.filter(c => hayContent.has(c)).length;
                if (hit / p.content.length >= 0.75 && hit >= 2) {
                    const used: number[] = [];
                    hay.forEach((h, i) => { if (p.content.includes(h)) used.push(i); });
                    cands.push({ score: o.fuzz * p.weight * lb * (hit / p.content.length), used, raw: p.raw + ' (fuzzy)' });
                }
            }
        }
        cands.sort((a, b) => b.score - a.score);
        const taken = new Set<number>();
        let total = 0;
        const evidence: string[] = [];
        for (const c of cands) {
            if (c.used.some(u => taken.has(u))) continue;
            c.used.forEach(u => taken.add(u));
            total += c.score;
            evidence.push(`${c.raw}:${c.score.toFixed(1)}`);
        }
        if (o.tokenWeight > 0) {
            const N = index.templates.size;
            let bag = 0;
            const seenTok = new Set<string>();
            for (let i = 0; i < hay.length; i++) {
                if (taken.has(i)) continue;
                const u = hay[i];
                if (!seenTok.has(u) && t.uni.has(u)) {
                    const df = index.uniDf.get(u) ?? N;
                    if (df <= o.maxDf) { bag += 0.5 * t.uni.get(u)! * Math.log(N / df); evidence.push(`w:${u}`); }
                    seenTok.add(u);
                }
                if (i + 1 < hay.length && !taken.has(i + 1)) {
                    const k = u + ' ' + hay[i + 1];
                    if (!seenTok.has(k) && t.bi.has(k)) {
                        const df = index.biDf.get(k) ?? N;
                        if (df <= o.maxDf) { bag += t.bi.get(k)! * Math.log(N / df); evidence.push(`p:${k}`); }
                        seenTok.add(k);
                    }
                }
            }
            total += o.tokenWeight * Math.min(bag, o.bagCap);
        }
        for (const neg of t.negatives) {
            if (hayStr.includes(' ' + neg.join(' ') + ' ')) { total -= o.negPenalty; evidence.push(`NEG ${neg.join(' ')}`); }
        }
        if (total > 0) scores.push({ id, score: total, evidence });
    }
    scores.sort((a, b) => b.score - a.score);
    if (!scores.length) return { templateId: null, best: null, score: 0, runnerUp: null, runnerUpScore: 0, evidence: [], reason: 'below_min_score' };
    const top = scores[0];
    const second = scores[1];
    const base = { best: top.id, score: round(top.score), runnerUp: second?.id ?? null, runnerUpScore: round(second?.score ?? 0), evidence: top.evidence };
    if (top.score < o.minScore) return { templateId: null, ...base, reason: 'below_min_score' };
    if (second && top.score - second.score < o.minMargin) return { templateId: null, ...base, reason: 'ambiguous' };
    return { templateId: top.id, ...base, reason: 'match' };
}
const round = (x: number) => Math.round(x * 100) / 100;

/** Proposed final decision: existing strong match wins; otherwise the alias match; otherwise null. */
export function combine(existingStrongId: string | null, alias: AliasMatch): { id: string | null; source: 'existing' | 'alias' | 'none' } {
    if (existingStrongId) return { id: existingStrongId, source: 'existing' };
    if (alias.templateId) return { id: alias.templateId, source: 'alias' };
    return { id: null, source: 'none' };
}
