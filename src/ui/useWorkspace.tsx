import { useEffect, useRef, useState } from 'react';
import { WorkflowError, errorCode, type ErrorCode } from '../core/errors.js';
import { proposeDiff } from '../core/propose-diff.js';
import {
  currentRevision,
  parseArchive,
  type MemoryItem,
  type ProjectArchive,
} from '../core/schema.js';
import { buildHandoff } from '../export/handoff.js';
import { dictionaries, type Language, type TranslationKey } from '../i18n/index.js';
import { type ImportDraft } from '../import/parse-transcript.js';
import { cloneArchive } from '../storage/archive.js';
import { BrowserProjectRepository } from '../storage/projects.js';
import { createOperationQueue } from './operation-queue.js';
import { reviewState } from './review-state.js';
export const repo = new BrowserProjectRepository();
type View = 'memory' | 'review' | 'sources' | 'export' | 'import';
type SourceDraft = {
  source: string;
  title: string;
  format: ImportDraft['format'];
  draft: ImportDraft | null;
  base: string;
  included: number[];
  cursors: Record<number, number>;
  memoryScope: string[] | null;
  handoffScope: string[] | null;
  requestId: string;
};
export function useWorkspace() {
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem('threadlatch-language') === 'tr' ? 'tr' : 'en',
  );
  const t = (key: TranslationKey) => dictionaries[language][key];
  const label = (value: string) => (value in dictionaries.en ? t(value as TranslationKey) : value);
  const [projects, setProjects] = useState<ProjectArchive[]>([]),
    [archive, setArchive] = useState<ProjectArchive | null>(null);
  const [view, setView] = useState<View>('memory'),
    [projectName, setProjectName] = useState(''),
    [error, setError] = useState<{ code: ErrorCode; details: string } | null>(null),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const [source, setSource] = useState(''),
    [sourceTitle, setSourceTitle] = useState(''),
    [format, setFormat] = useState<ImportDraft['format']>('plain'),
    [draft, setDraft] = useState<ImportDraft | null>(null),
    [base, setBase] = useState('');
  const [included, setIncluded] = useState<number[]>([]),
    [cursors, setCursors] = useState<Record<number, number>>({});
  const [requestId, setRequestId] = useState(''),
    [resultRaw, setResultRaw] = useState(''),
    [selected, setSelected] = useState<string[]>([]),
    [showInactive, setShowInactive] = useState(false);
  const [search, setSearch] = useState(''),
    [statusFilter, setStatusFilter] = useState('all'),
    [kindFilter, setKindFilter] = useState('all');
  const replyDrafts = useRef<Record<string, string>>({});
  const sourceDrafts = useRef<Record<string, SourceDraft>>({});
  const [copiedRequestId, setCopiedRequestId] = useState('');
  const [budget, setBudget] = useState<8000 | 24000>(8000),
    [includeEvidence, setIncludeEvidence] = useState(false),
    [editItem, setEditItem] = useState<MemoryItem | null>(null),
    [editText, setEditText] = useState('');
  const [editStatus, setEditStatus] = useState<MemoryItem['status']>('proposed'),
    [memoryScope, setMemoryScope] = useState<string[] | null>(null);
  const [handoffScope, setHandoffScope] = useState<string[] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [enqueue] = useState(() => createOperationQueue());
  const pendingOperations = useRef(0);
  const revision = archive ? currentRevision(archive) : null;
  const request = archive?.requests.find((r) => r.requestId === requestId),
    batch = archive?.proposals.find((b) => b.requestId === requestId);
  const diff = revision && batch ? proposeDiff(revision, batch) : [];
  const review = archive && request ? reviewState(archive, request) : null;
  const handoff = revision
    ? buildHandoff(revision, {
        maxCodePoints: budget,
        includeEvidence,
        itemIds: handoffScope ?? undefined,
      })
    : null;
  function rememberSource() {
    if (!archive) return;
    sourceDrafts.current[archive.project.id] = {
      source,
      title: sourceTitle,
      format,
      draft,
      base,
      included,
      cursors,
      memoryScope,
      handoffScope,
      requestId,
    };
  }
  function choose(a: ProjectArchive) {
    rememberSource();
    const savedDraft = sourceDrafts.current[a.project.id];
    setArchive(a);
    localStorage.setItem('threadlatch-project', a.project.id);
    setSource(savedDraft?.source ?? '');
    setSourceTitle(savedDraft?.title ?? '');
    setFormat(savedDraft?.format ?? 'plain');
    setBase(savedDraft?.base ?? a.project.currentRevisionId);
    const activeRequestId = a.requests.some((r) => r.requestId === savedDraft?.requestId)
      ? savedDraft!.requestId
      : (a.requests.at(-1)?.requestId ?? '');
    setRequestId(activeRequestId);
    setSelected([]);
    setResultRaw(replyDrafts.current[activeRequestId] ?? '');
    setDraft(savedDraft?.draft ?? null);
    setIncluded(savedDraft?.included ?? []);
    setCursors(savedDraft?.cursors ?? {});
    setEditItem(null);
    setSearch('');
    setStatusFilter('all');
    setKindFilter('all');
    const eligible = new Set(
      currentRevision(a)
        .items.filter((i) => ['active', 'proposed'].includes(i.status))
        .map((i) => i.id),
    );
    setMemoryScope(savedDraft?.memoryScope?.filter((id) => eligible.has(id)) ?? null);
    setHandoffScope(savedDraft?.handoffScope?.filter((id) => eligible.has(id)) ?? null);
    setView('memory');
  }
  async function refresh(activeId?: string) {
    const all = await repo.list();
    setProjects(all);
    const active = all.find(
      (a) => a.project.id === (activeId ?? localStorage.getItem('threadlatch-project')),
    );
    if (active && archive?.project.id === active.project.id) {
      if (archive.project.currentRevisionId !== active.project.currentRevisionId) setSelected([]);
      setArchive(active);
      const eligible = new Set(
        currentRevision(active)
          .items.filter((i) => ['active', 'proposed'].includes(i.status))
          .map((i) => i.id),
      );
      setMemoryScope((scope) => (scope === null ? null : scope.filter((id) => eligible.has(id))));
      setHandoffScope((scope) => (scope === null ? null : scope.filter((id) => eligible.has(id))));
    } else if (active) choose(active);
    else if (all.length && activeId === undefined) choose(all[0]);
    else setArchive(null);
  }
  async function perform(work: () => Promise<void>) {
    pendingOperations.current++;
    setBusy(true);
    await enqueue(async () => {
      setError(null);
      setNotice('');
      try {
        await work();
      } catch (e) {
        setError({ code: errorCode(e), details: e instanceof Error ? e.message : '' });
      } finally {
        pendingOperations.current--;
        if (!pendingOperations.current) setBusy(false);
      }
    });
  }
  async function commit(next: ProjectArchive) {
    if (!archive) return;
    const revisionChanged = next.project.currentRevisionId !== archive.project.currentRevisionId;
    await repo.save(next, archive.project.currentRevisionId);
    if (revisionChanged) setSelected([]);
    const eligible = new Set(
      currentRevision(next)
        .items.filter((item) => item.status === 'active' || item.status === 'proposed')
        .map((item) => item.id),
    );
    setMemoryScope((scope) => (scope === null ? null : scope.filter((id) => eligible.has(id))));
    setHandoffScope((scope) => (scope === null ? null : scope.filter((id) => eligible.has(id))));
    setArchive(next);
    setProjects((previous) => previous.map((p) => (p.project.id === next.project.id ? next : p)));
    setNotice(t(revisionChanged ? 'saved' : 'pendingSaved'));
  }
  useEffect(() => {
    void perform(() => refresh());
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('threadlatch-language', language);
  }, [language]);
  async function copy(text: string, analysis = false) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(t(analysis ? 'requestCopied' : 'copied'));
      if (analysis) setCopiedRequestId(requestId);
    } catch {
      if (analysis) document.getElementById('request-details')?.setAttribute('open', '');
      setNotice(
        language === 'tr'
          ? 'Aşağıdaki metni seçip elle kopyala.'
          : 'Select the text below and copy it manually.',
      );
    }
  }
  async function importBackup(file?: File) {
    if (!file) return;
    await perform(async () => {
      if (file.size > 10 * 1_048_576)
        throw new WorkflowError('input_size', 'Backup exceeds 10 MiB.');
      let a = parseArchive(await file.text());
      if (await repo.load(a.project.id)) a = await cloneArchive(a);
      await repo.create(a);
      await refresh(a.project.id);
      setNotice(t('imported'));
    });
  }
  function startSource() {
    setView('import');
    if (!source && !draft) setBase(archive!.project.currentRevisionId);
  }
  const sourceQuotes = (item: MemoryItem) =>
    item.evidence.map((e, n) => (
      <div key={n} className="source-quote">
        <blockquote>{e.quote}</blockquote>
        <button
          className="text-button"
          onClick={() => {
            setView('sources');
            setTimeout(() => document.getElementById('source-' + e.messageId)?.scrollIntoView(), 0);
          }}
        >
          {t('showSource')} · {e.messageId.slice(0, 8)}
        </button>
      </div>
    ));
  const actionable =
    revision?.items.filter((i) => i.status === 'active' || i.status === 'proposed') ?? [];
  const visibleItems =
    revision?.items.filter(
      (i) =>
        (statusFilter === 'all'
          ? showInactive || ['active', 'proposed'].includes(i.status)
          : i.status === statusFilter) &&
        (kindFilter === 'all' || i.kind === kindFilter) &&
        i.text.toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language)),
    ) ?? [];
  const scopePicker = (
    title: TranslationKey,
    scope: string[] | null,
    setScope: (ids: string[] | null) => void,
  ) => (
    <details className="memory-scope">
      <summary>
        {t(title)} · {scope?.length ?? actionable.length}/{actionable.length}
      </summary>
      <button onClick={() => setScope(null)}>{t('allMemory')}</button>
      {actionable.map((item) => (
        <label key={item.id} className="check-line">
          <input
            type="checkbox"
            checked={scope === null || scope.includes(item.id)}
            onChange={(e) => {
              const ids = scope ?? actionable.map((i) => i.id);
              setScope(e.target.checked ? [...ids, item.id] : ids.filter((mid) => mid !== item.id));
            }}
          />
          {item.text}
        </label>
      ))}
    </details>
  );
  const scopeControls = scopePicker('memoryScope', memoryScope, setMemoryScope);
  return {
    shell: {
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
    },
    memoryProps: {
      t,
      label,
      revision,
      perform,
      commit,
      sourceQuotes,
      visibleItems,
      language,
      archive: archive!,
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
    },
    importProps: {
      t,
      sourceDrafts,
      perform,
      commit,
      scopeControls,
      archive: archive!,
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
    },
    reviewProps: {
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
      archive: archive!,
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
    },
    sourcesProps: { t, label, revision, perform, commit, archive: archive!, busy, source },
    handoffProps: {
      t,
      dialog,
      handoff,
      copy,
      importBackup,
      scopePicker,
      archive: archive!,
      busy,
      budget,
      setBudget,
      includeEvidence,
      setIncludeEvidence,
      handoffScope,
      setHandoffScope,
    },
  };
}
export type Workspace = ReturnType<typeof useWorkspace>;
