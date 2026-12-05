'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SurfaceTopBar } from '@/components';
import { SkillDetailView } from '@/components/SkillDetailView';
import type { Skill } from '@/types/skill';
import { fetchSkillIndex, skillPresentation, SkillSessionExpired } from '@/lib/skill-presentation';
import { SkillLoadMessage } from '@/components/SkillReading';
import { useLanguage } from '@/lib/i18n';

export default function SkillDetailPage() {
    const params = useParams();
    const { t, language } = useLanguage();
    const vi = language === 'vi';
    const domain = (params?.domain as string | undefined) ?? '';
    const skillId = (params?.skill as string | undefined) ?? '';
    const [skill, setSkill] = useState<Skill | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<'expired' | 'unavailable' | null>(null);

    useEffect(() => {
        if (!domain || !skillId) return;
        let active = true;

        async function load() {
            setLoading(true);
            setLoadError(null);
            try {
                const categories = await fetchSkillIndex();
                const category = categories.find((item) => item.id === domain);
                const found = category?.skills?.find((item) => item.id === skillId) ?? null;
                if (active) {
                    setSkill(found);
                }
            } catch (error) {
                if (active) {
                    setSkill(null);
                    setLoadError(error instanceof SkillSessionExpired ? 'expired' : 'unavailable');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void load();
        return () => {
            active = false;
        };
    }, [domain, skillId]);

    if (loading) {
        return (
            <div className="px-4 py-20">
                <div className="mx-auto flex max-w-5xl justify-center">
                    <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-indigo-500" />
                </div>
            </div>
        );
    }

    if (loadError) {
        return <div className="mx-auto max-w-5xl p-6"><SkillLoadMessage expired={loadError === 'expired'} vi={vi} /></div>;
    }

    if (!skill) {
        return (
            <div className="pb-10">
                <SurfaceTopBar
                    title={t('skills.notFound')}
                    subtitle={t('skills.notFoundDesc')}
                    actions={(
                        <Link
                            href="/skills"
                            className="inline-flex items-center rounded-2xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                        >
                            {t('skills.backToCvf')}
                        </Link>
                    )}
                />
            </div>
        );
    }

    return (
        <div className="pb-10">
            <SurfaceTopBar
                title={skillPresentation(domain, skill, vi).title}
                actions={(
                    <Link
                        href="/skills"
                        className="inline-flex items-center rounded-2xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                    >
                        {t('skills.backToCvf')}
                    </Link>
                )}
            />

            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
                <SkillDetailView skill={skill} categoryId={domain} />
            </div>
        </div>
    );
}
