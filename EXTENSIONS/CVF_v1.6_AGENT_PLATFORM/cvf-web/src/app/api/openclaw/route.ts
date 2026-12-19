import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiSession } from '@/lib/admin-session';
import { verifySessionCookie } from '@/lib/middleware-auth';
import {
    processOpenClawMessage,
    getProposalHistory,
    clearProposalHistory,
} from '@/lib/openclaw-engine';

function openClawDisabledResponse() {
    if (process.env.CVF_OPENCLAW_ENABLED === 'true') return null;

    return NextResponse.json({ error: 'OpenClaw is disabled' }, { status: 404 });
}

async function requireHistoryAccess(request: NextRequest) {
    return openClawDisabledResponse()
        ?? await requireAdminApiSession(request, '/api/openclaw', { allowBreakGlass: false });
}

/**
 * POST /api/openclaw — Process a message through the OpenClaw pipeline
 *
 * Body: { message: string, provider?: string, apiKey?: string, model?: string }
 * Returns: { proposal, guard, decision, response, mode }
 */
export async function POST(request: NextRequest) {
    const disabled = openClawDisabledResponse();
    if (disabled) return disabled;

    if (!await verifySessionCookie(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const body = await request.json();

        if (!body?.message || typeof body.message !== 'string' || !body.message.trim()) {
            return NextResponse.json(
                { error: 'Missing required field: message' },
                { status: 400 },
            );
        }

        const result = await processOpenClawMessage(body.message.trim(), {
            provider: body.provider,
            apiKey: body.apiKey,
            model: body.model,
        });

        return NextResponse.json(result);
    } catch (error) {
        console.error('OpenClaw API error:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Internal error' },
            { status: 500 },
        );
    }
}

/**
 * GET /api/openclaw - Return shared proposal history to administrators
 *
 * Returns: { proposals: StoredProposal[] }
 */
export async function GET(request: NextRequest) {
    const access = await requireHistoryAccess(request);
    if (access instanceof NextResponse) return access;

    return NextResponse.json({ proposals: getProposalHistory() }, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

/** DELETE /api/openclaw - Reset shared proposal history and token usage. */
export async function DELETE(request: NextRequest) {
    const access = await requireHistoryAccess(request);
    if (access instanceof NextResponse) return access;

    clearProposalHistory();
    return NextResponse.json({ proposals: [], cleared: true });
}
