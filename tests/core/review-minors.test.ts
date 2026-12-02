import { describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scenario, proposal } from '../helpers.js';
import { validateProposalBatch } from '../../src/analysis/validate-proposals.js';
import { currentRevision } from '../../src/core/schema.js';
import {
  applyProposals,
  importProposals,
  addConversationRequest,
} from '../../src/core/workflow.js';
import { parseTranscript, finalizeImport } from '../../src/import/parse-transcript.js';
import { buildHandoff } from '../../src/export/handoff.js';
import { atomicWrite } from '../../src/storage/file-projects.js';

async function savedWithText(text: string) {
  const { archive, request } = await scenario();
  const batch = proposal(request, text);
  return applyProposals(
    importProposals(archive, request.requestId, JSON.stringify(batch)).archive,
    request.requestId,
    [request.proposalIds[0]],
  );
}

describe('handoff escaping', () => {
  it('keeps a bare carriage return inside the quoted item', async () => {
    const archive = await savedWithText('Use SQLite.\r# injected heading');
    const result = buildHandoff(currentRevision(archive), {
      maxCodePoints: 8000,
      includeEvidence: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.text).not.toContain('\r');
    expect(result.text).toContain('\n> \\# injected heading');
  });
});

describe('review labels on model notes', () => {
  async function unauthorisedReject(note: string) {
    const saved = await savedWithText('Use SQLite.');
    const conversation = await finalizeImport(
      parseTranscript('Assistant: We could drop SQLite later.', 'role-tagged'),
      saved.project.id,
      saved.project.currentRevisionId,
    );
    const { request } = addConversationRequest(saved, conversation);
    const batch = proposal(request);
    batch.changes[0] = {
      ...batch.changes[0],
      operation: 'reject',
      targetItemId: currentRevision(saved).items[0].id,
      item: null,
      note,
    };
    return validateProposalBatch(JSON.stringify(batch), request);
  }

  it('keeps the full model note when the label fits', async () => {
    const note = 'n'.repeat(3900);
    const r = await unauthorisedReject(note);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.batch.changes[0].operation).toBe('conflict');
    expect(r.batch.changes[0].note.startsWith('Unresolved:')).toBe(true);
    expect(r.batch.changes[0].note.endsWith(note)).toBe(true);
  });

  it('says so in the note when the label forces the model note to be shortened', async () => {
    const r = await unauthorisedReject('n'.repeat(3990));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const note = r.batch.changes[0].note;
    expect(note.length).toBeLessThanOrEqual(4000);
    expect(note.startsWith('Unresolved:')).toBe(true);
    expect(note).toMatch(/model note shortened by \d+ characters\]$/);
  });

  it('never splits an emoji when shortening', async () => {
    const r = await unauthorisedReject('🙂'.repeat(1995));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.batch.changes[0].note).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });
});

describe('file modes on atomic replace', () => {
  const posix = process.platform !== 'win32';

  it.runIf(posix)('creates files outside project memory as 644', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mode-'));
    await atomicWrite(join(root, '.gitignore'), 'node_modules/\n');
    expect((await stat(join(root, '.gitignore'))).mode & 0o777).toBe(0o644);
  });

  it.runIf(posix)('creates project memory files as 600', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mode-'));
    await mkdir(join(root, '.threadlatch'), { mode: 0o700 });
    await atomicWrite(join(root, '.threadlatch', 'current.md'), '# memory\n');
    expect((await stat(join(root, '.threadlatch', 'current.md'))).mode & 0o777).toBe(0o600);
  });

  it.runIf(posix)('keeps the mode of a file it replaces', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mode-'));
    const path = join(root, 'run.sh');
    await writeFile(path, '#!/bin/sh\n', { mode: 0o755 });
    await atomicWrite(path, '#!/bin/sh\necho ok\n');
    expect((await stat(path)).mode & 0o777).toBe(0o755);
  });
});
