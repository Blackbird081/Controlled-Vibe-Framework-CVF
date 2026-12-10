'use client';
// Text Encoding Exception: this component presents the Vietnamese and English Home specification workflow.

import { useContext, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, FolderOpen, Plus } from 'lucide-react';
import { TechnicalDetails } from '@/components/TechnicalDetails';
import { HomeSpecAccountScope, useHomeSpecInput } from '@/lib/hooks/useHomeSpecInput';
import askBack from '@/data/home-ask-back.vi.json';
import { getHomeCommonQuestions, isHomeCommonQuestion } from '@/lib/home-spec-common-questions';
import { homeQuickActions as OUTCOME_WORKFLOW_REGISTRY, getHomeSpecFields, getLegacyHomeSpecFields, homeSpecOutcomeTitle, homeSpecTemplates, resolveHomeOutcomeId, type HomeSpecLocale } from '@/lib/home-spec-jev-catalog';
import { requestHomeSpecJev, type HomeSpecChoice, type HomeSpecFields } from '@/lib/home-spec-jev-client';
import { appendHomeSpecClarification } from '@/lib/home-spec-clarification';
import { HomeAssfSuggestion } from './HomeAssfSuggestion';
import { HomeSpecClarificationPanel, useHomeSpecClarification } from './HomeSpecClarification';
import { prepareHomeSpec, makeHomeGeneralTemplate, recordHomeSpecExport } from './home-spec-export';
import { findHomeSpecDeliverable } from './home-spec-deliverable';
import { homeSpecExternalRequest } from './home-spec-external-request';
import { isMessagingProject, isPersonalMessageRequest } from './home-spec-personal-message';
import { findPhysicalSafetyTrigger, PHYSICAL_SAFETY_GUIDANCE } from '@/lib/physical-safety';
import { isNewHomeSpecTask } from './home-spec-task';
import { HOME_TEXT_LIMIT, dedupeHomeReadableSections, formatHomeCharacterCount, homeSpecPreviewCopy } from './home-spec-readable';
import { buildHomeClarifyGuidance, homeRiskQuestions } from './home-spec-clarify-questions';
import { homeSpecPreflight, suggestHomeTemplate } from './home-spec-routing';
import { HomeTrackingTableDownload } from './HomeTrackingTableDownload';
import { inferTrackingTable, TRACKING_TEMPLATE_ID } from './home-tracking-table-schema';
import { HomeAssistantHandoff } from './HomeAssistantHandoff';
import { prepareAssistantDraft } from './home-spec-ai-handoff';

const action = 'cvf-control inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50';
const primary = action + ' bg-indigo-600 text-white hover:bg-indigo-700';
const secondary = action + ' border border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200';
const input = 'w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 dark:border-white/15 dark:bg-[#111218] dark:text-white';
const exportDescriptionCoverage = "From the user's description in Task (not entered separately)";

interface Props {
    language: HomeSpecLocale;
    initialTemplate?: string;
    selectionRequest?: { id: string; revision: number } | null;
    starterGoal?: string;
    onStarterGoalImported?: () => void;
    onStartNewWork?: () => void;
    library: ReactNode;
}

type Stage = 'describe' | 'clarify' | 'review' | 'candidates' | 'unmatched' | 'outside' | 'quick' | 'fields' | 'draft';
type Event = 'selection' | 'library' | 'no_match' | 'clarify' | 'export';

const copy = {
    vi: {
        title: 'Tạo bản mô tả yêu cầu',
        handoff: 'CVF giúp bạn viết rõ việc cần làm thành một bản mô tả yêu cầu. Để có sản phẩm, bạn dùng bản này với trợ lý AI của bạn, hoặc với các lựa chọn bên dưới.',
        goal: 'Bạn muốn tạo gì?', placeholder: 'Ví dụ: Viết quy trình bàn giao đơn hàng cho nhân viên mới.',
        quick: 'Làm ngay với trợ lý AI',
        quickSpec: 'Tạo bản mô tả yêu cầu',
        go: 'Tiếp tục', wait: 'Đang xử lý…', templates: 'Bắt đầu bằng loại kết quả', browse: 'Mở thư viện mẫu', close: 'Đóng thư viện mẫu',
        automatic: 'Gợi ý tự động', keywords: 'Gợi ý theo từ khóa', selection: 'Loại kết quả bạn chọn',
        direct: 'Khi bật gợi ý tự động, CVF gửi mô tả này đến dịch vụ gợi ý để tìm loại kết quả phù hợp.',
        clarify: 'Trợ lý cần biết thêm chi tiết nào?', noMatch: 'Không mẫu nào phù hợp',
        clarifyRequired: 'Bổ sung câu trả lời trước khi tiếp tục.', possible: 'Có thể phù hợp', genericInstead: 'Không mẫu nào phù hợp — tạo bản chung',
        unmatched: 'CVF chưa có mẫu cho việc này', makeGeneric: 'Tạo bản mô tả yêu cầu chung', genericTitle: 'Bản mô tả yêu cầu chung',
        outside: 'CVF không thực hiện hành động bên ngoài',
        outsideNext: 'Bạn có thể lập danh sách để tự thực hiện việc này.',
        outsideHelp: 'Lập danh sách việc tự làm',
        outsideDraftOnly: 'Tôi chỉ cần viết mô tả, không nhờ CVF làm việc này',
        outsideEdit: 'Sửa mô tả',
        outsideTrigger: 'Chi tiết trong mô tả hoặc câu trả lời cho thấy có thể đang xảy ra sự cố',
        outsideSafety: PHYSICAL_SAFETY_GUIDANCE.vi,
        genericFields: { goal: 'Mục tiêu', context: 'Bối cảnh', deliverable: 'Kết quả cần nhận', constraints: 'Giới hạn' },
        confirm: 'Dùng loại kết quả này', missing: 'Bổ sung thông tin còn thiếu', allSet: 'Bạn có thể xem lại bản mô tả yêu cầu.',
        review: 'Xem lại', edit: 'Sửa thông tin đã nhập',
        technical: 'Chi tiết kỹ thuật',
        draft: 'Bản mô tả yêu cầu nháp', specification: 'Bản mô tả yêu cầu',
        download: 'Tải tệp tiếng Anh cho trợ lý AI',
        startNew: 'Bắt đầu việc mới', discardDraft: 'Bạn muốn bỏ bản nháp chưa tải xuống và bắt đầu việc mới?',
        newTaskQuestion: 'Đây là việc mới phải không?',
        newTaskDetails: 'Việc mới sẽ bắt đầu với các ô trống. Bạn có thể mở lại việc chưa tải trong Bản nháp.',
        continueSameTask: 'Vẫn là việc này, giữ câu trả lời',
        continueNewTask: 'Tiếp tục với việc mới', keepCurrentTask: 'Quay lại việc trước', unfinishedDrafts: 'Bản nháp chưa tải',
        downloadPurpose: 'Dùng tệp này để giao việc cho trợ lý của bạn.',
        copy: 'Sao chép', copied: 'Đã sao chép bản mô tả yêu cầu.', copyFailed: 'Không sao chép được. Hãy tải tệp xuống.', howToText: 'Tải bản tóm tắt để kiểm tra mục tiêu, giới hạn và các chỗ còn thiếu. Khi đã thống nhất, gửi tệp tiếng Anh cho trợ lý AI thực hiện.',
        downloaded: 'Đã chuẩn bị tệp tải xuống.', downloadFailed: 'Chưa tải được bản mô tả yêu cầu. Hãy thử lại.',
        pick: 'Chọn loại kết quả', choose: 'Chọn một loại kết quả', under: 'Nhập ít nhất 8 ký tự.',
        disabled: 'Gợi ý tự động đang tắt. CVF dùng từ khóa để gợi ý.',
        unavailable: 'Dịch vụ gợi ý chưa phản hồi. CVF dùng từ khóa để gợi ý.',
        budget: 'Gợi ý tự động đã hết lượt hôm nay. CVF dùng từ khóa để gợi ý.',
        rate: 'Có quá nhiều yêu cầu gợi ý trong một phút. CVF dùng từ khóa để gợi ý.',
        fieldsFallback: 'CVF dùng danh sách thông tin của mẫu. Bỏ qua phần bạn đã nêu trong mô tả.',
        newFieldPlaceholder: 'Điền nếu thông tin này chưa có trong mô tả.',
        optionalQuestions: 'Thông tin bổ sung (không bắt buộc)',
        pasteCut: `Văn bản bạn vừa dán dài hơn giới hạn nên đã được rút gọn còn ${formatHomeCharacterCount(HOME_TEXT_LIMIT).split(' / ')[1]} ký tự. Hãy kiểm tra lại phần cuối.`,
        ...homeSpecPreviewCopy.vi,
    },
    en: {
        title: 'Create a specification',
        handoff: 'CVF helps you turn what you need into a clear specification. To get a finished result, use the specification with your own AI assistant or choose one of the options below.',
        goal: 'What do you want to create?', placeholder: 'For example, write an order handoff procedure for new staff.',
        quick: 'Work directly with AI assistant',
        quickSpec: 'Create specification',
        go: 'Continue', wait: 'Working…', templates: 'Start with an outcome', browse: 'Open template library', close: 'Close template library',
        automatic: 'Automatic suggestion', keywords: 'Keyword suggestion', selection: 'Your selected outcome',
        direct: 'When automatic suggestions are on, CVF sends this description to the suggestion service to find an outcome.',
        clarify: 'What other details should the assistant know?', noMatch: 'No suitable template',
        clarifyRequired: 'Add an answer before continuing.', possible: 'Could be a good fit', genericInstead: 'None fit — create a general specification',
        unmatched: 'CVF has no template for this task', makeGeneric: 'Create a general specification', genericTitle: 'General specification',
        outside: 'CVF cannot take actions outside this site',
        outsideNext: 'You can make a checklist to carry out this task yourself.',
        outsideHelp: 'Make a checklist to follow yourself',
        outsideDraftOnly: 'I only want to write a specification for this task',
        outsideEdit: 'Edit your description',
        outsideTrigger: 'This detail in your description or answers suggests there may be an incident',
        outsideSafety: PHYSICAL_SAFETY_GUIDANCE.en,
        genericFields: { goal: 'Goal', context: 'Context', deliverable: 'Deliverable', constraints: 'Constraints' },
        confirm: 'Use this outcome', missing: 'Add missing information', allSet: 'You can review the specification.',
        review: 'Review specification', edit: 'Edit entered information',
        technical: 'Technical details',
        draft: 'Specification draft', specification: 'Specification',
        download: 'Download specification',
        startNew: 'Start new work', discardDraft: 'Discard this draft with changes you have not downloaded and start new work?',
        newTaskQuestion: 'Is this a new task?',
        newTaskDetails: 'The new task starts with blank answers. You can reopen work you haven’t downloaded under Unfinished drafts.',
        continueSameTask: 'Same task, keep my answers',
        continueNewTask: 'Continue with the new task', keepCurrentTask: 'Go back to the previous task', unfinishedDrafts: 'Unfinished drafts',
        downloadPurpose: 'Use this file to hand the work over to your assistant.',
        copy: 'Copy', copied: 'Specification copied.', copyFailed: 'Could not copy. Download the file instead.', howToText: 'Paste the content or attach the file to your chosen AI assistant. Before handing it over, check the goal, entered details, limits, and missing information.',
        downloaded: 'Your download is ready.', downloadFailed: 'The specification could not be downloaded. Try again.',
        pick: 'Choose an outcome', choose: 'Select an outcome', under: 'Enter at least 8 characters.',
        disabled: 'Automatic suggestions are off. CVF is using keywords to suggest an outcome.',
        unavailable: 'The suggestion service did not respond. CVF is using keywords to suggest an outcome.',
        budget: 'Automatic suggestions reached their limit for today. CVF is using keywords to suggest an outcome.',
        rate: 'There were too many requests for suggestions in one minute. CVF is using keywords to suggest an outcome.',
        fieldsFallback: 'CVF is using the template’s input list. Skip any details already included in your description.',
        newFieldPlaceholder: 'Fill this in if it is missing from your description.',
        optionalQuestions: 'Optional details',
        pasteCut: `The text you pasted was longer than the limit, so it was shortened to ${formatHomeCharacterCount(HOME_TEXT_LIMIT).split(' / ')[1]} characters. Please check the end.`,
        ...homeSpecPreviewCopy.en,
    },
} as const;

function fallbackText(labels: typeof copy[HomeSpecLocale], reason?: string | null) {
    const code = reason?.toLowerCase() ?? '';
    if (code === 'rate_limit') return labels.rate;
    if (code.includes('budget') || code.includes('cap') || code.includes('limit')) return labels.budget;
    return code.includes('disabled') || code.includes('off') ? labels.disabled : labels.unavailable;
}

function isShortWritingOutcome(id: string) {
    return id === 'short_message' || id === 'email_template';
}

function homeSpecJevGoal(description: string, clarification: string) {
    if (!clarification) return description.slice(0, 1000);
    // Keep both answers inside the endpoint's existing 1000-character limit.
    const detail = clarification.slice(0, Math.max(499, 999 - description.length));
    return `${description.slice(0, 999 - detail.length)}\n${detail}`;
}

function clarifyAnswerValues(values: Record<string, string>) {
    return Object.entries(values).filter(([key]) => ['context', 'deliverable', 'constraints', 'childDataChoice',
        'healthDataChoice', 'personalDataChoice'].includes(key)).map(([, value]) => value);
}

function isUnknownAnswer(value: string | undefined) {
    return /^(?:chưa biết|không rõ|chua biet|khong ro|unknown|(?:i )?don['’]?t know)[.!]?$/iu.test(value?.trim() ?? '');
}

export function HomeSpecComposer(props: Props) {
    const accountScope = useContext(HomeSpecAccountScope)?.accountScope;
    return <HomeSpecWork key={accountScope ? `account:${accountScope}` : 'guest'} {...props} />;
}

function HomeOutsideChecklist({ language, goal, prominent = false }: {
    language: HomeSpecLocale; goal: string; prominent?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const vi = language === 'vi';
    return <div className="space-y-2">
        <button type="button" className={prominent ? primary : secondary} aria-expanded={open}
            aria-controls="home-outside-checklist" onClick={() => setOpen(!open)}>
            {copy[language].outsideHelp}
        </button>
        <div id="home-outside-checklist" className="space-y-2" hidden={!open}>
            <p className="whitespace-pre-wrap break-words">{goal.trim()}</p>
            <ol className="list-decimal space-y-1 pl-5">
                <li>{vi ? 'Ghi tên người hoặc nơi bạn cần liên hệ.' : 'Write down who to contact or where to go.'}</li>
                <li>{vi ? 'Kiểm tra nội dung, thời điểm và chi phí trước khi xác nhận.' : 'Check the details, timing, and cost before confirming.'}</li>
                <li>{vi ? 'Tự liên hệ hoặc thực hiện bằng công cụ bạn đang dùng.' : 'Make the contact or carry out the action yourself.'}</li>
            </ol>
        </div>
    </div>;
}

function HomeSpecWork({ language, initialTemplate, selectionRequest, starterGoal, onStarterGoalImported, onStartNewWork, library }: Props) {
    const t = copy[language];
    const homeAccount = useContext(HomeSpecAccountScope);
    const accountScope = homeAccount?.accountScope;
    const { input: savedInput, setInput, resetInput, startSeparateTask, restoreDraft } = useHomeSpecInput(accountScope);
    const { goal, extra, values } = savedInput;
    const [stage, setStage] = useState<Stage>('describe');
    // The field whose last paste was cut at the character limit; its notice stays until the text is shorter again.
    const [cutField, setCutField] = useState<string | null>(null);
    const [chosen, setChosen] = useState(initialTemplate ? resolveHomeOutcomeId(initialTemplate) ?? '' : '');
    const [keywordSuggestion, setKeywordSuggestion] = useState('');
    const [aliasSuggestion, setAliasSuggestion] = useState(false);
    const [jevChoice, setJevChoice] = useState(false);
    const [journeyChoiceId, setJourneyChoiceId] = useState<string>();
    const [clarificationAsked, setClarificationAsked] = useState(false);
    const [candidates, setCandidates] = useState<string[]>([]);
    const [generic, setGeneric] = useState(false);
    const [runId, setRunId] = useState<string>();
    const [jevSkillRunId, setJevSkillRunId] = useState<string>();
    const [suggestion, setSuggestion] = useState<{ key: string; skillId: string }>();
    const [libraryOpen, setLibraryOpen] = useState(false);
    const [missingFieldIds, setMissingFieldIds] = useState<Set<string> | null>(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [downloadReady, setDownloadReady] = useState(false);
    const [goalEdit, setGoalEdit] = useState<string | null>(null);
    const [confirmNewTask, setConfirmNewTask] = useState(false);
    const [outsideReason, setOutsideReason] = useState<'action' | 'hazard'>('action');
    const [draftOnlyGoal, setDraftOnlyGoal] = useState<string>();
    const [outsideTrigger, setOutsideTrigger] = useState<string | null>(null);
    const [editingOutside, setEditingOutside] = useState<{
        fields: { id: string; label: string }[];
        showExtra: boolean;
    } | null>(null);
    const [fieldPage, setFieldPage] = useState(0);
    const [prefilled, setPrefilled] = useState<string[]>([]);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const continueNewTaskRef = useRef<HTMLButtonElement>(null);
    const inFlight = useRef(false);
    const mounted = useRef(true);
    const description = goalEdit ?? goal;
    const draftOnly = draftOnlyGoal === description.trim();
    const clarificationText = [extra, ...clarifyAnswerValues(values)].filter(value => value.trim()).join('\n');
    const originalUserText = [goal, clarificationText].filter(value => value.trim()).join('\n');
    const jevGoal = homeSpecJevGoal(goal.trim(), clarificationText);
    const suggestionKey = `${runId}:${jevGoal}`;
    const suggestedAssfPackageId = suggestion?.key === suggestionKey ? suggestion.skillId : undefined;
    const outcomeTitle = generic ? t.genericTitle : homeSpecOutcomeTitle(chosen, language);
    const outcomeId = keywordSuggestion || chosen;
    const quickDescription = stage === 'describe' && !draftOnly && isPersonalMessageRequest(description) && !homeSpecExternalRequest(description, extra);
    const allowShortSuggestion = !isMessagingProject(goal);
    const quickSuggestion = !draftOnly && (isPersonalMessageRequest(goal)
        || (allowShortSuggestion && (jevChoice || Boolean(keywordSuggestion) && !aliasSuggestion) && isShortWritingOutcome(outcomeId)));
    const quickCandidates = !draftOnly && allowShortSuggestion && candidates.length > 0 && candidates.every(isShortWritingOutcome);
    const matchingPreset = OUTCOME_WORKFLOW_REGISTRY.find(item => item.templateId === outcomeId);
    const abbreviatedTitle = matchingPreset?.outcomeKey === 'create_prd' || matchingPreset?.outcomeKey === 'generate_sop'
        ? matchingPreset.title[language] : null;
    const templateFields = generic ? Object.entries(t.genericFields).map(([id, label]) => ({ id, label }))
        : getHomeSpecFields(chosen, language);
    const commonQuestions = getHomeCommonQuestions(language);
    const visibleCommonQuestions = commonQuestions.filter(field => !missingFieldIds || missingFieldIds.has(field.id));
    const fields = templateFields.filter(field => !isHomeCommonQuestion(field.id) && (!missingFieldIds || missingFieldIds.has(field.id)));
    const legacyFields = generic ? [] : getLegacyHomeSpecFields(chosen, language)
        .filter(field => !isHomeCommonQuestion(field.id) && !templateFields.some(current => current.id === field.id));
    const [clarifyFields, setClarifyFields] = useState<ReturnType<typeof buildHomeClarifyGuidance>['fields']>([]);
    const clarifyGuidance = buildHomeClarifyGuidance(language, originalUserText, values);
    const userDetails = [extra, ...Object.values(values)].filter(value => value.trim()).join('\n');
    const riskFields = homeRiskQuestions(language, [goal, userDetails].join('\n'));
    const intakeAnswers = [
        ...buildHomeClarifyGuidance(language, '').fields,
        ...riskFields,
    ].filter(field => !templateFields.some(candidate => candidate.id === field.id) && !isHomeCommonQuestion(field.id))
        .flatMap(field => values[field.id]?.trim()
            ? [{ ...field, value: values[field.id].trim() }] : []);
    const fieldQueue = [...riskFields, ...fields, ...visibleCommonQuestions];
    const filledFields = fieldQueue.filter(field => prefilled.includes(field.id));
    const fieldPages = [[...riskFields, ...fields], visibleCommonQuestions].flatMap(group => {
        const remaining = group.filter(field => !prefilled.includes(field.id));
        return Array.from({ length: Math.ceil(remaining.length / 3) }, (_, index) => remaining.slice(index * 3, index * 3 + 3));
    });
    const page = Math.min(fieldPage, Math.max(0, fieldPages.length - 1));
    const visibleFields = fieldPages[page] ?? [];
    const answers = [...templateFields.filter(field => !isHomeCommonQuestion(field.id)), ...legacyFields].flatMap(field => {
        const value = values[field.id]?.trim();
        return value ? [{ id: field.id, label: field.label, value }] : [];
    });
    const commonAnswers = commonQuestions.flatMap(field => {
        const value = values[field.id]?.trim() || (missingFieldIds && !missingFieldIds.has(field.id) ? t.fromUserContext : '');
        return value ? [{ id: field.id, label: field.label, value }] : [];
    });
    const previewSections = dedupeHomeReadableSections([
        { id: 'outcome', label: t.outcome, value: outcomeTitle },
        { id: 'request', label: t.description, value: goal.trim() },
        ...(extra.trim() ? [{ id: 'clarification', label: t.clarification, value: extra.trim() }] : []),
        ...answers.map(answer => ({ ...answer, id: `field-${answer.id}` })),
        ...intakeAnswers.map(answer => ({ ...answer, id: `intake-${answer.id}` })),
        ...commonAnswers.filter(answer => answer.id !== 'homeInputReferences'),
    ], [t.fromUserContext]);
    const referencesAnswer = commonAnswers.find(answer => answer.id === 'homeInputReferences')?.value;
    const exportTemplate = generic ? makeHomeGeneralTemplate('en', copy.en.genericTitle, copy.en.genericFields)
        : homeSpecTemplates.find(template => template.id === chosen);
    const exportFields = [...(exportTemplate?.fields ?? []), ...legacyFields, ...commonQuestions, ...riskFields, ...intakeAnswers];
    const enteredValues = Object.fromEntries(exportFields.flatMap(({ id }) =>
        values[id]?.trim() && !isUnknownAnswer(values[id]) ? [[id, values[id]]] : [],
    ));
    const coverageValues = { ...enteredValues, ...Object.fromEntries([...templateFields, ...commonQuestions].flatMap(({ id }) =>
        missingFieldIds && !missingFieldIds.has(id) && !enteredValues[id] && !isUnknownAnswer(values[id])
            ? [[id, exportDescriptionCoverage]] : [],
    )) };
    const packet = stage === 'draft' && exportTemplate
        ? prepareHomeSpec(exportTemplate, enteredValues, coverageValues, language, originalUserText, originalUserText,
            suggestedAssfPackageId, generic ? t.genericFields : undefined,
            { sections: previewSections.map(({ label, value }) => ({ label, value })), references: referencesAnswer,
                requestParts: [goal.trim(), extra.trim()].filter(Boolean) }) : undefined;
    const trackingDetails = [enteredValues.details, enteredValues.context, enteredValues.deliverable].filter(Boolean).join('\n');
    const trackingFollowUp = enteredValues.followUp ?? '';
    const trackingTable = packet && packet.riskLevel !== 'R4'
        ? inferTrackingTable(enteredValues.subject ?? '', trackingDetails, trackingFollowUp, originalUserText)
        : undefined;
    const trackingTemplate = exportTemplate?.id === TRACKING_TEMPLATE_ID;
    const agentMarkdown = packet?.markdown ?? '';
    const clarificationAnswers = Object.values(enteredValues);
    const canClarify = stage === 'draft' && !homeSpecExternalRequest(goal, [extra, ...clarificationAnswers].join('\n'));
    const clarification = useHomeSpecClarification(
        { language, goal, extra, answers: clarificationAnswers }, canClarify, homeAccount?.canUseSavedProviderKey,
    );
    const downloadMarkdown = appendHomeSpecClarification(agentMarkdown, clarification.result, language);
    const openQuestions = [...new Set([...(packet?.openQuestions ?? []),
        ...fieldQueue.filter(field => isUnknownAnswer(values[field.id])).map(field => field.label)])];

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (!selectionRequest) return;
        let active = true;
        queueMicrotask(() => {
            if (!active) return;
            const id = resolveHomeOutcomeId(selectionRequest.id);
            if (!id) return;
            setChosen(id);
            setKeywordSuggestion('');
            setAliasSuggestion(false);
            setJevChoice(false);
            setLibraryOpen(false);
            setStage('describe');
        });
        return () => { active = false; };
    }, [selectionRequest]);

    useEffect(() => {
        if (!accountScope || !starterGoal?.trim()) return;
        const preserved = setInput('goal', previous => {
            if (previous === starterGoal || previous.endsWith(`\n\n${starterGoal}`)) return previous;
            return previous ? `${previous}\n\n${starterGoal}` : starterGoal;
        });
        if (preserved) onStarterGoalImported?.();
    }, [accountScope, onStarterGoalImported, setInput, starterGoal]);

    async function perform(work: () => Promise<void>) {
        if (inFlight.current) return;
        inFlight.current = true;
        setBusy(true);
        setError('');
        try { await work(); }
        finally { inFlight.current = false; setBusy(false); }
    }

    function feedback(event: Event, templateId?: string, journey = runId) {
        if (journey) return requestHomeSpecJev({ action: 'feedback', runId: journey, event, ...(templateId ? { templateId } : {}) });
        return Promise.resolve(null);
    }

    function askForDetail(journey?: string, alreadyAsked = clarificationAsked) {
        if (alreadyAsked || !clarifyGuidance.fields.length) {
            setStage('unmatched');
            return;
        }
        setClarificationAsked(true);
        setClarifyFields(clarifyGuidance.fields);
        setStage('clarify');
        if (journey) void feedback('clarify', undefined, journey);
    }

    function routeByKeywords(text: string, journey: string | undefined, alreadyAsked: boolean) {
        const suggested = suggestHomeTemplate(text);
        setJevChoice(false);
        setChosen('');
        setKeywordSuggestion(suggested?.id ?? '');
        setAliasSuggestion(suggested?.source === 'alias');
        if (suggested) setStage('review');
        else askForDetail(journey, alreadyAsked);
    }

    function submitGoal(event: FormEvent) {
        event.preventDefault();
        if (inFlight.current) return;
        if (stage === 'clarify' && !extra.trim() && !clarifyFields.some(field => values[field.id]?.trim())) {
            setError(t.clarifyRequired);
            return;
        }
        const newTask = stage === 'describe' && !editingOutside && goalEdit !== null && isNewHomeSpecTask(goal, description);
        if (newTask && description.trim().length >= 8) {
            setConfirmNewTask(true);
            setError('');
            requestAnimationFrame(() => continueNewTaskRef.current?.focus());
            return;
        }
        continueGoal();
    }

    function continueGoal(action: 'route' | 'new' | 'resume' | 'draft-only' = 'route') {
        const newTask = action === 'new';
        const nextExtra = newTask ? '' : extra.trim();
        const currentDetails = newTask ? '' : [extra, ...Object.entries(values)
            .filter(([id, value]) => id !== 'goal' || value !== goal.trim()).map(([, value]) => value)].join('\n');
        const userText = [description.trim(), nextExtra].filter(Boolean).join('\n');
        if (userText.length < 8) { setError(t.under); return; }
        if (stage === 'describe' && description.trim().length < 8) { setError(t.under); return; }
        setConfirmNewTask(false);
        setEditingOutside(null);
        if (newTask) {
            startSeparateTask(description);
            resetJourney(chosen);
        } else if (goalEdit !== null) {
            setInput('goal', description);
            if (values.goal === goal.trim()) setInput('values', { ...values, goal: description.trim() });
            setGoalEdit(null);
        }
        const preflight = homeSpecPreflight(description, currentDetails);
        const draftOnlyRequested = action === 'draft-only' && stage === 'outside' && outsideReason === 'action';
        const writingOnly = !newTask && (draftOnly || draftOnlyRequested);
        if (preflight.external === 'hazard' || (preflight.external === 'action' && !writingOnly)) {
            setLibraryOpen(false);
            showOutside(preflight.external, description, currentDetails);
            return;
        }
        if (draftOnlyRequested) setDraftOnlyGoal(description.trim());
        if (action === 'resume' && resumeDraftOutcome(savedInput.templateId)) return;
        if (!chosen && preflight.personalMessage && !writingOnly) {
            setLibraryOpen(false);
            setNotice('');
            showStage('quick');
            return;
        }
        const alreadyAsked = !newTask && clarificationAsked;
        const submittedGoal = homeSpecJevGoal(description.trim(), newTask ? '' : clarificationText);
        void perform(async () => {
            setLibraryOpen(false);
            if ((stage === 'describe' || draftOnlyRequested) && chosen) { setStage('review'); return; }
            setNotice('');
            const choice = await requestHomeSpecJev<HomeSpecChoice>({ action: 'choose', goal: submittedGoal });
            setRunId(choice?.runId);
            setJevSkillRunId(choice?.decision !== 'fallback' ? choice?.runId : undefined);
            if (choice?.decision === 'preselect' && choice.templateId && homeSpecOutcomeTitle(choice.templateId, language)) {
                setCandidates([]);
                setAliasSuggestion(false);
                setJourneyChoiceId(choice.templateId);
                setChosen(resolveHomeOutcomeId(choice.templateId) ?? '');
                setJevChoice(true);
                setStage('review');
            } else if (choice?.decision === 'clarify') {
                const offered = (choice.topNoMatch ? [] : choice.candidates ?? []).slice(0, 3).map(id => resolveHomeOutcomeId(id)).filter((id): id is string => id !== null);
                setCandidates(offered);
                if (choice.topNoMatch) {
                    setStage('unmatched');
                } else if (alreadyAsked && offered.length) {
                    setStage('candidates');
                } else askForDetail(choice.runId, alreadyAsked);
            } else {
                setCandidates([]);
                setNotice(fallbackText(t, choice?.fallback));
                routeByKeywords([userText, ...(!newTask ? Object.values(values) : [])].join('\n'), choice?.runId, alreadyAsked);
            }
        });
    }

    function toggleLibrary() {
        void perform(async () => {
            if (!libraryOpen && runId && stage !== 'describe' && !await feedback('library')) {
                setRunId(undefined);
            }
            setLibraryOpen(!libraryOpen);
        });
    }

    function chooseTemplate(id: string) {
        if (stage === 'clarify' && stopForOutside(goal, userDetails)) return;
        setChosen(id);
        setKeywordSuggestion('');
        setAliasSuggestion(false);
        if (stage !== 'describe') {
            setJevChoice(false);
            setLibraryOpen(false);
            setStage('review');
            void feedback('selection', id);
        } else {
            inputRef.current?.focus();
        }
    }

    function rejectOutcome() {
        void perform(async () => {
            await feedback('no_match');
            setJevChoice(false);
            setChosen('');
            setKeywordSuggestion('');
            setAliasSuggestion(false);
            askForDetail(runId);
        });
    }

    function confirmOutcome() {
        if (stopForOutside(goal, userDetails)) return;
        void perform(async () => {
            const templateId = keywordSuggestion || chosen;
            const journeyTemplateId = jevChoice && journeyChoiceId && resolveHomeOutcomeId(journeyChoiceId) === templateId ? journeyChoiceId : templateId;
            setChosen(templateId);
            setKeywordSuggestion('');
            setAliasSuggestion(false);
            setLibraryOpen(false);
            await feedback('selection', journeyTemplateId);
            const local = getHomeSpecFields(templateId, language);
            const result = runId ? await requestHomeSpecJev<HomeSpecFields>({ action: 'fields', runId, templateId: journeyTemplateId, goal: jevGoal }) : null;
            if (!result?.fallback && Array.isArray(result?.missing)
                && result.missing.every(field => local.some(item => item.id === field?.id) || isHomeCommonQuestion(field?.id))) {
                setMissingFieldIds(new Set(result.missing.map(field => field.id)));
            } else {
                setMissingFieldIds(null);
                if (runId || local.length) setNotice(t.fieldsFallback);
            }
            setInput('templateId', templateId);
            openFields(values);
        });
    }

    function startGeneric() {
        if (stopForOutside(goal, userDetails)) return;
        setGeneric(true);
        setLibraryOpen(false);
        setNotice('');
        const seeded: Record<string, string> = { ...values, goal: values.goal?.trim() || goal.trim() };
        const statements = originalUserText.split(/[\n;.!?]+/).map(text => text.trim()).filter(Boolean);
        const seeds: Record<string, string | undefined> = {
            deliverable: findHomeSpecDeliverable(statements),
            context: statements.find(text => /^(?:context|background|bối cảnh)\s*:/iu.test(text)),
            constraints: statements.find(text => /^(?:constraints?|limits?|budget|giới hạn|ngân sách)\s*:/iu.test(text)),
        };
        for (const [field, answer] of Object.entries(seeds)) {
            if (!seeded[field]?.trim() && answer) seeded[field] = answer;
        }
        setMissingFieldIds(null);
        setInput('values', seeded);
        setInput('templateId', 'home-general');
        openFields(seeded);
    }

    function openFields(answers: Record<string, string>) {
        setPrefilled(Object.entries(answers).filter(([, value]) => value.trim()).map(([id]) => id));
        setFieldPage(0);
        showStage('fields');
    }

    function download() {
        setError('');
        try {
            if (!exportTemplate || !packet) throw new Error('Missing Home specification');
            const date = new Date().toISOString().slice(0, 10);
            const filename = `cvf-spec-${exportTemplate.id}-${date}.md`;
            const url = URL.createObjectURL(new Blob([downloadMarkdown], { type: 'text/markdown;charset=utf-8' }));
            const link = Object.assign(document.createElement('a'), { href: url, download: filename });
            try { link.click(); }
            finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
            setInput('downloadedTemplate', exportTemplate.id);
            setDownloadReady(true);
            setNotice(t.downloaded);
            recordHomeSpecExport(accountScope, { runId, tier: 'local' });
            void feedback('export');
        } catch {
            setNotice('');
            setError(t.downloadFailed);
        }
    }

    async function copySpec() {
        try { await navigator.clipboard.writeText(downloadMarkdown); setNotice(t.copied); setError(''); }
        catch { setError(t.copyFailed); }
    }

    function reviewDetails() {
        if (!stopForOutside(goal, userDetails)) showStage('draft');
    }

    function stopForOutside(request: string, detail: string) {
        const outside = homeSpecExternalRequest(request, detail);
        if (!outside || (outside === 'action' && draftOnlyGoal === request.trim())) return false;
        showOutside(outside, request, detail);
        return true;
    }

    function showOutside(reason: 'action' | 'hazard', request: string, detail: string) {
        setOutsideReason(reason);
        setOutsideTrigger(reason === 'hazard' ? findPhysicalSafetyTrigger(request, detail) : null);
        showStage('outside');
    }

    function editOutside() {
        const retained = new Map([
            ...clarifyFields, ...riskFields, ...templateFields, ...legacyFields, ...commonQuestions,
        ].filter(field => values[field.id]?.trim() && !(field.id === 'goal' && values.goal === goal.trim()))
            .map(field => [field.id, field]));
        setEditingOutside({ fields: [...retained.values()], showExtra: Boolean(extra.trim()) });
        showStage('describe');
        requestAnimationFrame(() => inputRef.current?.focus());
    }

    function downloadSummary() {
        const summary = [
            ...previewSections.map(section => `## ${section.label}\n\n${section.value}`),
            `## ${t.userWillSupply}\n\n${referencesAnswer || t.noMaterials}`,
            `## ${t.openQuestions}\n\n${openQuestions.length ? openQuestions.map(question => '- ' + question).join('\n') : t.nothingOpen}`,
            ...(packet?.noPreviewNotice ? [`## ${packet.noPreviewNotice.title}\n\n${packet.noPreviewNotice.text}`] : []),
        ].join('\n\n');
        const url = URL.createObjectURL(new Blob([summary + '\n'], { type: 'text/markdown;charset=utf-8' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: `cvf-summary-${language}.md` });
        try { link.click(); }
        finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
    }

    function notePaste(key: string, event: ClipboardEvent<HTMLTextAreaElement>) {
        const box = event.currentTarget;
        const kept = box.value.length - Math.abs(box.selectionEnd - box.selectionStart);
        const cut = kept + event.clipboardData.getData('text').length > HOME_TEXT_LIMIT;
        setCutField(current => cut ? key : current === key ? null : current);
    }

    function noteLength(key: string, length: number) {
        if (length < HOME_TEXT_LIMIT) setCutField(current => current === key ? null : current);
    }

    function characterCount(key: string, length: number) {
        return (<div className="text-right text-sm text-slate-600 dark:text-slate-300">
            <p id={`${key}-count`} data-testid={`${key}-count`}>{formatHomeCharacterCount(length)}</p>
            {cutField === key && <p role="status" data-testid={`${key}-cut`} className="font-medium">{t.pasteCut}</p>}
        </div>);
    }

    function renderField(field: { id: string; label: string; help?: string }, clarificationIndex?: number) {
        const id = clarificationIndex === 0 ? 'home-spec-clarify' : `home-spec-field-${field.id}`;
        const helpId = field.help ? `${id}-help` : undefined;
        const long = field.id === 'goal' || clarificationIndex !== undefined;
        return (<div className="space-y-1" key={field.id}>
            <label htmlFor={id} className="block font-medium">{field.label}</label>
            <textarea id={id} className={input} rows={2} maxLength={long ? HOME_TEXT_LIMIT : 1000} aria-describedby={[helpId, long ? `${id}-count` : undefined].filter(Boolean).join(' ') || undefined} placeholder={t.newFieldPlaceholder} value={values[field.id] ?? ''}
                onPaste={long ? e => notePaste(id, e) : undefined}
                onChange={e => {
                    const value = e.target.value;
                    if (long) noteLength(id, value.length);
                    setInput('values', previous => ({ ...previous, [field.id]: value }));
                }} />
            {long && characterCount(id, (values[field.id] ?? '').length)}
            {field.help && <p id={helpId} className="text-sm text-slate-600 dark:text-slate-300">{field.help}</p>}
        </div>);
    }

    function showStage(next: Stage) {
        if (next !== 'draft') clarification.clear();
        setError('');
        setNotice('');
        setStage(next);
    }

    function openAssistant(assistantDraft: string) {
        if (draftOnly) return;
        if (stage !== 'outside' && stopForOutside(description, userDetails)) return;
        window.dispatchEvent(new CustomEvent('cvf:openAgent', { detail: { draft: assistantDraft } }));
    }

    function resetJourney(templateId = '') {
        clarification.clear();
        setStage('describe');
        setChosen(templateId);
        setKeywordSuggestion('');
        setAliasSuggestion(false);
        setJevChoice(false);
        setJourneyChoiceId(undefined);
        setClarificationAsked(false);
        setCandidates([]);
        setGeneric(false);
        setRunId(undefined);
        setJevSkillRunId(undefined);
        setSuggestion(undefined);
        setLibraryOpen(false);
        setMissingFieldIds(null);
        setNotice('');
        setError('');
        setDownloadReady(false);
        setGoalEdit(null);
        setConfirmNewTask(false);
        setEditingOutside(null);
        setDraftOnlyGoal(undefined);
        setFieldPage(0);
        setPrefilled([]);
        setClarifyFields([]);
    }

    function startNewWork() {
        if (inFlight.current) return;
        const selection = generic ? 'home-general' : keywordSuggestion || chosen;
        const hasDraft = [description, goal, extra, ...Object.values(values)].some(value => value.trim());
        const downloadedForThisOutcome = goalEdit === null && savedInput.downloadedTemplate
            && (!selection || selection === savedInput.downloadedTemplate);
        if (hasDraft && !downloadedForThisOutcome && !window.confirm(t.discardDraft)) return;
        resetInput();
        resetJourney();
        onStartNewWork?.();
        requestAnimationFrame(() => inputRef.current?.focus());
    }

    function changeDescription(value: string) {
        setDraftOnlyGoal(undefined);
        if (editingOutside || savedInput.templateId || [extra, ...Object.values(values)].some(answer => answer.trim())) {
            setGoalEdit(value === goal ? null : value);
        } else {
            setInput('goal', value);
        }
        setConfirmNewTask(false);
    }

    function resumeDraftOutcome(savedTemplateId?: string) {
        const isGeneral = savedTemplateId === 'home-general';
        const templateId = isGeneral ? '' : resolveHomeOutcomeId(savedTemplateId ?? '') ?? '';
        if (!isGeneral && !templateId) return false;
        resetJourney(templateId);
        setGeneric(isGeneral);
        openFields(values);
        return true;
    }

    function reopenDraft(index: number) {
        const saved = savedInput.unfinishedDrafts[index];
        restoreDraft(saved, index);
        if (!resumeDraftOutcome(saved.templateId)) resetJourney();
    }

    return (
        <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6" data-testid="home-spec-composer">
            <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                    <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">{t.title}</h1>
                    {stage === 'describe' && <p className="text-sm text-slate-600 dark:text-slate-300">{t.handoff}</p>}
                </div>
                <button type="button" className={primary} onClick={startNewWork} disabled={busy}>
                    <Plus size={17} aria-hidden="true" />{t.startNew}
                </button>
            </header>
            <section className="cvf-surface space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-white/10 sm:p-5" aria-busy={busy}>
                {stage === 'describe' && <form onSubmit={submitGoal} className="space-y-3">
                    <label htmlFor="home-spec-goal" className="block font-semibold">{t.goal}</label>
                    <textarea ref={inputRef} id="home-spec-goal" className={input} rows={4} value={description} onPaste={e => notePaste('home-spec-goal', e)} onChange={e => { noteLength('home-spec-goal', e.target.value.length); changeDescription(e.target.value); }} maxLength={HOME_TEXT_LIMIT} aria-describedby="home-spec-goal-count" placeholder={t.placeholder} disabled={busy} />
                    {characterCount('home-spec-goal', description.length)}
                    {editingOutside && (editingOutside.showExtra || editingOutside.fields.length > 0) && <TechnicalDetails label={t.edit}>
                        <div className="space-y-2">
                            {editingOutside.showExtra && <label className="block space-y-1">
                                <span>{t.clarification}</span>
                                <textarea className={input} rows={2} value={extra} maxLength={HOME_TEXT_LIMIT}
                                    onChange={e => setInput('extra', e.target.value)} />
                            </label>}
                            {editingOutside.fields.map(field => renderField(field))}
                        </div>
                    </TechnicalDetails>}
                    {chosen && <p className="text-sm">{t.selection} <strong>{homeSpecOutcomeTitle(chosen, language)}</strong></p>}
                    <p className="text-sm text-slate-600 dark:text-slate-300">{t.direct}</p>
                    {confirmNewTask ? <div className="space-y-2" role="group" aria-labelledby="home-spec-new-task-question">
                        <h2 id="home-spec-new-task-question" className="font-semibold">{t.newTaskQuestion}</h2>
                        <p className="text-sm">{t.newTaskDetails}</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" ref={continueNewTaskRef} className={primary} onClick={() => continueGoal('new')}>{t.continueNewTask}</button>
                            <button type="button" className={secondary} onClick={() => continueGoal('resume')}>{t.continueSameTask}</button>
                            <button type="button" className={secondary} onClick={() => {
                                setGoalEdit(null);
                                setConfirmNewTask(false);
                                inputRef.current?.focus();
                            }}>{t.keepCurrentTask}</button>
                        </div>
                    </div> : <div className="flex flex-wrap gap-2">
                        {quickDescription && <button type="button" className={primary} onClick={() => openAssistant(description)}>{t.quick}</button>}
                        <button className={quickDescription ? secondary : primary} disabled={busy}>{busy ? t.wait : t.go}<ArrowRight size={16} aria-hidden="true" /></button>
                        {!quickDescription && !draftOnly && <button type="button" className={secondary} onClick={() => openAssistant(description)}>{t.quick}</button>}
                    </div>}
                </form>}
                {stage === 'describe' && savedInput.unfinishedDrafts.length > 0 && <details>
                    <summary className="cursor-pointer font-medium">{t.unfinishedDrafts}</summary>
                    <ul className="mt-2 space-y-2">{savedInput.unfinishedDrafts.map((saved, index) => <li key={index}>
                        <button type="button" className={secondary + ' max-w-full break-words text-left'} onClick={() => reopenDraft(index)} disabled={busy}>{saved.goal}</button>
                    </li>)}</ul>
                </details>}
                {stage === 'clarify' && <form onSubmit={submitGoal} aria-labelledby="home-clarify-title" className="space-y-3">
                    <h2 id="home-clarify-title" className="block font-semibold">{t.clarify}</h2>
                    <div id="home-spec-clarify-guidance" className="space-y-1 text-sm text-slate-700 dark:text-slate-200">
                        <p className="text-slate-600 dark:text-slate-300">{clarifyGuidance.hint}</p>
                    </div>
                    {clarifyFields.map(renderField)}
                    {extra && <p className="whitespace-pre-wrap">{extra}</p>}
                    <button className={primary} disabled={busy}>{busy ? t.wait : t.go}</button>
                    <button type="button" className={secondary} onClick={startGeneric}>
                        {language === 'vi' ? 'Bỏ qua câu hỏi và soạn bản chung' : 'Skip questions and draft a general specification'}
                    </button>
                </form>}
                {stage === 'review' && <div className="space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">{jevChoice ? t.automatic : aliasSuggestion
                        ? language === 'vi' ? 'Mẫu gợi ý cho yêu cầu của bạn' : 'Suggested template for your request'
                        : keywordSuggestion ? t.keywords : t.selection}</p>
                    <h2 className="text-lg font-semibold">{homeSpecOutcomeTitle(outcomeId, language)}</h2>
                    <div className="flex flex-wrap gap-2">
                        {quickSuggestion && <button type="button" className={primary} onClick={() => openAssistant(originalUserText)} disabled={busy}>{t.quick}</button>}
                        <button type="button" className={quickSuggestion ? secondary : primary} onClick={confirmOutcome} disabled={busy}>{busy ? t.wait : quickSuggestion ? t.quickSpec : t.confirm}</button>
                        <button type="button" className={secondary} onClick={rejectOutcome} disabled={busy}>{t.noMatch}</button>
                    </div>
                    {abbreviatedTitle && <TechnicalDetails label={t.technical}><p>{abbreviatedTitle}</p></TechnicalDetails>}
                </div>}
                {stage === 'unmatched' && <div className="space-y-3" aria-live="polite">
                    <h2 className="text-lg font-semibold">{t.unmatched}</h2>
                    <button type="button" className={primary} onClick={startGeneric} disabled={busy}>{t.makeGeneric}</button>
                    <HomeOutsideChecklist language={language} goal={goal} />
                </div>}
                {stage === 'quick' && <div className="flex flex-wrap gap-2" aria-live="polite">
                    <button type="button" className={primary} onClick={() => openAssistant(originalUserText)}>{t.quick}</button>
                    <button type="button" className={secondary} onClick={startGeneric}>{t.quickSpec}</button>
                </div>}
                {stage === 'outside' && <div className="space-y-3" aria-live="polite">
                    <h2 className="text-lg font-semibold">{outsideReason === 'hazard'
                        ? language === 'vi' ? 'Ưu tiên an toàn ngay' : 'Get to safety first' : t.outside}</h2>
                    {outsideReason === 'hazard' ? <>
                        <div className="flex flex-wrap gap-2">
                            <a className={primary} href="tel:114">{language === 'vi' ? askBack.physical_danger.labels[0] : 'Call fire services (114 in Vietnam)'}</a>
                            <a className={secondary} href="tel:115">{language === 'vi' ? askBack.physical_danger.labels[1] : 'Call medical services (115 in Vietnam)'}</a>
                        </div>
                        {outsideTrigger && <p className="break-words">{t.outsideTrigger} “<strong>{outsideTrigger}</strong>”</p>}
                        <p className="font-medium">{t.outsideSafety}</p>
                    </> : <p>{t.outsideNext}</p>}
                    <div className="flex flex-wrap gap-2">
                        {outsideReason === 'action' && <button type="button" className={primary} onClick={() => continueGoal('draft-only')} disabled={busy}>
                            {t.outsideDraftOnly}
                        </button>}
                        <button type="button" className={secondary} onClick={editOutside}>{t.outsideEdit}</button>
                    </div>
                    {outsideReason === 'action' && <HomeOutsideChecklist language={language} goal={goal} prominent />}
                </div>}
                {(stage === 'candidates' || stage === 'clarify' && candidates.length > 0) && <div className="space-y-3" aria-live="polite">
                    <h2 className="text-lg font-semibold">{t.possible}</h2>
                    {quickCandidates && <button type="button" className={primary} onClick={() => openAssistant(originalUserText)} disabled={busy}>{t.quick}</button>}
                    <div className="flex flex-wrap gap-2">{candidates.map(id => <button type="button" className={secondary} key={id} onClick={() => chooseTemplate(id)} disabled={busy}>{homeSpecOutcomeTitle(id, language)}</button>)}</div>
                    <button type="button" className={secondary} onClick={startGeneric} disabled={busy}>{t.genericInstead}</button>
                </div>}
                {stage === 'fields' && <div className="space-y-3">
                    <h2 className="font-semibold">{generic ? t.genericTitle : visibleFields.length ? t.missing : t.allSet}</h2>
                    {visibleFields.map(field => renderField(field))}
                    {filledFields.length > 0 && (
                        <TechnicalDetails label={language === 'vi' ? 'Chỉnh thông tin đã điền' : 'Edit filled-in details'}>
                            {filledFields.map(field => renderField(field))}
                        </TechnicalDetails>
                    )}
                    {page > 0 && <button type="button" className={secondary} onClick={() => setFieldPage(page - 1)}>
                        {language === 'vi' ? 'Câu hỏi trước' : 'Previous questions'}
                    </button>}
                    {page + 1 < fieldPages.length && <button type="button" className={secondary} onClick={() => setFieldPage(page + 1)}>
                        {language === 'vi' ? 'Câu hỏi tiếp theo' : 'Next questions'}
                    </button>}
                    <button type="button" className={primary} onClick={reviewDetails}>{t.review}</button>
                </div>}
                {stage === 'draft' && <div className="space-y-3">
                    <h2 className="font-semibold">{t.draft}</h2>
                    <article aria-label={t.specification} className="min-w-0 space-y-4 break-words text-sm leading-relaxed">
                        <section className="space-y-3">
                            <h3 className="font-semibold">{t.provided}</h3>
                            {previewSections.map(section => <div key={section.id}>
                                <h4 className="font-semibold">{section.label}</h4>
                                <p className="mt-1 whitespace-pre-wrap">{section.value}</p>
                            </div>)}
                        </section>
                        <section>
                            <h3 className="font-semibold">{t.userWillSupply}</h3>
                            <p className="whitespace-pre-wrap">{referencesAnswer || t.noMaterials}</p>
                        </section>
                        <section>
                            <h3 className="font-semibold">{t.openQuestions}</h3>
                            <p>{openQuestions.length ? t.checkOpen : t.nothingOpen}</p>
                            {openQuestions.length > 0 && <ul className="list-disc space-y-1 pl-5">
                                {openQuestions.map(question => <li key={question}>{question}</li>)}
                            </ul>}
                        </section>
                        {packet?.noPreviewNotice && <section>
                            <h3 className="font-semibold">{packet.noPreviewNotice.title}</h3>
                            <p>{packet.noPreviewNotice.text}</p>
                        </section>}
                    </article>
                    {canClarify && clarification.result && <HomeSpecClarificationPanel language={language} result={clarification.result} />}
                    <div className="space-y-1"><h3 id="home-spec-how-to" className="font-semibold">{t.howTo}</h3>
                        <p className="text-sm">{t.handoff}</p>
                        <p className="text-sm">{t.howToText}</p>
                    </div>
                    {trackingTable && (trackingTemplate || trackingTable.profile !== 'general') && <HomeTrackingTableDownload
                        language={language} initialOptions={trackingTable} details={trackingDetails} followUp={trackingFollowUp}
                        buttonClass={primary} suggested={!trackingTemplate} />}
                    {packet && packet.riskLevel !== 'R4' && exportTemplate && <HomeAssistantHandoff
                        language={language} buttonClass={secondary} prepare={() => prepareAssistantDraft({
                            template: exportTemplate, enteredValues, coverageValues, language, originalText: originalUserText,
                            suggestedAssfPackageId, genericFieldLabels: generic ? t.genericFields : undefined,
                            sections: previewSections, references: referencesAnswer,
                        })} />}
                    {runId && runId === jevSkillRunId && (
                        <HomeAssfSuggestion key={suggestionKey} runId={runId} goal={jevGoal} language={language}
                            onSuggestion={skillId => setSuggestion({ key: suggestionKey, skillId })} />
                    )}
                    <TechnicalDetails label={t.technical} testId="home-spec-agent-details">
                        <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-mono text-xs">{agentMarkdown}</pre>
                    </TechnicalDetails>
                    <p id="home-spec-download-purpose" className="text-sm text-slate-600 dark:text-slate-300">{t.downloadPurpose}</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-labelledby="home-spec-how-to">
                        <button type="button" className={secondary} onClick={downloadSummary}>
                            {language === 'vi' ? 'Tải bản tóm tắt tiếng Việt' : 'Download the English summary'}
                        </button>
                        <button type="button" className={secondary} onClick={() => void copySpec()}>{t.copy}</button>
                        <button type="button" className={primary} aria-describedby="home-spec-download-purpose" onClick={download}><Download size={17} aria-hidden="true" />{t.download}</button>
                        {canClarify && <button type="button" className={secondary} onClick={() => void clarification.clarify()}
                            aria-describedby={clarification.message ? 'home-clarification-status' : undefined} disabled={clarification.disabled}>{clarification.label}</button>}
                        <button type="button" className={secondary} onClick={() => openFields({})} disabled={busy}>{t.edit}</button>
                    </div>
                    {canClarify && clarification.message && <p id="home-clarification-status" role="status" className="text-sm text-slate-600 dark:text-slate-300">
                        {clarification.message}{clarification.keyHelp && <> <Link
                            href={homeAccount?.canUseSavedProviderKey === false ? '/help/setup' : '?open=settings'}
                            scroll={false} className="underline text-indigo-700 dark:text-indigo-300">
                            {homeAccount?.canUseSavedProviderKey === false
                                ? (language === 'vi' ? 'Xem hướng dẫn cài đặt' : 'View setup instructions')
                                : (language === 'vi' ? 'Cài đặt' : 'Settings')}
                        </Link></>}
                    </p>}
                    {canClarify && !clarification.missingKey && <p className="text-sm text-slate-600 dark:text-slate-300">{clarification.billing}</p>}
                    {downloadReady && <button type="button" className={secondary} onClick={startNewWork} disabled={busy}>
                        <Plus size={17} aria-hidden="true" />{t.startNew}
                    </button>}
                </div>}
                {notice && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{notice}</p>}
                {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
            </section>
            {stage === 'describe' && <section aria-label={t.templates} className="flex flex-wrap gap-2">
                {OUTCOME_WORKFLOW_REGISTRY.map(outcome => <button type="button" className={secondary} key={outcome.templateId} aria-pressed={chosen === outcome.templateId} onClick={() => chooseTemplate(outcome.templateId)} disabled={busy}>{homeSpecOutcomeTitle(outcome.templateId, language)}</button>)}
            </section>}
            {(stage === 'describe' || stage === 'clarify' || stage === 'review' || stage === 'candidates' || stage === 'unmatched') && (
                <button type="button" className={secondary} aria-expanded={libraryOpen} aria-controls="home-spec-library" onClick={toggleLibrary} disabled={busy}><FolderOpen size={17} aria-hidden="true" />{libraryOpen ? t.close : t.browse}</button>
            )}
            {libraryOpen && <div id="home-spec-library" className="min-w-0">
                {stage === 'describe' ? library : <label className="block space-y-2">
                    <span className="font-medium">{t.pick}</span>
                    <select className={input} value={chosen} disabled={busy} onChange={e => { if (e.target.value) chooseTemplate(e.target.value); }}>
                        <option value="">{t.choose}</option>
                        {homeSpecTemplates.map(template => <option key={template.id} value={template.id}>{homeSpecOutcomeTitle(template.id, language)}</option>)}
                    </select>
                </label>}
            </div>}
        </div>
    );
}
