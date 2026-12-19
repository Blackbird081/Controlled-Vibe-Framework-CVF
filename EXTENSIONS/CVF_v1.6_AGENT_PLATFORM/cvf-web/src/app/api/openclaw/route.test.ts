import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type SessionCookie, verifySessionCookie } from '@/lib/middleware-auth';
import { clearProposalHistory, getProposalHistory, processOpenClawMessage } from '@/lib/openclaw-engine';
import { DELETE, GET, POST } from './route';

vi.mock('@/lib/middleware-auth', () => ({
    verifySessionCookie: vi.fn(),
    withSessionAuditPayload: vi.fn(),
}));
vi.mock('@/lib/control-plane-events', () => ({ appendAuditEvent: vi.fn() }));
vi.mock('@/lib/openclaw-engine', () => ({
    clearProposalHistory: vi.fn(),
    getProposalHistory: vi.fn(),
    processOpenClawMessage: vi.fn(),
}));

const verifiedSession = vi.mocked(verifySessionCookie);
const memberSession: SessionCookie = {
    userId: 'member',
    user: 'Member',
    role: 'developer',
    orgId: 'org',
    teamId: 'team',
    expiresAt: Number.MAX_SAFE_INTEGER,
    authMode: 'session',
};
const adminSession: SessionCookie = { ...memberSession, userId: 'admin', role: 'admin' };

function request(method: 'GET' | 'POST' | 'DELETE', query = '', headers?: HeadersInit) {
    return new NextRequest(`http://localhost/api/openclaw${query}`, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify({ message: '  Summarize the report  ' }) : undefined,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('CVF_OPENCLAW_ENABLED', 'true');
    verifiedSession.mockResolvedValue(null);
});

afterEach(() => vi.unstubAllEnvs());

describe('/api/openclaw', () => {
    it.each([undefined, 'false'])('returns 404 before auth when the gate is %s', async (flag) => {
        vi.stubEnv('CVF_OPENCLAW_ENABLED', flag);

        expect((await POST(request('POST'))).status).toBe(404);
        expect((await GET(request('GET'))).status).toBe(404);
        expect((await DELETE(request('DELETE'))).status).toBe(404);
        expect(verifiedSession).not.toHaveBeenCalled();
        expect(processOpenClawMessage).not.toHaveBeenCalled();
        expect(getProposalHistory).not.toHaveBeenCalled();
        expect(clearProposalHistory).not.toHaveBeenCalled();
    });

    it('returns 401 for all methods without a verified session, even with emergency access headers', async () => {
        const emergencyToken = `bg.${Date.now()}.local-test-fixture`;
        vi.stubEnv('CVF_BREAK_GLASS_TOKEN', emergencyToken);
        vi.stubEnv('CVF_BREAK_GLASS_TOKEN_ISSUED_AT', undefined);
        const headers = { 'x-cvf-break-glass': emergencyToken };

        expect((await POST(request('POST', '', headers))).status).toBe(401);
        expect((await GET(request('GET', '', headers))).status).toBe(401);
        expect((await DELETE(request('DELETE', '', headers))).status).toBe(401);
        expect(processOpenClawMessage).not.toHaveBeenCalled();
        expect(getProposalHistory).not.toHaveBeenCalled();
        expect(clearProposalHistory).not.toHaveBeenCalled();
    });

    it('passes a verified member POST to the engine', async () => {
        verifiedSession.mockResolvedValue(memberSession);
        vi.mocked(processOpenClawMessage).mockResolvedValue({
            proposal: {
                id: 'proposal-1', source: 'openclaw', action: 'summarize', payload: {},
                createdAt: 1, confidence: 1, riskLevel: 'low',
            },
            guard: { allowed: true },
            decision: { status: 'approved' },
            response: 'Test response',
            mode: 'mock',
        });
        const post = request('POST');

        expect((await POST(post)).status).toBe(200);
        expect(verifiedSession).toHaveBeenCalledWith(post);
        expect(processOpenClawMessage).toHaveBeenCalledWith('Summarize the report', {});
    });

    it('returns 403 for history reads and resets by a verified member', async () => {
        verifiedSession.mockResolvedValue(memberSession);

        expect((await GET(request('GET'))).status).toBe(403);
        expect((await DELETE(request('DELETE'))).status).toBe(403);
        expect(getProposalHistory).not.toHaveBeenCalled();
        expect(clearProposalHistory).not.toHaveBeenCalled();
    });

    it('returns shared history to an admin without clearing it when the old query is present', async () => {
        verifiedSession.mockResolvedValue(adminSession);
        const proposals = [{
            id: 'proposal-1', action: 'summarize', source: 'openclaw', riskLevel: 'low',
            state: 'approved', time: '09:00', confidence: 1,
        }];
        vi.mocked(getProposalHistory).mockReturnValue(proposals);

        const response = await GET(request('GET', '?clear=true'));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({ proposals });
        expect(clearProposalHistory).not.toHaveBeenCalled();
    });

    it('resets shared history on an admin DELETE', async () => {
        verifiedSession.mockResolvedValue(adminSession);

        const response = await DELETE(request('DELETE'));

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ proposals: [], cleared: true });
        expect(clearProposalHistory).toHaveBeenCalledOnce();
    });
});
