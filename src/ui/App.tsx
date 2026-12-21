import { createProject, serializeArchive } from '../core/schema.js';
import { addConversationRequest, applyProposals, importProposals } from '../core/workflow.js';
import { type Language } from '../i18n/index.js';
import { finalizeImport, parseTranscript } from '../import/parse-transcript.js';
import { download } from './download.js';
import { HandoffView } from './HandoffView.js';
import { ImportView } from './ImportView.js';
import { MemoryView } from './MemoryView.js';
import { ReviewView } from './ReviewView.js';
import { SourcesView } from './SourcesView.js';
import { repo, useWorkspace } from './useWorkspace.js';
async function exampleProject() {
  const a = createProject('Fieldnotes · synthetic example');
  const c = await finalizeImport(
    parseTranscript(
      'User: Keep all project memory on this device.\nAssistant: We could add cloud sync later.\nUser: Which format should the handoff use?',
      'role-tagged',
    ),
    a.project.id,
    a.project.currentRevisionId,
  );
  const prepared = addConversationRequest(a, c),
    req = prepared.request;
  const changes = [
    {
      kind: 'constraint',
      text: 'Keep project memory on this device.',
      status: 'active',
      origin: 'user_statement',
    },
    {
      kind: 'context',
      text: 'Cloud sync is a suggestion for later.',
      status: 'proposed',
      origin: 'assistant_suggestion',
    },
    {
      kind: 'open_question',
      text: 'Which format should the handoff use?',
      status: 'active',
      origin: 'user_statement',
    },
  ].map((item, i) => ({
    proposalId: req.proposalIds[i],
    operation: 'add',
    targetItemId: null,
    item,
    evidence: [{ messageId: c.messages[i].id, quote: c.messages[i].text }],
    note: '',
  }));
  const imported = importProposals(
    prepared.archive,
    req.requestId,
    JSON.stringify({
      schemaVersion: 1,
      requestId: req.requestId,
      baseRevisionId: req.baseRevisionId,
      changes,
    }),
  );
  return applyProposals(imported.archive, req.requestId, req.proposalIds.slice(0, 3));
}
export function App() {
  const workspace = useWorkspace();
  const {
    t,
    dialog,
    revision,
    batch,
    rememberSource,
    choose,
    refresh,
    perform,
    importBackup,
    startSource,
    language,
    setLanguage,
    projects,
    archive,
    setArchive,
    view,
    setView,
    projectName,
    setProjectName,
    error,
    setError,
    notice,
    busy,
  } = workspace.shell;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">
        {t('skip')}
      </a>
      <aside className="sidebar" aria-label="ThreadLatch">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ╋
          </span>
          <span>
            ThreadLatch<span className="brand-sub">PROJECT MEMORY</span>
          </span>
        </div>
        <span className="preview-badge">{t('previewBadge')}</span>
        <div className="project-picker">
          <label htmlFor="project-picker">{t('project')}</label>
          <select
            id="project-picker"
            value={archive?.project.id ?? ''}
            onChange={(e) => {
              const a = projects.find((p) => p.project.id === e.target.value);
              if (a) choose(a);
              else {
                rememberSource();
                setArchive(null);
                setView('memory');
              }
            }}
          >
            <option value="">{t('noProjects')}</option>
            {projects.map((p) => (
              <option key={p.project.id} value={p.project.id}>
                {p.project.title}
              </option>
            ))}
          </select>
        </div>
        <nav aria-label={t('projection')}>
          {(['memory', 'review', 'sources', 'export'] as const).map((v, i) => (
            <button
              type="button"
              key={v}
              disabled={!archive}
              aria-current={view === v ? 'page' : undefined}
              onClick={() => {
                setView(v);
                setError(null);
              }}
            >
              <span aria-hidden="true">0{i + 1}</span>
              {t(v)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p className="local-note">
            <span className="status-dot" />
            {t('local')}
          </p>
          <label htmlFor="language">{t('language')}</label>
          <select
            id="language"
            aria-label="Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="tr">Türkçe</option>
          </select>
          <p className="privacy-note">{t('privacy')}</p>
        </div>
      </aside>
      <main id="content" className="workspace" aria-busy={busy}>
        <header className="workspace-top">
          <span>{archive?.project.title ?? 'ThreadLatch / Workspace'}</span>
          <span className="mono">
            {revision ? 'REV ' + revision.id.slice(0, 8) : 'v0.1 preview'}
          </span>
        </header>
        {error && (
          <div className="error-box" role="alert">
            <strong>{t('error')}</strong>
            <p>{t(error.code)}</p>
            <details>
              <summary>{t('technicalDetails')}</summary>
              <p>{error.details}</p>
            </details>
            <div className="button-row">
              {['invalid_json', 'invalid_proposal', 'input_size'].includes(error.code) &&
                view === 'review' &&
                !batch && (
                  <button onClick={() => document.getElementById('analysis-result')?.focus()}>
                    {t('fixReply')}
                  </button>
                )}
              {['source_size', 'empty_source', 'analysis_size'].includes(error.code) &&
                view === 'import' && (
                  <button onClick={() => document.getElementById('source-text')?.focus()}>
                    {t('reviewSource')}
                  </button>
                )}
              {error.code === 'quota' && archive && (
                <button
                  onClick={() =>
                    download(
                      'threadlatch-backup.json',
                      serializeArchive(archive),
                      'application/json',
                    )
                  }
                >
                  {t('backup')}
                </button>
              )}
              <button onClick={() => void perform(() => refresh(archive?.project.id))}>
                {t('reload')}
              </button>
            </div>
          </div>
        )}
        <div role="status" className="notice">
          {notice}
        </div>
        {!archive ? (
          <section className="welcome">
            <span className="eyebrow">SOURCE-LINKED / LOCAL / PORTABLE</span>
            <h1>{t('emptyTitle')}</h1>
            <p className="lede">{t('subtitle')}</p>
            <p>{t('welcomeAction')}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void perform(async () => {
                  const a = createProject(projectName.trim());
                  await repo.create(a);
                  await refresh(a.project.id);
                });
              }}
            >
              <label htmlFor="project-name">{t('projectName')}</label>
              <div className="inline-form">
                <input
                  id="project-name"
                  required
                  maxLength={300}
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder={language === 'tr' ? 'Bir sonraki projem' : 'My next project'}
                />
                <button className="primary" disabled={busy}>
                  {t('create')}
                </button>
              </div>
            </form>
            <div className="welcome-actions">
              <button
                className="secondary"
                onClick={() =>
                  void perform(async () => {
                    const a = await exampleProject();
                    await repo.create(a);
                    await refresh(a.project.id);
                  })
                }
              >
                {t('example')} <span aria-hidden="true">↗</span>
              </button>
              <label className="file-button">
                {t('importBackup')}
                <input
                  type="file"
                  disabled={busy}
                  accept=".json,application/json"
                  aria-label={t('importBackup')}
                  onChange={(e) => void importBackup(e.target.files?.[0])}
                />
              </label>
            </div>
            <div className="welcome-strip">
              <span>01 · {t('addSource')}</span>
              <span>02 · {t('review')}</span>
              <span>03 · {t('export')}</span>
            </div>
          </section>
        ) : (
          <>
            <section className="page-heading">
              <div>
                <span className="eyebrow">{t('projection')}</span>
                <h1>{view === 'import' ? t('addSource') : t(view)}</h1>
              </div>
              <button
                className="primary"
                aria-label={t('addSource')}
                disabled={busy}
                onClick={startSource}
              >
                <span aria-hidden="true">+ </span>
                {t('addSource')}
              </button>
            </section>
            <div className="metrics">
              <span>
                <strong>{revision!.items.filter((i) => i.status === 'active').length}</strong>{' '}
                {t('active')}
              </span>
              <span>
                <strong>{archive.conversations.length}</strong> {t('sourcesCount')}
              </span>
              <span>
                <strong>{archive.revisions.length}</strong> {t('revisionCount')}
              </span>
              <span className="mono subtle">
                {t('latest')} / {revision!.createdAt.slice(0, 10)}
              </span>
            </div>
            {view === 'memory' && <MemoryView {...workspace.memoryProps} />}
            {view === 'import' && <ImportView {...workspace.importProps} />}
            {view === 'review' && <ReviewView {...workspace.reviewProps} />}
            {view === 'sources' && <SourcesView {...workspace.sourcesProps} />}
            {view === 'export' && <HandoffView {...workspace.handoffProps} />}
            <dialog ref={dialog} aria-labelledby="delete-title">
              <h2 id="delete-title">{t('delete')}</h2>
              <p>{t('deleteHelp')}</p>
              <div className="button-row">
                <button autoFocus onClick={() => dialog.current?.close()}>
                  {t('cancel')}
                </button>
                <button
                  className="danger"
                  onClick={() =>
                    void perform(async () => {
                      await repo.remove(archive.project.id);
                      localStorage.removeItem('threadlatch-project');
                      dialog.current?.close();
                      await refresh('');
                    })
                  }
                >
                  {t('deleteConfirm')}
                </button>
              </div>
            </dialog>
          </>
        )}
        <footer>
          <span>{t('tagline')}</span>
          <span>{t('instruction')}</span>
        </footer>
      </main>
    </div>
  );
}
