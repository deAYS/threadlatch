import { restoreSnapshot } from '../core/apply-changes.js';
import { appendRevision } from '../core/workflow.js';
import type { Workspace } from './useWorkspace.js';
export function SourcesView({
  t,
  label,
  revision,
  perform,
  commit,
  archive,
  busy,
}: Workspace['sourcesProps']) {
  return (
    <section className="history-grid">
      <div>
        <h2>{t('sourceList')}</h2>
        {!archive.conversations.length && <p>{t('noSources')}</p>}
        {archive.conversations.map((c) => (
          <article className="conversation" key={c.id}>
            <h3>
              {c.title} <span className="mono">{c.id.slice(0, 8)}</span>
            </h3>
            {c.messages.map((m) => (
              <div id={'source-' + m.id} key={m.id} className="source-message">
                <span className="eyebrow">
                  {label(m.role)} / {m.ordinal + 1} / {m.id.slice(0, 8)}
                </span>
                <pre>{m.text}</pre>
              </div>
            ))}
          </article>
        ))}
      </div>
      <div className="history-rail">
        <h2>{t('history')}</h2>
        {[...archive.revisions].reverse().map((r) => (
          <article key={r.id}>
            <span className="mono">{r.id.slice(0, 8)}</span>
            <p>
              {r.actor} · {r.createdAt.slice(0, 19)}
            </p>
            {r.id !== revision!.id && (
              <button
                disabled={busy}
                onClick={() =>
                  void perform(() => commit(appendRevision(archive, restoreSnapshot(revision!, r))))
                }
              >
                {t('restore')}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
