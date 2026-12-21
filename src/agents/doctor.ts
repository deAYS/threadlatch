import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolveCliRunner } from './cli-runner.js';
import { FileProjectRepository, safePath } from '../storage/file-projects.js';
import { readInstallManifest, digest, VERSION } from './install-skills.js';
// Keep in sync with package.json engines and the CI runtime matrix.
export const SUPPORTED_RUNTIMES = 'Node.js 22 (22.12 or later), 24 or 26';
export function supportedRuntime(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  return (major === 22 && minor >= 12) || major === 24 || major === 26;
}
export type SetupReport = {
  ok: boolean;
  version: string;
  checks: Array<{ name: string; ok: boolean; action: string }>;
  nextAction: string;
  runner: { node: string; cli: string } | null;
};
async function gitProtection(root: string) {
  const name = 'Git memory protection';
  const git = (...args: string[]) =>
    spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
  const repo = git('rev-parse', '--is-inside-work-tree');
  const inGit = repo.stdout?.trim() === 'true';
  if (inGit) {
    const tracked = git('ls-files', '--', '.threadlatch/');
    if (tracked.status !== 0)
      return { name, ok: false, action: 'Check the Git index before committing project memory.' };
    if (tracked.stdout)
      return {
        name,
        ok: false,
        action:
          'Memory files are tracked by Git. Review the index and remove private files from tracking before committing.',
      };
    if (git('check-ignore', '-q', '--', '.threadlatch/').status !== 0)
      return {
        name,
        ok: false,
        action: 'Run setup and check for rules overriding .threadlatch/ in .gitignore.',
      };
  }
  try {
    const rules = await readFile(await safePath(root, '.gitignore'), 'utf8');
    if (rules.split(/\r?\n/).includes('.threadlatch/'))
      return {
        name: inGit ? name : 'Local .gitignore rule (Git index unchecked)',
        ok: true,
        action: '',
      };
  } catch {
    // An uninitialized project may have no ignore file yet.
  }
  return { name, ok: false, action: 'Run setup to restore the .threadlatch/ rule in .gitignore.' };
}
export async function inspectSetup(root: string, searchPath?: string): Promise<SetupReport> {
  const checks: SetupReport['checks'] = [
    {
      name: 'Node.js runtime',
      ok: supportedRuntime(),
      action: `Use ${SUPPORTED_RUNTIMES}.`,
    },
  ];
  try {
    await access(fileURLToPath(new URL('../cli/index.js', import.meta.url)));
    checks.push({ name: 'CLI build', ok: true, action: '' });
  } catch {
    checks.push({
      name: 'CLI build',
      ok: false,
      action: 'Build the source package with npm run build:cli, or reinstall the tested tarball.',
    });
  }
  let runnerOk = false;
  const protection = await gitProtection(root);
  if (protection) checks.push(protection);
  const runner = await resolveCliRunner(root, searchPath);
  if (runner) {
    const result = spawnSync(process.execPath, [runner, 'version'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
    });
    runnerOk = result.status === 0 && result.stdout?.trim() === VERSION;
  }
  checks.push({
    name: 'CLI access from project',
    ok: runnerOk,
    action:
      'Make the tested CLI available in this agent session on PATH, or install the local tarball as the project dependency. Then run doctor again from that session.',
  });
  try {
    await access(root, constants.W_OK);
    checks.push({ name: 'Project writable', ok: true, action: '' });
  } catch {
    checks.push({
      name: 'Project writable',
      ok: false,
      action: 'Choose an existing writable project directory.',
    });
  }
  try {
    await new FileProjectRepository().load(root, false);
    checks.push({ name: 'Project archive', ok: true, action: '' });
  } catch {
    checks.push({
      name: 'Project archive',
      ok: false,
      action:
        'Run threadlatch setup --agent codex (or claude-code/both); preserve a corrupt archive before recovery.',
    });
  }
  const invocations: string[] = [];
  try {
    const manifest = await readInstallManifest(root);
    if (manifest.files.some((f) => f.path.startsWith('.agents/')))
      invocations.push('$threadlatch in Codex');
    if (manifest.files.some((f) => f.path.startsWith('.claude/')))
      invocations.push('/threadlatch in Claude Code');
    if (!manifest.files.length)
      checks.push({
        name: 'Project skills',
        ok: false,
        action: 'Run threadlatch skills install --agent codex (or claude-code/both).',
      });
    for (const f of manifest.files) {
      let ok = false;
      try {
        ok =
          digest(await readFile(await safePath(root, f.path), 'utf8')) === f.digest &&
          f.version === VERSION;
      } catch {
        /* actionable result below */
      }
      checks.push({
        name: f.path,
        ok,
        action: ok
          ? ''
          : 'Preserve edited files; reconcile them before running skills install to update.',
      });
    }
  } catch {
    checks.push({
      name: 'Install manifest',
      ok: false,
      action: 'Inspect .threadlatch/install-manifest.json and preserve edited skill files.',
    });
  }
  return {
    runner: runner ? { node: process.execPath, cli: runner } : null,
    ok: checks.every((c) => c.ok),
    version: VERSION,
    checks,
    nextAction:
      checks.find((c) => !c.ok)?.action ??
      `Continue with ${invocations.join(' or ')}. If the skill is missing, start a new session.`,
  };
}
