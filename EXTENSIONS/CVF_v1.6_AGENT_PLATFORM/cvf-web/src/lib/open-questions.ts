export const OPEN_QUESTIONS_HEADING = 'Open questions for the user';
const LIMIT = 1600;
const SECTION_LIMIT = 1500;
const SECTIONS_KEPT = 3;
const TITLE = new RegExp(`^\\s*(#{1,6})?[\\s>*_\\-\\d.)]*${OPEN_QUESTIONS_HEADING}\\b`, 'i');

/** The latest sections titled "Open questions for the user" that go past `limit`. When the end is unclear, keeps more. */
function openQuestionsPast(content: string, limit: number): string {
    const kept: string[] = [];
    let section: string[] = [];
    let level = 0; // 0: outside a section, 7: title without # marks
    let inCode = false;
    let end = 0;
    const close = () => {
        const text = section.join('\n').trim();
        if (level && end > limit) kept.push(text.length > SECTION_LIMIT ? `${text.slice(0, SECTION_LIMIT)}...` : text);
        level = 0;
    };
    for (const line of content.split('\n')) {
        const title = TITLE.exec(line);
        const heading = inCode ? null : /^(#{1,6})\s+[*_]*(\d+[.)])?/.exec(line);
        if (title) {
            close();
            section = [];
            level = title[1]?.length ?? 7;
        } else if (level && heading && heading[1].length <= level && !(level === 7 && heading[2])) {
            close();
        }
        if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
        if (level) section.push(line);
        end += line.length + 1;
    }
    close();
    return kept.slice(-SECTIONS_KEPT).join('\n\n');
}

/** Shortens an earlier agent's output for the next prompt without losing its open questions. */
export function shortenHandoff(content: string): string {
    if (content.length <= LIMIT) return content;
    const head = `${content.slice(0, LIMIT)}...`;
    const questions = openQuestionsPast(content, LIMIT);
    return questions ? `${head}\n\n${questions}` : head;
}
