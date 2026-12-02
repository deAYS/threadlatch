import { describe, expect, it } from 'vitest';
import { scenario, proposal } from '../helpers.js';
import { validateProposalBatch } from '../../src/analysis/validate-proposals.js';
import { applyChanges, manualEdit } from '../../src/core/apply-changes.js';
import { proposeDiff } from '../../src/core/propose-diff.js';
import { currentRevision, type ProjectArchive } from '../../src/core/schema.js';
import {
  addConversationRequest,
  applyProposals,
  importProposals,
} from '../../src/core/workflow.js';
import { parseTranscript, finalizeImport } from '../../src/import/parse-transcript.js';

async function withSavedDecision() {
  const { archive, request } = await scenario();
  return applyProposals(
    importProposals(archive, request.requestId, JSON.stringify(proposal(request))).archive,
    request.requestId,
    [request.proposalIds[0]],
  );
}

async function followUp(archive: ProjectArchive, text: string) {
  const conversation = await finalizeImport(
    parseTranscript(text, 'role-tagged'),
    archive.project.id,
    archive.project.currentRevisionId,
  );
  return addConversationRequest(archive, conversation);
}

describe('quotes as user authority', () => {
  it('does not activate an unrelated item backed by a one-character quote', async () => {
    const { request } = await scenario("User: Let's keep the API stable.");
    const batch = proposal(request, 'Use MongoDB.');
    batch.changes[0].evidence = [{ messageId: request.selectedMessages[0].id, quote: 'e' }];
    const r = validateProposalBatch(JSON.stringify(batch), request);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.batch.changes[0].item?.status).toBe('proposed');
  });

  it('does not activate an item that shares no words with its quote', async () => {
    const { request } = await scenario("User: Let's keep the API stable.");
    const batch = proposal(request, 'Use MongoDB.');
    batch.changes[0].evidence = [
      { messageId: request.selectedMessages[0].id, quote: 'keep the API stable' },
    ];
    const r = validateProposalBatch(JSON.stringify(batch), request);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.batch.changes[0].item?.status).toBe('proposed');
  });

  it('turns a reject backed by a one-character quote into an unresolved conflict', async () => {
    const saved = await withSavedDecision();
    const { request } = await followUp(saved, "User: Let's keep the API stable.");
    const batch = proposal(request);
    batch.changes[0] = {
      ...batch.changes[0],
      operation: 'reject',
      targetItemId: currentRevision(saved).items[0].id,
      item: null,
      evidence: [{ messageId: request.selectedMessages[0].id, quote: 'e' }],
    };
    const r = validateProposalBatch(JSON.stringify(batch), request);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.batch.changes[0].operation).toBe('conflict');
  });

  it('keeps a clear user decision active when the quote supports it', async () => {
    const { request } = await scenario('User: Vazgeçtim, yeşil olsun.');
    const r = validateProposalBatch(
      JSON.stringify(proposal(request, 'Renk teması yeşil.')),
      request,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.batch.changes[0].item?.status).toBe('active');
  });
});

describe('manually edited items', () => {
  it.each(['reject', 'resolve'] as const)(
    'require manual review before a model %s is applied',
    async (operation) => {
      const saved = await withSavedDecision();
      const item = currentRevision(saved).items[0];
      const edited = manualEdit(currentRevision(saved), item.id, {
        text: 'Use SQLite for local storage.',
      });
      saved.revisions.push(edited);
      saved.project.currentRevisionId = edited.id;

      const { archive, request } = await followUp(
        saved,
        'User: Drop SQLite, we are not using it anymore.',
      );
      const batch = proposal(request);
      batch.changes[0] = { ...batch.changes[0], operation, targetItemId: item.id, item: null };
      const imported = importProposals(archive, request.requestId, JSON.stringify(batch));
      const current = currentRevision(imported.archive);

      const [diff] = proposeDiff(current, imported.result.batch);
      expect(diff.blockedCode).toBe('manualReview');
      expect(diff.selectable).toBe(false);
      expect(() => applyChanges(current, imported.result.batch, [request.proposalIds[0]])).toThrow(
        /manual review/,
      );
    },
  );
});
