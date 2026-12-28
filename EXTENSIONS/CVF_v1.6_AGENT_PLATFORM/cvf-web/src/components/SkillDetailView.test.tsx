/**
 * @vitest-environment jsdom
 * Test: SkillDetailView i18n — all translated strings render via t() 
 */
// Text Encoding Exception: assertions verify Vietnamese Skills reading copy.
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SkillDetailView } from './SkillDetailView';

let mockLanguage = 'en';
const translations: Record<string, Record<string, string>> = {
    en: {
        'skills.skillTab': 'Guide',
        'skills.uatTab': 'Result check',
        'skills.copyRaw': 'Copy',
        'skills.difficultyLabel': 'Difficulty',
        'skills.noUat': 'No result-check guide is available for this skill yet.',
    },
    vi: {
        'skills.skillTab': 'Hướng dẫn',
        'skills.uatTab': 'Kiểm tra kết quả',
        'skills.copyRaw': 'Sao chép',
        'skills.difficultyLabel': 'Độ khó',
        'skills.noUat': 'Chưa có hướng dẫn kiểm tra cho kỹ năng này.',
    },
};

vi.mock('@/lib/i18n', () => ({
    useLanguage: () => ({
        language: mockLanguage,
        t: (key: string) => translations[mockLanguage]?.[key] ?? key,
    }),
}));

const fullSkill = {
    id: 'test-skill',
    title: 'Test Skill',
    domain: 'Test Domain',
    difficulty: 'Easy' as const,
    summary: 'Test summary',
    path: 'test-skill',
    content: '# Test content',
    uatContent: '## UAT content',
    uatStatus: 'PASS',
    uatScore: 90,
    uatQuality: 'Excellent',
    specScore: 85,
    specQuality: 'Good',
    specGate: 'PASS',
    riskLevel: 'High',
    autonomy: 'Full',
    allowedRoles: 'Admin',
    allowedPhases: 'All',
    authorityScope: 'Global',
};

const assfProjectedSkill = {
    id: 'cvf-dispatch-quality-reviewer',
    title: 'CVF Dispatch Quality Reviewer',
    domain: 'Agent System Skills',
    difficulty: 'Governed' as const,
    summary: 'Certified ASSF package metadata projection',
    path: 'docs/reference/agent_system_skills/registry/entries/cvf-dispatch-quality-reviewer.json',
    content: '# CVF Dispatch Quality Reviewer',
    assfProjectionClass: 'CERTIFIED_PACKAGE_PROJECTION',
    certificationState: 'CERTIFIED',
    uatState: 'PASSED',
    externalCliMcpDisposition: 'DEFERRED_WITH_REASON',
    canonicalRoot: 'docs/reference/agent_system_skills/registry/entries/cvf-dispatch-quality-reviewer.json',
};

const runtimeProjectedSkill = {
    id: 'cvf-engineering-api-interface-design',
    title: 'CVF Engineering API And Interface Design',
    domain: 'api-interface-design',
    difficulty: 'Governed' as const,
    summary: 'Certified ASSF runtime package metadata projection',
    path: 'docs/reference/agent_system_skills/packages/cvf-engineering-api-interface-design/SKILL.md',
    content: '# CVF Engineering API And Interface Design',
    assfProjectionClass: 'CERTIFIED_PACKAGE_PROJECTION',
    runtimePackageProjection: true,
    runtimeEligible: true,
    activationDecision: 'ACTIVATION_READY',
    primaryDomain: 'api-interface-design',
    certificationState: 'CERTIFIED',
    uatState: 'PASSED',
    externalCliMcpDisposition: 'IMPLEMENTED',
    canonicalRoot: 'docs/reference/agent_system_skills/packages/cvf-engineering-api-interface-design/SKILL.md',
};

const minimalSkill = {
    id: 'minimal',
    title: 'Minimal Skill',
    domain: 'Domain',
    difficulty: 'Easy' as const,
    summary: 'test',
    path: 'minimal',
    content: '# Minimal',
};

describe('SkillDetailView i18n — EN mode', () => {
    beforeAll(() => { mockLanguage = 'en'; });

    it('renders tab labels in English', () => {
        render(<SkillDetailView skill={fullSkill} />);
        expect(screen.getByText('Guide')).toBeTruthy();
        expect(screen.getByText('Result check')).toBeTruthy();
    });

    it('renders copy button in English', () => {
        render(<SkillDetailView skill={fullSkill} />);
        expect(screen.getByText(/Copy/)).toBeTruthy();
    });

    it('renders plain skill context in English', () => {
        render(<SkillDetailView categoryId="agent_system_skills" skill={runtimeProjectedSkill} />);
        expect(screen.getByText(/Difficulty: Governed/)).toBeTruthy();
        expect(screen.getByText('Define API endpoints, module interfaces, or data schemas.')).toBeTruthy();
        expect(screen.queryByText(runtimeProjectedSkill.summary)).toBeNull();
        expect(screen.queryByText(/Risk:/)).toBeNull();
        expect(screen.queryByText(/Spec Gate:/)).toBeNull();
    });

    it('shows no UAT message in English', () => {
        render(<SkillDetailView skill={minimalSkill} />);
        fireEvent.click(screen.getByText('Result check'));
        expect(screen.getByText('No result-check guide is available for this skill yet.')).toBeTruthy();
    });
});

describe('SkillDetailView i18n — VI mode', () => {
    beforeAll(() => { mockLanguage = 'vi'; });

    it('renders plain skill context in Vietnamese', () => {
        render(<SkillDetailView skill={fullSkill} />);
        expect(screen.getByText(/Độ khó: Dễ/)).toBeTruthy();
        expect(screen.queryByText(/Rủi ro:/)).toBeNull();
        expect(screen.queryByText(/Spec Gate:/)).toBeNull();
    });

    it('renders copy button in Vietnamese', () => {
        render(<SkillDetailView skill={fullSkill} />);
        expect(screen.getByText(/Sao chép/)).toBeTruthy();
    });

    it('shows no UAT message in Vietnamese', () => {
        render(<SkillDetailView skill={minimalSkill} />);
        fireEvent.click(screen.getByText('Kiểm tra kết quả'));
        expect(screen.getByText('Chưa có hướng dẫn kiểm tra cho kỹ năng này.')).toBeTruthy();
    });
});

describe('SkillDetailView — uncovered branches', () => {
    beforeAll(() => { mockLanguage = 'en'; });

    it('copies skill content when in skill view mode', async () => {
        const writeTextMock = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

        render(<SkillDetailView skill={fullSkill} />);
        fireEvent.click(screen.getByText(/Copy/));
        expect(writeTextMock).toHaveBeenCalledWith('# Test content');
        writeTextMock.mockRestore();
    });

    it('copies UAT content when in UAT view mode', async () => {
        const writeTextMock = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

        render(<SkillDetailView skill={fullSkill} />);
        fireEvent.click(screen.getByText('Result check'));
        fireEvent.click(screen.getByText(/Copy/));
        expect(writeTextMock).toHaveBeenCalledWith('## UAT content');
        writeTextMock.mockRestore();
    });

    it('handles clipboard write error gracefully', async () => {
        const writeTextMock = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));

        render(<SkillDetailView skill={fullSkill} />);
        // Should not throw
        fireEvent.click(screen.getByText(/Copy/));
        writeTextMock.mockRestore();
    });

    it('switches back to skill view from UAT view', () => {
        render(<SkillDetailView skill={fullSkill} />);
        // Switch to UAT
        fireEvent.click(screen.getByText('Result check'));
        // Switch back to Skill
        fireEvent.click(screen.getByText('Guide'));
        // Should show skill content, not UAT
        expect(screen.queryByText('No result-check guide is available for this skill yet.')).toBeNull();
    });

    it('hides internal governance metadata even when present', () => {
        render(<SkillDetailView skill={fullSkill} />);
        expect(screen.queryByText(/Risk:/)).toBeNull();
        expect(screen.queryByText(/Autonomy:/)).toBeNull();
        expect(screen.queryByText(/Roles:/)).toBeNull();
        expect(screen.queryByText(/Phases:/)).toBeNull();
        expect(screen.queryByText(/Scope:/)).toBeNull();
        expect(screen.queryByText(/Spec Gate:/)).toBeNull();
        expect(screen.queryByText(/Score:/)).toBeNull();
        expect(screen.queryByText(/Spec Quality:/)).toBeNull();
    });

    it('renders ASSF projection metadata when present', () => {
        render(<SkillDetailView skill={assfProjectedSkill} />);
        expect(screen.getByText('Certified ASSF')).toBeTruthy();
        expect(screen.getByText('ASSF package projection')).toBeTruthy();
        expect(screen.getByText('Certification: CERTIFIED')).toBeTruthy();
        expect(screen.getByText('UAT: PASSED')).toBeTruthy();
        expect(screen.getByText('Adapter: DEFERRED_WITH_REASON')).toBeTruthy();
    });

    it('distinguishes incomplete local evidence from the recorded activation', () => {
        render(<SkillDetailView skill={{ ...runtimeProjectedSkill, localEvidenceIssues: 4 }} />);
        expect(screen.getByText('Activation: ACTIVATION_READY')).toBeTruthy();
        expect(screen.getByText(/lacks evidence to independently verify/)).toBeTruthy();
    });

    it('renders runtime package projection metadata when present', () => {
        render(<SkillDetailView skill={runtimeProjectedSkill} />);
        expect(screen.getByText('Runtime package')).toBeTruthy();
        expect(screen.getByText('Runtime eligible: YES')).toBeTruthy();
        expect(screen.getByText('Activation: ACTIVATION_READY')).toBeTruthy();
        expect(screen.getByText('Domain: api-interface-design')).toBeTruthy();
        expect(screen.getByText('Adapter: IMPLEMENTED').closest('details')?.open).toBe(false);
    });
});
