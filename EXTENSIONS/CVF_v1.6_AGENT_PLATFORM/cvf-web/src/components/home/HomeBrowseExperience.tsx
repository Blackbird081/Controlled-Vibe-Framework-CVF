'use client';
// Text Encoding Exception: Vietnamese UI

import React from 'react';
import Link from 'next/link';
import { BookOpenCheck, FileOutput, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Template } from '@/types';
import { IntentRouteResult } from '@/lib/intent-router';
import { GovernedStarterHandoff } from '@/lib/governed-starter-path';
import {
    SurfaceTopBar,
    SurfaceStatCard,
    IntentEntry,
    CategoryTabs,
    TemplateCard
} from '@/components';
import { OutcomeQuickActions } from '@/components/OutcomeQuickActions';
import { TechnicalDetails } from '@/components/TechnicalDetails';
import { homeSpecOutcomeTitle } from '@/lib/home-spec-jev-catalog';

interface HomeBrowseExperienceProps {
    language: string | 'vi' | 'en';
    t: (key: string) => string;
    currentFolder: string | null;
    setCurrentFolder: (folder: string | null) => void;
    templates: Template[];
    categoryCounts: Record<string, number>;
    selectedCategory: string;
    setSelectedCategory: (category: string) => void;
    filteredTemplates: Template[];
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    handleOutcomeQuickAction: (templateId: string) => void;
    handleSelectTemplate: (template: Template) => void;
    handleTryTemplate: (template: Template, config: Record<string, string>) => void;
    QUICK_TRY_CONFIGS: Record<string, Record<string, string>>;
    setPreviewTemplate: (template: Template | null) => void;
    statCards: Array<{
        label: string;
        value: string;
        icon: LucideIcon;
        tone: 'accent' | 'emerald' | 'amber' | 'violet';
    }>;
    isIntentFirstEnabled: () => boolean;
    handleIntentRoute: (result: IntentRouteResult, userInput: string) => void;
    starterHandoff: GovernedStarterHandoff | null;
    handleOpenGovernedStarter: () => void;
    handleDismissGovernedStarter: () => void;
    mockAiEnabled: boolean;
    hasAnyApiKey: boolean;
    bannerDismissed: boolean;
    handleDismissBanner: () => void;
    handleDemoRun: () => void;
    setupConfidence: {
        liveTaskReady: boolean;
        workspaceReady: boolean;
        label: string;
        description: string;
        nextAction: string;
        tone: string;
    };
}

export function HomeBrowseExperience(props: HomeBrowseExperienceProps) {
    const {
        language,
        t,
        currentFolder,
        setCurrentFolder,
        templates,
        categoryCounts,
        selectedCategory,
        setSelectedCategory,
        filteredTemplates,
        searchQuery,
        setSearchQuery,
        handleOutcomeQuickAction,
        handleSelectTemplate,
        handleTryTemplate,
        QUICK_TRY_CONFIGS,
        setPreviewTemplate,
        statCards,
        isIntentFirstEnabled,
        handleIntentRoute,
        starterHandoff,
        handleOpenGovernedStarter,
        handleDismissGovernedStarter,
        mockAiEnabled,
        hasAnyApiKey,
        bannerDismissed,
        handleDismissBanner,
        handleDemoRun,
        setupConfidence
    } = props;

    return (
        <>
            <SurfaceTopBar
                title={language === 'vi' ? 'Kết quả cần tạo' : 'Outcomes'}
                subtitle={language === 'vi'
                    ? 'Chọn kết quả bạn muốn tạo. CVF sẽ mở quy trình phù hợp và lưu lại thông tin để kiểm tra sau.'
                    : 'Choose the outcome first; CVF opens the right workflow and keeps evidence behind it.'}
                actions={(
                    <>
                        <button
                            type="button"
                            onClick={() => document.getElementById('cvf-outcome-actions')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            className="cvf-control inline-flex items-center rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-100 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                        >
                            {language === 'vi' ? 'Xem outcomes' : 'View outcomes'}
                        </button>
                        <button
                            type="button"
                            onClick={() => document.getElementById('tour-template-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            className="cvf-control inline-flex items-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/75 dark:hover:bg-white/[0.07]"
                        >
                            {language === 'vi' ? 'Xem các mẫu' : 'Browse templates'}
                        </button>
                    </>
                )}
            />

            <div className="space-y-8 px-4 py-6 sm:px-6 flex flex-col">
                {/* 1. Task/Outcome Choices (Reordered above Hero) */}
                {!currentFolder && (
                    <OutcomeQuickActions
                        id="cvf-outcome-actions"
                        lang={language as 'vi' | 'en'}
                        onSelectTemplate={handleOutcomeQuickAction}
                    />
                )}

                {isIntentFirstEnabled() && !currentFolder && (
                    <IntentEntry
                        onRoute={handleIntentRoute}
                        language={language as 'vi' | 'en'}
                    />
                )}

                <section className="cvf-surface cvf-density-section rounded-[32px] border border-slate-200/80 bg-white p-6 shadow-[0_20px_55px_-45px_rgba(15,23,42,0.35)] dark:border-white/[0.07] dark:bg-[#171b29] dark:shadow-none">
                    <div className="flex flex-col gap-6">
                        {!currentFolder && (
                            <div id="tour-category-tabs" className="space-y-4">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                                    <div>
                                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-white/35">
                                            {language === 'vi' ? 'Duyệt theo nhóm' : 'Browse by category'}
                                        </div>
                                        <h3 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950 dark:text-white">
                                            {language === 'vi' ? 'Thư viện mẫu' : 'Every template in one governed front door'}
                                        </h3>
                                    </div>
                                    <div className="text-sm text-slate-500 dark:text-white/45">
                                        {language === 'vi'
                                            ? `${filteredTemplates.length} mẫu đang hiển thị`
                                            : `${filteredTemplates.length} items showing`}
                                    </div>
                                </div>
                                <CategoryTabs
                                    activeCategory={selectedCategory}
                                    onCategoryChange={setSelectedCategory}
                                    counts={categoryCounts}
                                />
                            </div>
                        )}

                        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_240px] xl:items-center">
                            <div className="relative">
                                <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={language === 'en' ? 'Search templates...' : 'Tìm kiếm mẫu...'}
                                    className="cvf-control cvf-density-input w-full rounded-[22px] border border-slate-200 bg-slate-50 py-4 pl-12 pr-12 text-sm text-slate-900 transition focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-white/[0.08] dark:bg-[#10131d] dark:text-white dark:placeholder:text-white/30 dark:focus:border-indigo-400"
                                    aria-label={language === 'en' ? 'Search templates' : 'Tìm kiếm mẫu'}
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700 dark:hover:text-white/80"
                                        aria-label={language === 'en' ? 'Clear search' : 'Xóa tìm kiếm'}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>

                        {filteredTemplates.length === 0 && (
                            <div role="status" className="mb-4 text-sm">
                                <p>{language === 'vi' ? 'Không tìm thấy mẫu phù hợp.' : 'No templates found.'}</p>
                                <button type="button" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setCurrentFolder(null); }} className="mt-2 underline">
                                    {language === 'vi' ? 'Xóa bộ lọc và xem tất cả mẫu' : 'Clear filters and show all templates'}
                                </button>
                            </div>
                        )}

                        <div id="tour-template-grid" className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                            {filteredTemplates.map((template, index) => (
                                <div key={template.id} id={index === 0 ? 'tour-template-card' : undefined}>
                                    <TemplateCard
                                        template={template}
                                        displayName={homeSpecOutcomeTitle(template.id, language === 'vi' ? 'vi' : 'en') || undefined}
                                        onClick={() => handleSelectTemplate(template)}
                                        onPreview={(e) => { e.stopPropagation(); setPreviewTemplate(template); }}
                                        onTry={QUICK_TRY_CONFIGS[template.id]
                                            ? () => handleTryTemplate(template, QUICK_TRY_CONFIGS[template.id])
                                            : undefined}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 2. Promotional Hero Copy & Stats (Moved below Task/Outcome choices) */}
                <section
                    id="tour-welcome"
                    className="cvf-surface cvf-density-section overflow-hidden rounded-[32px] border border-slate-200/80 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.16),_transparent_45%),linear-gradient(135deg,_#f8fafc,_#ffffff)] p-7 shadow-[0_20px_60px_-45px_rgba(79,70,229,0.35)] dark:border-white/[0.07] dark:bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.22),_transparent_40%),linear-gradient(135deg,_#141927,_#0f1320)] dark:shadow-none sm:p-8 mt-8"
                >
                    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] xl:items-center">
                        <div>
                            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300">
                                <Sparkles size={14} />
                                {language === 'vi' ? 'Workspace CVF' : 'CVF Workspace'}
                            </span>
                            <h2 className="mt-6 max-w-3xl text-balance text-4xl font-semibold tracking-[-0.05em] text-slate-950 dark:text-white sm:text-5xl">
                                {t('main.heroLine1')}{' '}
                                <span className="bg-gradient-to-r from-indigo-500 to-cyan-400 bg-clip-text text-transparent">
                                    {t('main.heroLine2')}
                                </span>
                            </h2>
                            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600 dark:text-white/55">
                                {currentFolder
                                    ? `📂 ${templates.find(t => t.id === currentFolder)?.name || (language === 'vi' ? 'Thư mục' : 'Folder')}`
                                    : t('main.heroDesc')}
                            </p>

                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link
                                    href="/landing"
                                    className="cvf-control inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_34px_-18px_rgba(79,70,229,0.7)] transition hover:brightness-110"
                                >
                                    {language === 'vi' ? 'Khám phá CVF' : 'Explore CVF'}
                                </Link>
                                <button
                                    onClick={() => window.dispatchEvent(new CustomEvent('cvf:openTour'))}
                                    className="cvf-control inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/75 dark:hover:bg-white/[0.07]"
                                >
                                    {language === 'vi' ? 'Xem hướng dẫn' : 'See the guide'}
                                </button>
                                {currentFolder && (
                                    <button
                                        onClick={() => setCurrentFolder(null)}
                                        className="cvf-control inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/75 dark:hover:bg-white/[0.07]"
                                    >
                                        {t('main.backToAll')}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-2">
                            {statCards.map((card) => (
                                <SurfaceStatCard
                                    key={card.label}
                                    label={card.label}
                                    value={card.value}
                                    icon={card.icon}
                                    tone={card.tone}
                                />
                            ))}
                        </div>
                    </div>
                </section>

                {/* 3. Setup Education */}
                {starterHandoff && !currentFolder && (
                    <div className="cvf-surface cvf-density-section rounded-[28px] border border-indigo-200/80 bg-white p-6 shadow-[0_10px_30px_-24px_rgba(79,70,229,0.45)] dark:border-indigo-500/20 dark:bg-[#171b29] dark:shadow-none">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                            <div className="space-y-3">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-500">
                                    {language === 'vi' ? 'Bàn giao luồng khởi đầu' : 'Starter handoff'}
                                </div>
                                <h3 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 dark:text-white">
                                    {language === 'vi'
                                        ? 'Đã sẵn sàng bắt đầu theo quy trình'
                                        : 'Your starter path is ready from onboarding'}
                                </h3>
                                <p className="max-w-3xl text-sm leading-7 text-slate-600 dark:text-white/58">
                                    {starterHandoff.userInput}
                                </p>
                                <div className="grid gap-3 md:grid-cols-3">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.04]">
                                        <div className="text-xs uppercase tracking-[0.14em] text-slate-400 dark:text-white/35">
                                            {language === 'vi' ? 'Luồng khởi đầu' : 'Starter path'}
                                        </div>
                                        <div className="mt-2 font-semibold text-slate-950 dark:text-white">
                                            {starterHandoff.recommendedTemplateLabel}
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.04]">
                                        <div className="text-xs uppercase tracking-[0.14em] text-slate-400 dark:text-white/35">
                                            {language === 'vi' ? 'Giai đoạn xử lý' : 'Routed phase'}
                                        </div>
                                        <div className="mt-2 font-semibold text-slate-950 dark:text-white">
                                            {starterHandoff.friendlyPhase}
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-white/[0.04]">
                                        <div className="text-xs uppercase tracking-[0.14em] text-slate-400 dark:text-white/35">
                                            {language === 'vi' ? 'Mức rủi ro' : 'Risk'}
                                        </div>
                                        <div className="mt-2 font-semibold text-slate-950 dark:text-white">
                                            {starterHandoff.friendlyRisk}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="flex w-full flex-col gap-3 lg:w-60">
                                <button
                                    onClick={handleOpenGovernedStarter}
                                    className="cvf-control rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
                                >
                                    {language === 'vi' ? 'Mở quy trình bắt đầu' : 'Open starter path'}
                                </button>
                                <button
                                    onClick={handleDismissGovernedStarter}
                                    className="cvf-control rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/75 dark:hover:bg-white/[0.07]"
                                >
                                    {language === 'vi' ? 'Ẩn thông tin bàn giao' : 'Dismiss handoff'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {!mockAiEnabled && !hasAnyApiKey && !bannerDismissed && (
                    <div
                        id="cvf-setup-banner"
                        className="cvf-surface cvf-density-section relative rounded-[28px] border border-amber-200 bg-amber-50/90 p-5 text-amber-950 dark:border-amber-500/20 dark:bg-amber-500/8 dark:text-amber-100"
                    >
                        <button
                            onClick={handleDismissBanner}
                            aria-label={language === 'en' ? 'Dismiss setup banner' : 'Ẩn thông báo cài đặt'}
                            className="cvf-control absolute right-4 top-4 rounded-xl p-1.5 text-amber-600 transition hover:bg-amber-200/60 dark:text-amber-300 dark:hover:bg-amber-500/20"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                        <div className="flex flex-col gap-4 pr-8 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <div className="text-lg font-semibold">{t('main.apiKeyTitle')}</div>
                                <div className="mt-1 text-sm text-amber-700 dark:text-amber-200/80">{t('main.apiKeyDesc')}</div>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    onClick={handleDemoRun}
                                    className="cvf-control rounded-2xl border border-amber-400/70 bg-white px-4 py-3 text-sm font-semibold text-amber-700 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/15"
                                >
                                    {language === 'vi' ? 'Chạy demo ngay' : 'Run demo now'}
                                </button>
                                <button
                                    onClick={() => window.dispatchEvent(new CustomEvent('cvf:openApiKeyWizard'))}
                                    className="cvf-control rounded-2xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-700"
                                >
                                    {t('main.apiKeyCta')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {!bannerDismissed && (
                    <section
                        data-testid="w119-readiness-panel"
                        className={`cvf-surface cvf-density-section rounded-[28px] border p-5 ${
                            setupConfidence.tone === 'emerald'
                                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/20 dark:bg-emerald-500/8 dark:text-emerald-100'
                                : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/20 dark:bg-amber-500/8 dark:text-amber-100'
                        }`}
                    >
                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.45fr)] lg:items-center">
                            <div>
                                <div className="text-xs font-semibold uppercase tracking-[0.16em] opacity-70">
                                    {language === 'vi' ? 'Trạng thái lần chạy đầu' : 'First-run confidence'}
                                </div>
                                <h3 className="mt-2 text-xl font-semibold tracking-[-0.02em]">
                                    {setupConfidence.liveTaskReady
                                        ? (language === 'vi' ? 'Sẵn sàng cho tác vụ' : 'Ready for a task')
                                        : (language === 'vi' ? 'Cần hoàn tất thiết lập' : 'Setup needs attention')}
                                </h3>
                                <TechnicalDetails className="mt-3" label={language === 'vi' ? 'Chi tiết kỹ thuật' : 'Technical details'}>
                                    <p>{setupConfidence.label}</p>
                                    <p>{setupConfidence.description}</p>
                                </TechnicalDetails>
                            </div>
                            <div className="grid gap-2 text-sm">
                                <button
                                    type="button"
                                    onClick={() => setupConfidence.liveTaskReady
                                        ? document.getElementById('tour-template-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                                        : window.dispatchEvent(new CustomEvent('cvf:openApiKeyWizard'))}
                                    className={`cvf-control rounded-2xl px-4 py-3 text-sm font-semibold text-white transition ${
                                        setupConfidence.tone === 'emerald'
                                            ? 'bg-emerald-600 hover:bg-emerald-700'
                                            : 'bg-amber-600 hover:bg-amber-700'
                                    }`}
                                >
                                    {setupConfidence.nextAction}
                                </button>
                            </div>
                        </div>
                    </section>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                    {[
                        { href: '/knowledge/intake', icon: BookOpenCheck, tone: 'emerald', label: language === 'vi' ? 'Nạp kiến thức' : 'Knowledge Intake', desc: language === 'vi' ? 'Thêm tài liệu mới vào kho tài liệu được quản lý theo quy tắc' : 'Add new knowledge to the governed vault' },
                        { href: '/artifacts', icon: FileOutput, tone: 'indigo', label: language === 'vi' ? 'Xuất kết quả' : 'Artifact Export', desc: language === 'vi' ? 'Xuất gói tài liệu để xem lại bằng trình duyệt (định dạng HTML), kèm bản ghi phục vụ kiểm tra' : 'Export an HTML review packet with an audit record' },
                    ].map(({ href, icon: Icon, tone, label, desc }) => (
                        <Link key={href} href={href} className={`flex items-start gap-4 rounded-[22px] border p-5 transition hover:shadow-md ${tone === 'emerald' ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-500/8' : 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/20 dark:bg-indigo-500/8'}`}>
                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone === 'emerald' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'}`}>
                                <Icon size={18} />
                            </div>
                            <div>
                                <div className={`text-sm font-semibold ${tone === 'emerald' ? 'text-emerald-900 dark:text-emerald-100' : 'text-indigo-900 dark:text-indigo-100'}`}>{label}</div>
                                <div className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-white/45">{desc}</div>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>
        </>
    );
}
