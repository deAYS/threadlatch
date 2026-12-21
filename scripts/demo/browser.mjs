import assert from 'node:assert/strict';

export async function recordBrowser(page, { hold, encode }, source, response) {
  page.setDefaultTimeout(4000);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  await field('Project name').fill('Atlas API');
  await button('Create project').click();
  await button('Add conversation').waitFor();
  // Keep the recording isolated from the system clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => (window.demoPrompt = text) },
    });
    document.body.insertAdjacentHTML(
      'beforeend',
      `
 <div id="chapter"><b>Atlas API</b><span></span><strong></strong></div>
 <div id="pointer"><svg width="32" height="36" viewBox="0 0 32 36"><path fill="#17251f" stroke="white" stroke-width="2" d="M2 2L27 20L16 21L23 32L17 35L11 24L3 31Z"/></svg></div>`,
    );
  });
  await page.addStyleTag({
    content: `
 body{padding-top:74px;padding-bottom:82px}
 .sidebar{top:74px;height:calc(100dvh - 74px)}
 #chapter{position:fixed;z-index:900;top:0;left:0;right:0;height:74px;display:flex;align-items:center;background:#17251f;color:#fafaf2;font:24px 'Segoe UI',sans-serif;padding:0 32px;gap:24px}
 #chapter b{font-size:23px;color:#d5f18d;margin-right:auto}
 #chapter span{font:20px Consolas,monospace;color:#d5f18d}
 #chapter strong{font-weight:500}
 #pointer{position:fixed;z-index:1000;pointer-events:none;border-radius:50%;background:#bef34370;width:54px;height:54px;transform:translate(-50%,-50%);border:1px solid #6e8f3266}
 #pointer svg{position:absolute;left:24px;top:24px}
 #pointer.press{background:#c2f04fcd;box-shadow:0 0 0 9px #adce6266}
 `,
  });
  let pos = { x: 760, y: 270, scroll: 0 };
  async function chapter(n, title) {
    await page.evaluate(
      ([n, title]) => {
        document.querySelector('#chapter span').textContent = '0' + n + ' / 06';
        document.querySelector('#chapter strong').textContent = title;
      },
      [n, title],
    );
  }
  async function point({ x, y, scroll }, press = false) {
    await page.evaluate(
      ({ x, y, scroll, press }) => {
        window.scrollTo({ top: scroll, behavior: 'instant' });
        const pointer = document.querySelector('#pointer');
        pointer.style.left = x + 'px';
        pointer.style.top = y + 'px';
        pointer.classList.toggle('press', press);
      },
      { x, y, scroll, press },
    );
  }
  async function move(target, at) {
    await target.waitFor();
    const end = await target.evaluate((el, at) => {
      const r = el.getBoundingClientRect();
      const x = r.left + Math.min(150, r.width / 2),
        y = r.top + Math.min(46, r.height / 2);
      const scroll = Math.max(
        0,
        Math.min(document.documentElement.scrollHeight - innerHeight, scrollY + y - at),
      );
      return { x, y: y + scrollY - scroll, scroll };
    }, at);
    pos.scroll = await page.evaluate(() => scrollY);
    for (let i = 1; i <= 12; i++) {
      const k = (1 - Math.cos((i * Math.PI) / 12)) / 2;
      const p = {};
      for (const key of ['x', 'y', 'scroll']) p[key] = pos[key] + (end[key] - pos[key]) * k;
      await point(p);
      await hold(0.04);
    }
    pos = end;
  }
  async function click(el, at, delay = 0.7) {
    await move(el, at);
    await hold(delay);
    await point(pos, true);
    await hold(0.16);
    await el.click();
    await point(pos);
  }
  await chapter(1, 'Start a conversation');
  await point(pos);
  await hold(1);
  await click(button('Add conversation'), 240);
  await chapter(2, 'Paste the chat and check who said what');
  await click(field('Conversation text'), 270, 0.25);
  await field('Conversation text').fill(source);
  await hold(1.3);
  await move(field('Transcript format'), 450);
  await field('Transcript format').selectOption('role-tagged');
  await hold(0.85);
  await click(button('Preview source'), 538);
  await click(button('Prepare analysis'), 546, 1.5);
  await chapter(3, 'Copy the request to your AI chat');
  await click(button('Copy request for your AI'), 360, 1.2);
  const prompt = await page.evaluate(() => window.demoPrompt);
  assert(prompt);
  await hold(0.6);
  await chapter(4, 'Paste the JSON reply and validate it');
  await click(field('Analysis result'), 340);
  await field('Analysis result').fill(JSON.stringify(response(prompt), null, 2));
  await field('Analysis result').evaluate((el) => (el.scrollTop = 0));
  await hold(0.9);
  await click(button('Validate result'), 535);
  await chapter(5, 'Check the quote and select the decision');
  const checkbox = page.locator('.diff-item input[type=checkbox]');
  await click(page.locator('.diff-item summary'), 440, 1);
  await click(checkbox, 192, 1.9);
  await page.screenshot({ path: 'site/review-poster.png', style: '#pointer {visibility:hidden}' });
  await click(button('Save selected changes'), 520, 1);
  const item = page.getByTestId('memory-item');
  await item.waitFor();
  assert((await item.innerText()).includes('Use SQLite'));
  await chapter(6, 'The decision is now in project memory');
  await click(item.locator('summary'), 422, 0.6);
  await page.evaluate(() => document.querySelector('#pointer').remove());
  await hold(3);

  encode(
    '-vf',
    'fps=25,format=yuv420p',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    '-an',
    'site/review.mp4',
  );
}
