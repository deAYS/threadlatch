import { serializeArchive } from '../core/schema.js';
import { download } from './download.js';
import type { Workspace } from './useWorkspace.js';
export function HandoffView({
  t,
  dialog,
  handoff,
  copy,
  importBackup,
  scopePicker,
  archive,
  busy,
  budget,
  setBudget,
  includeEvidence,
  setIncludeEvidence,
  handoffScope,
  setHandoffScope,
}: Workspace['handoffProps']) {
  return (
    <section className="flow-panel">
      <p className="lede small">{t('exportHelp')}</p>
      {scopePicker('handoffScope', handoffScope, setHandoffScope)}
      <div className="form-row">
        <label>
          {t('budget')}
          <select
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value) as 8000 | 24000)}
          >
            <option value={8000}>8,000</option>
            <option value={24000}>24,000</option>
          </select>
        </label>
        <label className="check-line">
          <input
            type="checkbox"
            checked={includeEvidence}
            onChange={(e) => setIncludeEvidence(e.target.checked)}
          />
          {t('evidence')}
        </label>
      </div>
      {handoff?.ok ? (
        <>
          <label htmlFor="handoff">{t('handoffText')}</label>
          <textarea id="handoff" readOnly value={handoff.text} rows={15} />
          <div className="button-row">
            <button className="primary" onClick={() => void copy(handoff.text)}>
              {t('copy')}
            </button>
            <button
              onClick={() =>
                download('threadlatch-handoff.md', handoff.text, 'text/markdown;charset=utf-8')
              }
            >
              {t('downloadMd')}
            </button>
          </div>
        </>
      ) : (
        <p role="alert">{handoff && !handoff.ok ? t(handoff.code) : ''}</p>
      )}
      <div className="backup-box">
        <h2>JSON / {t('history')}</h2>
        <p>{t('backupHint')}</p>
        <button
          className="secondary"
          onClick={() =>
            download('threadlatch-backup.json', serializeArchive(archive), 'application/json')
          }
        >
          {t('backup')}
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
      <button className="danger" onClick={() => dialog.current?.showModal()}>
        {t('delete')}
      </button>
    </section>
  );
}
