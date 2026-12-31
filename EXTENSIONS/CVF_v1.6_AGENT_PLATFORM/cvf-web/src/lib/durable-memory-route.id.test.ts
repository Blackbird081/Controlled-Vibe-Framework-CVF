import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { evaluateDurableMemoryRoute } from './durable-memory-route';
import { applyDLPPatterns } from './dlp-filter-core';

const directory = mkdtempSync(path.join(os.tmpdir(), 'cvf-memory-id-'));
afterEach(() => rmSync(directory, { recursive: true, force: true }));

it('reads stored memories whose ids and scope look like identity numbers, and keeps both in the receipt only', () => {
    // One id made by the Web app and one chosen by a caller of /api/memory/write, newest first.
    const ids = ['s1-a1b2c3d4-e5f6-4a7b-8c9d-123456789012', '079123456789'];
    const scope = 'project:079987654321';
    for (const text of [...ids, scope]) expect(applyDLPPatterns(text).wasRedacted).toBe(true);

    const storePath = path.join(directory, 'memory.json');
    writeFileSync(storePath, JSON.stringify(ids.map((id, index) => ({
        id, tier: 'skill', scope, actorId: 'user-1', originPrincipalId: 'user-1', lifecycleState: 'semantic',
        summary: `Weekly report note ${'AB'[index]}.`, provenanceScore: 1, createdAt: 1770000000000, updatedAt: 1770000000000 - index,
    })).reverse()));

    const read = evaluateDurableMemoryRoute({
        actorId: 'user-1', originPrincipalId: 'user-1', actorRole: 'OPERATOR', storePath, defaultQuery: '',
        request: { durableMemory: { enabled: true, tier: 'skill', scope, query: '', policy: { actorAuthorized: true } } },
    });
    // "memory 1" in the prompt is the first id in the receipt.
    expect(read.receipt).toMatchObject({ scope, memoryIds: ids });
    expect(read.promptBlock).toContain('- memory 1: Weekly report note A.\n- memory 2: Weekly report note B.\n');
    for (const text of [...ids, scope]) expect(read.promptBlock).not.toContain(text);
    expect(applyDLPPatterns(read.promptBlock!).wasRedacted).toBe(false);
});
