export type TemplateIntentValue = string | string[] | number | boolean | null | undefined;

const TEMPLATE_PLACEHOLDER_PATTERN = /\[([A-Za-z0-9_]+)\]/g;

export function formatTemplateIntentValue(value: TemplateIntentValue, emptyValue = 'N/A'): string {
    if (Array.isArray(value)) {
        const joined = value.map(item => String(item).trim()).filter(Boolean).join(', ');
        return joined || emptyValue;
    }

    if (value === null || value === undefined) {
        return emptyValue;
    }

    const formatted = String(value).trim();
    return formatted || emptyValue;
}

export function renderTemplateIntent(
    intentPattern: string,
    values: Record<string, TemplateIntentValue>,
    emptyValue = 'N/A',
): string {
    return intentPattern.replace(
        TEMPLATE_PLACEHOLDER_PATTERN,
        (_placeholder, key: string) => formatTemplateIntentValue(values[key], emptyValue),
    );
}

export function hasTemplatePlaceholders(value: string): boolean {
    return TEMPLATE_PLACEHOLDER_PATTERN.test(value);
}
