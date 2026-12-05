'use client';
// Text Encoding Exception: bilingual Vietnamese skip-link copy follows the existing language owner.

import { useState, useEffect, startTransition, Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { HomeSpecAccountScope } from '@/lib/hooks/useHomeSpecInput';
import { useModals } from '@/lib/hooks/useModals';
import { useExecutionStore } from '@/lib/store';
import { useSettings } from '@/components/Settings';
import {
    Sidebar,
    OnboardingWizard,
    QuickStart,
    UserContextForm,
    SettingsPage,
    AIUsagePanel,
    ApiKeyWizard,
    AgentChatWithHistory,
    MultiAgentPanel,
    ToolsPage,
} from '@/components';
import CompactHeader from '@/components/CompactHeader';
import WebAdmissionControl from '@/components/WebAdmissionControl';
import type { HandoffRiskBasis } from '@/lib/agent-chat';
import { useLanguage } from '@/lib/i18n';
import {
    buildGovernedStarterHandoff,
    saveGovernedStarterHandoff,
    type QuickStartResult,
} from '@/lib/governed-starter-path';

function resolveOpenModal(openParam: string | null): 'agent' | 'multi-agent' | null {
    if (openParam === 'agent') return 'agent';
    if (openParam === 'multi-agent') return 'multi-agent';
    return null;
}

function DashboardLoadingFrame() {
    return (
        <div aria-busy="true" role="status" className="min-h-screen bg-gray-50 px-6 py-8 dark:bg-gray-900">
            <div aria-hidden="true" className="h-1 w-16 rounded-full bg-indigo-600 motion-safe:animate-pulse" />
        </div>
    );
}

/**
 * Inner layout component — uses useSearchParams which requires Suspense.
 */
function DashboardLayoutInner({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t, language, mounted } = useLanguage();
    const mockAiEnabled = process.env.NEXT_PUBLIC_CVF_MOCK_AI === '1';

    const { sessionReady, userRole, userName, accountScope, permissions, handleLogout, impersonation, endImpersonation } = useAuth();
    const { settings, updateProvider, updatePreferences } = useSettings();
    const modals = useModals(permissions);
    const openDashboardModal = modals.openModal;
    const { executions } = useExecutionStore();
    const openParam = searchParams.get('open');
    const queryModal = resolveOpenModal(openParam);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [agentPrompt, setAgentPrompt] = useState<string | undefined>();
    const [agentDraft, setAgentDraft] = useState<string | undefined>();
    // Risk basis travels with the prompt of one hand-off only; a new event replaces or clears it.
    const [agentRiskBasis, setAgentRiskBasis] = useState<HandoffRiskBasis | undefined>();
    // Each explicit prompt-bearing cvf:openAgent event gets a fresh identity so the
    // chat wrapper binds that prompt to its own new session. Minimize/restore and
    // unrelated rerenders keep the identity, so a delivered prompt is never replayed.
    const [agentHandoffId, setAgentHandoffId] = useState(0);
    const [isAgentMinimized, setIsAgentMinimized] = useState(false);
    // Seed from URL so the correct modal renders on the first frame (no flash).
    // After mount, state is the sole rendering driver — URL changes are synced
    // below via useEffect so that openShellModal / cvf:open* can freely
    // override without the URL re-asserting on every render.
    const [activeModal, setActiveModal] = useState<'agent' | 'multi-agent' | 'tools' | null>(() => queryModal);
    const visibleModal = activeModal;

    // Listen for API Key Wizard open event from child pages
    useEffect(() => {
        const handler = () => modals.openModal('apiKeyWizard');
        window.addEventListener('cvf:openApiKeyWizard', handler);
        return () => window.removeEventListener('cvf:openApiKeyWizard', handler);
    }, [modals]);

    useEffect(() => {
        if (openParam === 'settings') openDashboardModal('settings');
    }, [openParam, openDashboardModal]);

    useEffect(() => {
        const handleOpenAgent = (event: Event) => {
            const detail = (event as CustomEvent<{ prompt?: string; draft?: string; riskBasis?: HandoffRiskBasis }>).detail;
            modals.closeAllModals();
            setAgentPrompt(detail?.prompt);
            setAgentDraft(detail?.draft);
            setAgentRiskBasis(detail?.prompt ? detail.riskBasis : undefined);
            if (detail?.prompt || detail?.draft) setAgentHandoffId(id => id + 1);
            setActiveModal('agent');
            setIsAgentMinimized(false);
        };
        const handleOpenMultiAgent = () => {
            modals.closeAllModals();
            setActiveModal('multi-agent');
        };

        window.addEventListener('cvf:openAgent', handleOpenAgent as EventListener);
        window.addEventListener('cvf:openMultiAgent', handleOpenMultiAgent);
        return () => {
            window.removeEventListener('cvf:openAgent', handleOpenAgent as EventListener);
            window.removeEventListener('cvf:openMultiAgent', handleOpenMultiAgent);
        };
    }, [modals]);

    // Sync URL ?open= changes (e.g. browser back/forward) into state.
    // Resets isAgentMinimized so back-nav to ?open=agent always shows the
    // full modal, not a stale minimised pill from a prior session.
    useEffect(() => {
        if (queryModal !== null) {
            startTransition(() => {
                setActiveModal(queryModal);
                setIsAgentMinimized(false);
            });
        }
    }, [queryModal]);

    // Map pathname to Sidebar's expected appState string
    const pathnameToAppState = (p: string): string => {
        if (p === '/' || p.startsWith('/home')) return 'home';
        if (p.startsWith('/landing')) return 'landing';
        if (p.startsWith('/skills/search')) return 'skill-search';
        if (p.startsWith('/history')) return 'history';
        if (p.startsWith('/analytics')) return 'analytics';
        if (p.startsWith('/runtime')) return 'runtime';
        if (p.startsWith('/marketplace')) return 'marketplace';
        if (p.startsWith('/skills')) return 'skills';
        if (p.startsWith('/help')) return 'help';
        if (p.startsWith('/docs')) return 'docs';
        if (p.startsWith('/governance')) return 'governance';
        if (p.startsWith('/simulation')) return 'simulation';
        if (p.startsWith('/safety')) return 'safety';
        return visibleModal || 'home';
    };

    const appStateForSidebar = visibleModal || pathnameToAppState(pathname);

    const hasBlockingOverlay = Boolean(
        modals.showOnboarding
        || modals.showQuickStart
        || modals.showUserContext
        || modals.showSettings
        || modals.showAIUsage
        || modals.showApiKeyWizard
        || visibleModal
    );

    useEffect(() => {
        document.body.style.overflow = hasBlockingOverlay ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [hasBlockingOverlay]);

    const openShellModal = (name: 'userContext' | 'settings' | 'aiUsage' | 'apiKeyWizard' | 'onboarding' | 'quickStart') => {
        setActiveModal(null);
        setAgentPrompt(undefined);
        setIsAgentMinimized(false);
        modals.openModal(name);
    };

    const closeActiveModal = () => {
        setActiveModal(null);
        setAgentPrompt(undefined);
        setIsAgentMinimized(false);

        if (!queryModal) {
            return;
        }

        const params = new URLSearchParams(searchParams.toString());
        params.delete('open');
        const nextUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
        router.replace(nextUrl);
    };

    // Navigation handler — real pages use router, modals set state
    const handleNavigate = (state: string) => {
        modals.closeAllModals();
        switch (state) {
            case 'quickStart': openShellModal('quickStart'); break;
            case 'home': router.push('/home'); setActiveModal(null); break;
            case 'landing': router.push('/landing'); setActiveModal(null); break;
            case 'history': router.push('/history'); setActiveModal(null); break;
            case 'analytics': router.push('/analytics'); setActiveModal(null); break;
            case 'runtime': router.push('/runtime'); setActiveModal(null); break;
            case 'marketplace': router.push('/marketplace'); setActiveModal(null); break;
            case 'skills': router.push('/skills'); setActiveModal(null); break;
            case 'skill-search': router.push('/skills/search'); setActiveModal(null); break;
            case 'help': router.push('/help'); setActiveModal(null); break;
            case 'docs': router.push('/docs'); setActiveModal(null); break;
            case 'governance': router.push('/governance'); setActiveModal(null); break;
            case 'simulation': router.push('/simulation'); setActiveModal(null); break;
            case 'safety': router.push('/safety'); setActiveModal(null); break;
            case 'agent':
                setActiveModal('agent');
                setIsAgentMinimized(false);
                break;
            case 'multi-agent': setActiveModal('multi-agent'); break;
            case 'tools': setActiveModal('tools'); break;
            default: router.push('/home'); setActiveModal(null);
        }
    };

    const handleQuickStartComplete = (result: QuickStartResult) => {
        if (accountScope) saveGovernedStarterHandoff(buildGovernedStarterHandoff(result), accountScope);
        modals.closeModal('quickStart');

        if (!pathname.startsWith('/home')) {
            router.push('/home');
            return;
        }

        window.dispatchEvent(new CustomEvent('cvf:starterHandoffReady'));
    };

    if (!mounted || !sessionReady) return <DashboardLoadingFrame />;

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            {/* Skip link: first in tab order, visible only on keyboard focus; hidden behind blocking overlays. */}
            {!hasBlockingOverlay && (
                <a
                    href="#cvf-dashboard-main"
                    data-testid="skip-to-main"
                    className="fixed left-3 top-3 z-[100] inline-flex min-h-11 -translate-y-24 items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-gray-950 shadow-lg focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[color:rgb(var(--cvf-accent-rgb))] dark:bg-gray-900 dark:text-white"
                >
                    {language === 'vi' ? 'Bỏ qua đến nội dung chính' : 'Skip to main content'}
                </a>
            )}
            {/* Onboarding */}
            {modals.showOnboarding && (
                <OnboardingWizard onComplete={modals.handleOnboardingComplete} />
            )}

            {modals.showQuickStart && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 md:p-4">
                    <div className="w-full md:max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 safe-area-pt safe-area-pb">
                        <QuickStart
                            language={language}
                            onComplete={handleQuickStartComplete}
                            onSkip={() => modals.closeModal('quickStart')}
                        />
                    </div>
                </div>
            )}

            {/* Compact Header */}
            <CompactHeader
                onSidebarOpen={() => setSidebarOpen(true)}
                onLogoClick={() => { router.push('/home'); setActiveModal(null); }}
                mockAiEnabled={mockAiEnabled}
            />
            <WebAdmissionControl />

            {/* Sidebar */}
            <Sidebar
                appState={appStateForSidebar}
                onNavigate={handleNavigate}
                executionsCount={executions.length}
                userRole={userRole}
                permissions={permissions}
                onShowUserContext={() => openShellModal('userContext')}
                onShowSettings={() => openShellModal('settings')}
                onShowAIUsage={() => openShellModal('aiUsage')}
                onLogout={handleLogout}
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                user={userName}
                role={userRole}
            />

            {/* Main Content — children are the individual page routes */}
            <main id="cvf-dashboard-main" tabIndex={-1} className="md:ml-[220px] min-h-screen focus:outline-none">
                {impersonation && (
                    <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100">
                        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div>
                                <div className="font-semibold">Impersonation active</div>
                                <div className="text-xs md:text-sm">
                                    Acting as <span className="font-semibold">{userName ?? userRole}</span> until{' '}
                                    {new Date(impersonation.expiresAt).toLocaleString()}.
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => void endImpersonation()}
                                className="rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100"
                            >
                                End Impersonation
                            </button>
                        </div>
                    </div>
                )}
                <HomeSpecAccountScope.Provider value={{
                    accountScope, canUseSavedProviderKey: permissions.canUseSettings && !impersonation,
                }}>{children}</HomeSpecAccountScope.Provider>

                {/* Footer */}
                <footer className="mt-16 py-8 border-t border-gray-200 dark:border-gray-800">
                    <div className="max-w-6xl mx-auto px-4 text-center text-sm text-gray-500">
                        <div className="space-y-1">
                            <div>{t('footer.tagline')}</div>
                            <div className="text-xs text-gray-400">{t('footer.author')}</div>
                            <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                                <span>🛡️</span>
                                <span>{t('safety.badge') || 'AI đang được kiểm soát bởi CVF'}</span>
                            </div>
                        </div>
                    </div>
                </footer>
            </main>

            {/* ── MODALS ────────────────────────────────── */}

            {modals.showUserContext && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 md:p-4">
                    <div className="w-full h-full md:h-auto md:max-w-2xl overflow-y-auto safe-area-pt safe-area-pb">
                        <UserContextForm onClose={() => modals.closeModal('userContext')} />
                    </div>
                </div>
            )}

            {modals.showSettings && (
                <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-3 md:p-4">
                    <div className="w-full h-full md:h-auto md:max-w-2xl max-h-[90vh] overflow-y-auto safe-area-pt safe-area-pb">
                        <SettingsPage onClose={() => {
                            modals.closeModal('settings');
                            if (openParam !== 'settings') return;
                            const params = new URLSearchParams(searchParams.toString());
                            params.delete('open');
                            router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
                        }} />
                    </div>
                </div>
            )}

            {modals.showAIUsage && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 md:p-4">
                    <div className="w-full h-full md:h-auto md:max-w-3xl overflow-y-auto safe-area-pt safe-area-pb">
                        <AIUsagePanel onClose={() => modals.closeModal('aiUsage')} />
                    </div>
                </div>
            )}

            {modals.showApiKeyWizard && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 md:p-4">
                    <div className="w-full md:max-w-3xl max-h-[90vh] overflow-y-auto safe-area-pt safe-area-pb">
                        <ApiKeyWizard
                            onComplete={() => modals.closeModal('apiKeyWizard')}
                            onClose={() => modals.closeModal('apiKeyWizard')}
                            settings={settings}
                            updateProvider={updateProvider}
                            updatePreferences={updatePreferences}
                        />
                    </div>
                </div>
            )}

            {/* Agent Chat */}
            {/* Stays mounted while minimized (hidden, not unmounted) so the session,
                draft and already-delivered prompt survive restore. */}
            {visibleModal === 'agent' && permissions.canUseAgent && (
                <div
                    hidden={isAgentMinimized}
                    className={isAgentMinimized ? 'hidden' : 'fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-0 md:p-4'}
                >
                    <div className="w-full h-full md:h-[85vh] md:max-w-5xl rounded-none md:rounded-xl overflow-hidden shadow-2xl">
                        <AgentChatWithHistory
                            key={JSON.stringify([agentHandoffId, accountScope])}
                            accountScope={accountScope}
                            language={language}
                            canUseConfiguredKeys={permissions.canUseSettings && !impersonation}
                            initialPrompt={agentPrompt}
                            initialPromptRiskBasis={agentRiskBasis}
                            initialDraft={agentDraft}
                            onClose={closeActiveModal}
                            onComplete={closeActiveModal}
                            onMinimize={() => setIsAgentMinimized(true)}
                        />
                    </div>
                </div>
            )}

            {visibleModal === 'agent' && isAgentMinimized && (
                <div
                    className="fixed bottom-4 right-4 z-50 bg-gradient-to-r from-purple-600 to-blue-600 
                     text-white px-5 py-3 rounded-xl shadow-2xl cursor-pointer
                     hover:from-purple-700 hover:to-blue-700 transition-all
                     flex items-center gap-3 animate-pulse"
                    onClick={() => setIsAgentMinimized(false)}
                >
                    <span className="text-xl">🤖</span>
                    <span className="font-medium">{language === 'vi' ? 'Trợ lý AI' : 'AI assistant'}</span>
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded">{t('agent.restoreHint')}</span>
                </div>
            )}

            {/* Multi-Agent */}
            {visibleModal === 'multi-agent' && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-0 md:p-4">
                    <div className="w-full h-full md:h-[85vh] md:max-w-5xl rounded-none md:rounded-xl overflow-hidden shadow-2xl bg-white dark:bg-gray-900">
                        {/* No onComplete: closing on success unmounted the panel before the user could read the outputs. */}
                        <MultiAgentPanel onClose={closeActiveModal} />
                    </div>
                </div>
            )}

            {/* Tools */}
            {visibleModal === 'tools' && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-0 md:p-4">
                    <div className="w-full h-full md:h-[85vh] md:max-w-5xl rounded-none md:rounded-xl overflow-hidden shadow-2xl bg-white dark:bg-gray-900">
                        <ToolsPage onClose={() => setActiveModal(null)} />
                    </div>
                </div>
            )}
        </div>
    );
}

/**
 * Shared layout for all dashboard pages.
 * Wrapped in Suspense to support useSearchParams in static generation.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={<DashboardLoadingFrame />}>
            <DashboardLayoutInner>{children}</DashboardLayoutInner>
        </Suspense>
    );
}
