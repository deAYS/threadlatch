import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { setup } from '../../src/agents/setup.js';
import { inspectSetup } from '../../src/agents/doctor.js';

it('repairs lost ignore rules without changing memory and reports tracked archives', async () => {
  const root = await mkdtemp(join(tmpdir(), 'memory git-'));
  const git = (...args: string[]) =>
    execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  git('init', '-q');
  await setup(root, ['codex']);
  const archive = join(root, '.threadlatch/project.json');
  const before = await readFile(archive);
  const ignore = join(root, '.gitignore');
  const check = async () =>
    (await inspectSetup(root, '')).checks.find((c) => c.name === 'Git memory protection');
  await writeFile(ignore, 'node_modules/');
  expect((await check())?.ok).toBe(false);
  await setup(root, ['codex']);
  await setup(root, ['codex']);
  expect(await readFile(ignore, 'utf8')).toBe('node_modules/\n.threadlatch/\n');
  expect(await readFile(archive)).toEqual(before);
  expect((await check())?.ok).toBe(true);
  expect(git('ls-files', '--others', '--exclude-standard', '--', '.threadlatch')).toBe('');
  await writeFile(ignore, '.threadlatch/\n!.threadlatch/\n');
  expect((await check())?.ok).toBe(false);
  await writeFile(ignore, '.threadlatch/\n');
  git('add', '-f', '.threadlatch/project.json');
  expect((await check())?.action).toContain('tracked');
});
