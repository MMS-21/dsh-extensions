import { test } from '@e2e-dev/web';
import { readFileSync } from 'node:fs';

function testEntryUrl() {
  const file = process.env.SINA_TEST_ENTRY || new URL('../../../../sina-evidence/native/entry.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).url;
}

test('records the isolated DSH shell and Sina panel runtime', async ({ app, screen, browser }) => {
  await browser.setViewport({ width: 1280, height: 800 });
  await browser.addInitScript(() => {
    const diagnostics = window as any;
    diagnostics.__SINA_RUNTIME_ERRORS__ = [];
    window.addEventListener('error', event => diagnostics.__SINA_RUNTIME_ERRORS__.push(String(event.error?.stack || event.message)));
    window.addEventListener('unhandledrejection', event => diagnostics.__SINA_RUNTIME_ERRORS__.push(String(event.reason?.stack || event.reason)));
  });
  await app.open(testEntryUrl());
  await screen.getByRole('button', 'New session').first().waitFor();
  const getStarted = await browser.evaluate(() => [...document.querySelectorAll('[role="dialog"]')]
    .some(dialog => dialog.textContent?.includes('Get started')));
  if (getStarted) await screen.getByRole('dialog', 'Get started').getByRole('button', 'Close').tap();

  const shell = await browser.evaluate(() => {
    const boot = (window as any).__DSH_BOOT__;
    const entries = boot?.entries ?? boot?.modules ?? boot?.graph?.entries ?? [];
    return {
      title: document.title,
      bootKeys: boot ? Object.keys(boot) : [],
      moduleIds: Array.isArray(entries) ? entries.map((entry: any) => entry.id ?? entry.name).filter(Boolean) : [],
      scripts: performance.getEntriesByType('resource').map((entry: any) => new URL(entry.name).pathname).filter((path: string) => path.startsWith('/plugins/')),
      body: document.body.innerText.slice(0, 1800),
    };
  });
  console.log('SINA_SHELL_RUNTIME', JSON.stringify(shell));
  await app.screenshot('isolated-dsh-shell');

  await screen.getByRole('button', 'Standard mode').tap();
  const presetMenu = await browser.evaluate(() => ({
    body: document.body.innerText.slice(-1400),
    dialogs: [...document.querySelectorAll('[role="dialog"],[role="menu"],[role="listbox"]')].map(element => element.innerText),
  }));
  console.log('AGENT_MODE_MENU', JSON.stringify(presetMenu));
  await app.screenshot('isolated-agent-mode-menu');

  await screen.getByText('Sina', { exact: true }).tap();
  await screen.getByRole('button', 'New session').first().tap();
  await screen.getByRole('button', 'Spatial view').waitFor({ timeout: 15000 });
  const thread = await browser.evaluate(() => ({
    body: document.body.innerText.slice(-1600),
    shadowText: [...document.querySelectorAll('*')].map(element => (element as HTMLElement).shadowRoot)
      .filter(Boolean).map(root => root!.querySelector('div')?.innerText?.slice(-1400)),
    errors: (window as any).__SINA_RUNTIME_ERRORS__,
  }));
  console.log('EMPTY_SINA_THREAD', JSON.stringify(thread));
  await app.screenshot('isolated-empty-sina-thread');

  await screen.getByRole('button', 'Connected data').tap();
  const panel = await browser.evaluate(() => {
    const row = ((window as any).__DSH_BOOT__?.entries || []).find((entry: any) => entry.id === '@local/dsh-sina');
    return {
    body: document.body.innerText.slice(-2200),
    runtimeErrors: (window as any).__SINA_RUNTIME_ERRORS__,
    sinaManifestRow: row ? Object.fromEntries(['id', 'name', 'rev', 'immediately', 'inject'].filter(key => key in row).map(key => [key, row[key]])) : null,
    shadowRoots: [...document.querySelectorAll('*')].map(element => (element as HTMLElement).shadowRoot).filter(Boolean)
      .map(root => ({ text: root!.textContent?.slice(0, 1200), sinaRoot: Boolean(root!.querySelector('.sn-root')) })),
    mountedRoots: document.querySelectorAll('.sn-root').length,
    sinaPanels: [...document.querySelectorAll('[aria-label]')]
      .filter(element => /connected data/i.test(element.getAttribute('aria-label') || ''))
      .length,
  };
  });
  console.log('SINA_PANEL_RUNTIME', JSON.stringify(panel));
  await app.screenshot('isolated-sina-panel');
});
