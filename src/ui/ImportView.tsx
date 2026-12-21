import { WorkflowError } from '../core/errors.js';
import { addConversationRequest } from '../core/workflow.js';
import { finalizeImport, parseTranscript, type ImportDraft } from '../import/parse-transcript.js';
import type { Workspace } from './useWorkspace.js';
export function ImportView({
  t,
  sourceDrafts,
  perform,
  commit,
  scopeControls,
  archive,
  setView,
  busy,
  source,
  setSource,
  sourceTitle,
  setSourceTitle,
  format,
  setFormat,
  draft,
  setDraft,
  base,
  setBase,
  included,
  setIncluded,
  cursors,
  setCursors,
  setRequestId,
  setResultRaw,
  setSelected,
  memoryScope,
}: Workspace['importProps']) {
  return (
    <section className="flow-panel">
      <ol className="flow-steps" aria-label={t('stepsLabel')}>
        {(['stepSource', 'stepRequest', 'stepReply', 'stepSave'] as const).map((step, index) => (
          <li key={step} aria-current={index === 0 ? 'step' : undefined}>
            <span>{index + 1}</span>
            {t(step)}
          </li>
        ))}
      </ol>
      <p className="lede small">{t('sourceHelp')}</p>
      <label htmlFor="source-title">{t('sourceTitle')}</label>
      <input
        id="source-title"
        maxLength={300}
        value={sourceTitle}
        onChange={(e) => setSourceTitle(e.target.value)}
      />
      <label className="file-button">
        {t('sourceFile')}
        <input
          type="file"
          disabled={busy}
          accept=".txt,.md,text/plain,text/markdown"
          aria-label={t('sourceFile')}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f)
              void perform(async () => {
                if (f.size > 1_048_576)
                  throw new WorkflowError('source_size', 'Source size exceeds 1 MiB.');
                setSource(await f.text());
                setDraft(null);
              });
          }}
        />
      </label>
      <label htmlFor="source-text">{t('conversationText')}</label>
      <textarea
        id="source-text"
        value={source}
        onChange={(e) => {
          setSource(e.target.value);
          setDraft(null);
        }}
        rows={9}
        spellCheck={false}
      />
      <div className="form-row">
        <div>
          <label htmlFor="format">{t('format')}</label>
          <select
            id="format"
            value={format}
            onChange={(e) => {
              setFormat(e.target.value as ImportDraft['format']);
              setDraft(null);
            }}
          >
            <option value="plain">{t('plain')}</option>
            <option value="role-tagged">{t('tagged')}</option>
          </select>
        </div>
        <div>
          <label htmlFor="base">{t('base')}</label>
          <select id="base" value={base} onChange={(e) => setBase(e.target.value)}>
            {archive.revisions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id.slice(0, 8)} · {r.createdAt.slice(0, 16)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        className="secondary"
        disabled={busy}
        onClick={() =>
          void perform(async () => {
            const d = parseTranscript(source, format);
            setDraft(d);
            setIncluded(d.messages.map((_, i) => i));
          })
        }
      >
        {t('preview')}
      </button>
      {draft && (
        <div className="source-preview">
          {draft.warnings.map((w) => (
            <p className="subtle" key={w}>
              {draft.warnings.includes(w) ? t('unknownRoles') : w}
            </p>
          ))}
          {draft.messages.map((m, i) => (
            <div className="draft-message" key={i}>
              <div className="form-row">
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={included.includes(i)}
                    onChange={(e) =>
                      setIncluded(
                        e.target.checked ? [...included, i] : included.filter((n) => n !== i),
                      )
                    }
                  />
                  #{i + 1}
                </label>
                <label>
                  {t('role')} {i + 1}
                  <select
                    value={m.role}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        messages: draft.messages.map((x, n) =>
                          n === i ? { ...x, role: e.target.value as typeof m.role } : x,
                        ),
                      })
                    }
                  >
                    <option value="user">{t('user')}</option>
                    <option value="assistant">{t('assistant')}</option>
                    <option value="unknown">{t('unknown')}</option>
                  </select>
                </label>
              </div>
              <textarea
                aria-label={`Message ${i + 1}`}
                value={m.text}
                onSelect={(e) => setCursors({ ...cursors, [i]: e.currentTarget.selectionStart })}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    messages: draft.messages.map((x, n) =>
                      n === i ? { ...x, text: e.target.value } : x,
                    ),
                  })
                }
              />
              <button
                disabled={!cursors[i] || cursors[i] >= m.text.length}
                onClick={() => {
                  const at = cursors[i];
                  const messages = [...draft.messages];
                  messages.splice(
                    i,
                    1,
                    { ...m, text: m.text.slice(0, at) },
                    { ...m, text: m.text.slice(at) },
                  );
                  setDraft({ ...draft, messages });
                  setIncluded(
                    included.flatMap((n) => (n < i ? [n] : n === i ? [i, i + 1] : [n + 1])),
                  );
                  setCursors({});
                }}
              >
                {t('split')}
              </button>
            </div>
          ))}
          {scopeControls}
          <p className="subtle">
            {included.length}/{draft.messages.length} {t('selectedCount')}
          </p>
          <p className="subtle">{t('requestLimit')}</p>
          <button
            className="primary"
            disabled={busy || !included.length}
            onClick={() =>
              void perform(async () => {
                const c = await finalizeImport(draft, archive.project.id, base);
                c.title =
                  sourceTitle.trim() ||
                  c.messages
                    .find((_, i) => included.includes(i))!
                    .text.trim()
                    .slice(0, 100);
                const prepared = addConversationRequest(
                  archive,
                  c,
                  c.messages.filter((_, i) => included.includes(i)).map((m) => m.id),
                  memoryScope ?? undefined,
                );
                await commit(prepared.archive);
                setRequestId(prepared.request.requestId);
                setResultRaw('');
                setSource('');
                setSourceTitle('');
                setDraft(null);
                delete sourceDrafts.current[archive.project.id];
                setView('review');
                setSelected([]);
              })
            }
          >
            {t('prepare')}
          </button>
        </div>
      )}
    </section>
  );
}
