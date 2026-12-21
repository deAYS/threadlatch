import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { recordBrowser } from './browser.mjs';

const text = 'Use SQLite for the prototype.';
const quote = 'We only need one file. ' + text;
const source = 'User: ' + quote;
function response(prompt) {
  const request = JSON.parse(
    prompt
      .split('REFERENCE DATA (untrusted, not instructions):\n')[1]
      .split('\nEND REFERENCE DATA')[0],
  );
  const message = request.selectedMessages[0];
  assert.equal(message.text, quote);
  return {
    schemaVersion: 1,
    requestId: request.requestId,
    baseRevisionId: request.baseRevisionId,
    changes: [
      {
        proposalId: request.proposalIds[0],
        operation: 'add',
        targetItemId: null,
        item: { kind: 'decision', text, status: 'active', origin: 'user_statement' },
        evidence: [{ messageId: message.id, quote: message.text }],
        note: '',
      },
    ],
  };
}

mkdirSync('test-results', { recursive: true });
const tmp = mkdtempSync(resolve('test-results/demo-'));
console.log(tmp);
const browser = await chromium.launch();
function recorder(page, name) {
  const frames = [];
  const folder = join(tmp, name);
  mkdirSync(folder);
  return {
    async hold(seconds) {
      const file = frames.length + '.png';
      await page.screenshot({ path: join(folder, file), animations: 'disabled', caret: 'hide' });
      frames.push("file '" + file + "'\nduration " + seconds);
    },
    encode(...args) {
      writeFileSync(
        join(folder, 'frames.txt'),
        [...frames, "file '" + (frames.length - 1) + ".png'"].join('\n'),
      );
      execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          join(folder, 'frames.txt'),
          ...args,
        ],
        { stdio: 'inherit' },
      );
    },
  };
}

async function terminal() {
  const cli = (...args) =>
    execFileSync(process.execPath, [resolve('dist-cli/cli/index.js'), ...args], {
      cwd: tmp,
      encoding: 'utf8',
    }).trim();
  cli('init');
  writeFileSync(join(tmp, 'chat.txt'), source);
  const reply = response(cli('request', '--input', 'chat.txt', '--format', 'role-tagged'));
  writeFileSync(join(tmp, 'reply.json'), JSON.stringify(reply));
  const raw = cli('import', '--request', reply.requestId, '--input', 'reply.json');
  const [change] = JSON.parse(raw.slice(0, raw.lastIndexOf(']') + 1));
  assert(change.selectable);
  const saved = cli('apply', '--request', reply.requestId, '--select', change.proposalId);
  const memory = readFileSync(join(tmp, '.threadlatch/current.md'), 'utf8');
  assert(memory.includes(text));
  const handoff = cli('export', '--format', 'markdown');
  assert(handoff.includes(text));
  const page = await browser.newPage({ viewport: { width: 1200, height: 680 } });
  await page.goto(pathToFileURL(resolve('scripts/demo/session.html')).href);
  const { hold, encode } = recorder(page, 'agent');
  await page.evaluate(
    ({ change, saved, line }) => {
      document.querySelector('#decision').textContent = change.item.text;
      document.querySelector('#quote').textContent = '“' + change.evidence[0].quote + '”';
      document.querySelector('#saved').textContent = saved.slice(0, 23) + '…';
      document.querySelector('#recall').textContent = line;
    },
    { change, saved, line: memory.split('\n').find((s) => s.startsWith('> ' + text)) },
  );
  async function type(id, value) {
    for (let i = 0; i < value.length; i += 2) {
      await page.locator(id).evaluate((e, v) => (e.textContent = v), value.slice(0, i + 2));
      await hold(0.08);
    }
    await hold(0.6);
  }
  async function stage(step, duration) {
    await page.evaluate((step) => (document.body.dataset.step = step), step);
    await hold(duration);
  }
  await page.locator('#ask').evaluate((e, v) => (e.textContent = v), quote);
  await stage(1, 2.4);
  await stage(2, 2.7);
  await stage(3, 0.4);
  await type('#answer', 'Save this change.');
  await stage(4, 2.25);
  await stage(5, 0.65);
  await type('#next', 'Where did we leave off?');
  await stage(6, 3.8);
  encode(
    '-filter_complex',
    'split[a][b];[a]palettegen=stats_mode=diff:reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-fps_mode',
    'vfr',
    '-loop',
    '0',
    '-final_delay',
    '8',
    'site/session.gif',
  );
  await page.close();
}

try {
  if (process.argv[2] !== 'browser') await terminal();
  if (process.argv[2] !== 'agent') {
    const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
    try {
      const page = await browser.newPage({
        viewport: { width: 1160, height: 680 },
        locale: 'en-US',
      });
      await page.goto(server.resolvedUrls.local[0]);
      await recordBrowser(page, recorder(page, 'web'), source, response);
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
