import { manualEdit, resolveConflict } from '../core/apply-changes.js';
import { type MemoryItem } from '../core/schema.js';
import { appendRevision } from '../core/workflow.js';
import type { Workspace } from './useWorkspace.js';
export function MemoryView({
  t,
  label,
  revision,
  perform,
  commit,
  sourceQuotes,
  visibleItems,
  language,
  archive,
  showInactive,
  setShowInactive,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  kindFilter,
  setKindFilter,
  editItem,
  setEditItem,
  editText,
  setEditText,
  editStatus,
  setEditStatus,
}: Workspace['memoryProps']) {
  return (
    <section>
      <div className="memory-filters">
        <label>
          {t('searchMemory')}
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          {t('filterStatus')}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">{t('all')}</option>
            {(['active', 'proposed', 'superseded', 'rejected', 'resolved'] as const).map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('filterKind')}
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="all">{t('all')}</option>
            {(['decision', 'constraint', 'assumption', 'open_question', 'context'] as const).map(
              (s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      <p className="subtle">
        {visibleItems.length}/{revision!.items.length} {t('visibleCount')}
      </p>
      <label className="check-line">
        <input
          type="checkbox"
          checked={showInactive}
          onChange={(e) => setShowInactive(e.target.checked)}
        />
        {t('showInactive')}
      </label>
      {!!revision!.items.length && !visibleItems.length && (
        <div className="empty-state">
          <p>{t('noMatches')}</p>
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setKindFilter('all');
            }}
          >
            {t('clearFilters')}
          </button>
        </div>
      )}
      {!revision!.items.length && (
        <div className="empty-state">
          <h2>{t('noMemory')}</h2>
          <p>{t('firstStep')}</p>
        </div>
      )}
      <div className="memory-list">
        {visibleItems.map((item, index) => (
          <article key={item.id} className={'memory-item ' + item.status} data-testid="memory-item">
            <div className="item-number mono">{String(index + 1).padStart(2, '0')}</div>
            <div className="item-body">
              <div className="item-meta">
                <span className="kind">{label(item.kind)}</span>
                <span className={'pill ' + item.status}>{label(item.status)}</span>
                <span>{label(item.origin)}</span>
                {item.pinned && <span>● {t('pin')}</span>}
              </div>
              <h2>{item.text}</h2>
              {item.origin === 'manual' && <p className="subtle">{t('manualNotice')}</p>}
              <details>
                <summary>
                  {t('sourceDetails')} · {item.evidence.length}
                </summary>
                {sourceQuotes(item)}
              </details>
              <div className="item-actions">
                <button
                  onClick={() => {
                    setEditItem(item);
                    setEditText(item.text);
                    setEditStatus(item.status);
                  }}
                >
                  {t(item.status === 'superseded' ? 'historicalView' : 'manualEdit')}
                </button>
                <button
                  onClick={() =>
                    void perform(() =>
                      commit(
                        appendRevision(
                          archive,
                          manualEdit(revision!, item.id, { pinned: !item.pinned }),
                        ),
                      ),
                    )
                  }
                >
                  {item.pinned ? t('unpin') : t('pin')}
                </button>
              </div>
              {editItem?.id === item.id &&
                (item.status === 'superseded' ? (
                  <div className="edit-form">
                    <p>{t('historicalHelp')}</p>
                    <p>
                      {t('status')}: {label(item.status)}
                    </p>
                    <button onClick={() => setEditItem(null)}>{t('cancel')}</button>
                  </div>
                ) : (
                  <form
                    className="edit-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void perform(async () => {
                        await commit(
                          appendRevision(
                            archive,
                            manualEdit(revision!, item.id, {
                              text: editText,
                              status: editStatus,
                            }),
                          ),
                        );
                        setEditItem(null);
                      });
                    }}
                  >
                    <label htmlFor="edit-text">{t('itemText')}</label>
                    <textarea
                      id="edit-text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      required
                    />
                    <label htmlFor="edit-status">{t('status')}</label>
                    <select
                      id="edit-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as MemoryItem['status'])}
                    >
                      {(['active', 'proposed', 'rejected', 'resolved'] as const).map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </select>
                    <button className="primary">{t('saveEdit')}</button>
                    <button type="button" onClick={() => setEditItem(null)}>
                      {t('cancel')}
                    </button>
                  </form>
                ))}
            </div>
          </article>
        ))}
      </div>
      {revision!.conflicts
        .filter((c) => !c.resolved)
        .map((c) => (
          <article className="conflict-panel" key={c.id}>
            <h2>{t('conflict')}</h2>
            <p>{c.note}</p>
            {c.evidence.map((e, i) => (
              <blockquote key={i}>{e.quote}</blockquote>
            ))}
            <button
              onClick={() =>
                void perform(async () => {
                  const next = resolveConflict(
                    revision!,
                    c.id,
                    language === 'tr'
                      ? 'Kullanıcı çelişkiyi çözüldü işaretledi; mevcut madde metinleri korundu.'
                      : 'User marked conflict resolved; existing item wording retained.',
                  );
                  await commit(appendRevision(archive, next));
                })
              }
            >
              {t('resolveConflict')}
            </button>
          </article>
        ))}
    </section>
  );
}
