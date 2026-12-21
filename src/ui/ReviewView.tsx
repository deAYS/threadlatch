import { buildAnalysisPrompt } from '../analysis/prompt.js';
import { applyProposals, importProposals, reanalyzeRequest } from '../core/workflow.js';
import { reviewState } from './review-state.js';
import type { Workspace } from './useWorkspace.js';
export function ReviewView({
  t,
  label,
  replyDrafts,
  request,
  batch,
  diff,
  review,
  perform,
  commit,
  copy,
  scopeControls,
  archive,
  setView,
  busy,
  requestId,
  setRequestId,
  resultRaw,
  setResultRaw,
  selected,
  setSelected,
  copiedRequestId,
  memoryScope,
}: Workspace['reviewProps']) {
  return (
    <section className="flow-panel">
      <ol className="flow-steps" aria-label={t('stepsLabel')}>
        {(['stepSource', 'stepRequest', 'stepReply', 'stepSave'] as const).map((step, index) => (
          <li
            key={step}
            aria-current={
              index === (batch ? 3 : copiedRequestId === requestId || resultRaw ? 2 : 1)
                ? 'step'
                : undefined
            }
          >
            <span>{index + 1}</span>
            {t(step)}
          </li>
        ))}
      </ol>
      <p className="lede small">{t('bridgeHelp')}</p>
      <label htmlFor="pending">{t('pending')}</label>
      <select
        id="pending"
        value={requestId}
        onChange={(e) => {
          setRequestId(e.target.value);
          setResultRaw(replyDrafts.current[e.target.value] ?? '');
          setSelected([]);
        }}
      >
        {archive.requests.map((r) => (
          <option key={r.requestId} value={r.requestId}>
            {reviewState(archive, r).title} · {reviewState(archive, r).date} ·{' '}
            {t(reviewState(archive, r).status)}
          </option>
        ))}
      </select>
      {request ? (
        <>
          <div className="request-heading">
            <h2>{review?.title}</h2>
            <span className="pill" data-testid="request-status">
              {review && t(review.status)}
              {review && review.total > 0 ? ` · ${review.applied}/${review.total}` : ''}
            </span>
          </div>
          {review?.status === 'requestPartial' && <p>{t('partialHelp')}</p>}
          {review?.stale && review.status !== 'requestApplied' && (
            <p className="recovery-note">{t('reanalysisHelp')}</p>
          )}
          <p className="subtle">{t('scopeHelp')}</p>
          {scopeControls}
          <button
            className={review?.stale ? 'primary' : undefined}
            disabled={busy}
            onClick={() =>
              void perform(async () => {
                const retry = reanalyzeRequest(archive, requestId, memoryScope ?? undefined);
                await commit(retry.archive);
                setRequestId(retry.request.requestId);
                setSelected([]);
                setResultRaw('');
              })
            }
          >
            {t('retryAnalysis')}
          </button>
          {!batch && !review?.stale && (
            <div className="request-action">
              <h2>2 · {t('stepRequest')}</h2>
              <button
                className="primary"
                onClick={() => void copy(buildAnalysisPrompt(request), true)}
              >
                {t('copyRequest')}
              </button>
            </div>
          )}
          <details id="request-details" className="request-technical">
            <summary>{t('requestDetails')}</summary>
            <p className="mono">
              {request.requestId} · {request.baseRevisionId}
            </p>
            <label htmlFor="analysis-request">{t('analysisRequest')}</label>
            <p className="subtle">
              {t('excludedHistory')}: {request.excludedHistoryCount}
            </p>
            {request.omittedItemIds.length > 0 && (
              <p className="mono">
                {t('omittedMemory')}: {request.omittedItemIds.join(', ')}
              </p>
            )}
            <textarea
              id="analysis-request"
              readOnly
              rows={7}
              value={buildAnalysisPrompt(request)}
              spellCheck={false}
            />
            <button onClick={() => void copy(buildAnalysisPrompt(request))}>{t('copy')}</button>
          </details>
          {!batch && (
            <>
              <h2 className="reply-heading">3 · {t('stepReply')}</h2>
              <label htmlFor="analysis-result">{t('analysisResult')}</label>
              <textarea
                id="analysis-result"
                rows={8}
                value={resultRaw}
                onChange={(e) => {
                  setResultRaw(e.target.value);
                  replyDrafts.current[requestId] = e.target.value;
                }}
                spellCheck={false}
              />
              <button
                className="primary"
                disabled={busy || Boolean(review?.stale)}
                onClick={() =>
                  void perform(async () => {
                    const imported = importProposals(archive, requestId, resultRaw);
                    await commit(imported.archive);
                    setSelected([]);
                  })
                }
              >
                {t('validate')}
              </button>
            </>
          )}
        </>
      ) : (
        <p>{t('noChanges')}</p>
      )}
      {batch && (
        <div className="review-diff">
          <h2>4 · {t('stepSave')}</h2>
          <p>{t('selectHelp')}</p>
          <div className="review-toolbar">
            <span>
              {selected.length}/{diff.length} {t('selectedCount')}
            </span>
            <button
              onClick={() =>
                setSelected(diff.filter((d) => d.autoSelectable).map((d) => d.proposalId))
              }
            >
              {t('selectSafe')}
            </button>
          </div>
          {diff.map((d) => (
            <article key={d.proposalId} className="diff-item">
              <label className="check-line">
                <input
                  type="checkbox"
                  disabled={
                    Boolean(d.blocked) || d.alternativeIds.some((id) => selected.includes(id))
                  }
                  checked={selected.includes(d.proposalId)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, d.proposalId]
                        : selected.filter((s) => s !== d.proposalId),
                    )
                  }
                />
                <strong>
                  {d.operation === 'conflict' ? t('recordConflict') : label(d.operation)}
                </strong>
                <span className="pill">
                  {d.item
                    ? label(d.item.status)
                    : d.blockedCode
                      ? t(d.blockedCode)
                      : label(d.operation)}
                </span>
              </label>
              {d.blockedCode && <p>{t(d.blockedCode)}</p>}
              {d.alternativeIds.length > 0 && (
                <p className="alternative-note">{t('chooseAlternative')}</p>
              )}
              {d.before && (
                <div className="diff-before">
                  <span>{t('before')}</span>
                  <p>{d.before.text}</p>
                </div>
              )}
              {d.item && (
                <div className="diff-after">
                  <span>{t('after')}</span>
                  <p>{d.item.text}</p>
                </div>
              )}
              <p className="match-label">{t('sourceMatched')}</p>
              {d.evidence.map((e, i) => (
                <details key={i}>
                  <summary>
                    {t('sourceDetails')} · {e.messageId.slice(0, 8)}
                  </summary>
                  <blockquote>{e.quote}</blockquote>
                  <p className="mono">
                    {t('matchPositions')}:{' '}
                    {quotePositions(
                      request?.selectedMessages.find((m) => m.id === e.messageId)?.text ?? '',
                      e.quote,
                    ).join(', ')}
                  </p>
                </details>
              ))}
              {d.note && (
                <p>
                  {t('note')}: {d.note}
                </p>
              )}
            </article>
          ))}
          <button
            className="primary"
            disabled={busy || !selected.length}
            onClick={() =>
              void perform(async () => {
                await commit(applyProposals(archive, requestId, selected));
                setSelected([]);
                setView('memory');
              })
            }
          >
            {t('save')}
          </button>
        </div>
      )}
    </section>
  );
}
function quotePositions(text: string, quote: string) {
  const positions: number[] = [];
  let offset = 0;
  while ((offset = text.indexOf(quote, offset)) !== -1) {
    positions.push(offset);
    offset++;
  }
  return positions;
}
