// Text Encoding Exception: Home assistive copy is localized.
import { useRef, useState } from 'react';
import type { HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import { assistantCopy } from './home-spec-ai-handoff';

export function HomeAssistantHandoff({
    language, prepare, buttonClass,
}: {
    language: HomeSpecLocale;
    prepare: () => { prompt: string; redacted: boolean };
    buttonClass: string;
}) {
    const copy = assistantCopy[language];
    const [draft, setDraft] = useState<ReturnType<typeof prepare> | null>(null);
    const [message, setMessage] = useState('');
    const editor = useRef<HTMLTextAreaElement>(null);

    function toggle() {
        setMessage('');
        setDraft(draft ? null : prepare());
    }

    async function copyPrompt() {
        if (!draft) return;
        try {
            await navigator.clipboard.writeText(draft.prompt);
            setMessage(copy.copied);
        } catch {
            editor.current?.focus();
            editor.current?.select();
            setMessage(copy.manual);
        }
    }

    return <div className="space-y-2">
        <button type="button" className={buttonClass} aria-expanded={Boolean(draft)} onClick={toggle}>
            {draft ? copy.hide : copy.action}
        </button>
        {draft && <section aria-label={copy.action} className="space-y-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/15">
            <ol className="list-decimal space-y-1 pl-5">{copy.steps.map(step => <li key={step}>{step}</li>)}</ol>
            <p className="font-semibold">{copy.privacy}</p>
            {draft.redacted && <p>{copy.redacted}</p>}
            <label className="block font-semibold">{copy.promptLabel}
                <textarea ref={editor} rows={8} value={draft.prompt}
                    onChange={event => {
                        setMessage('');
                        setDraft({ ...draft, prompt: event.target.value });
                    }}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal dark:border-white/15 dark:bg-[#111218]" />
            </label>
            <button type="button" className={buttonClass} onClick={() => void copyPrompt()} disabled={!draft.prompt.trim()}>{copy.copy}</button>
            {message && <p role="status">{message}</p>}
            <h3 className="font-semibold">{copy.checkTitle}</h3>
            <ul className="list-disc space-y-1 pl-5">{copy.checks.map(item => <li key={item}>{item}</li>)}</ul>
        </section>}
    </div>;
}
