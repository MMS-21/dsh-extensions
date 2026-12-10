import { beforeEach, describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { readFileSync } from 'node:fs';

function testEntryUrl() {
  const file = process.env.SINA_TEST_ENTRY || new URL('../../../../sina-evidence/native/entry.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).url;
}

describe('Sina host integration', () => {
  beforeEach(async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1280, height: 800 });
    await app.open(testEntryUrl());
    await screen.getByRole('button', 'New session').first().waitFor();
    const getStarted = await browser.evaluate(() => [...document.querySelectorAll('[role="dialog"]')]
      .some(dialog => dialog.textContent?.includes('Get started')));
    if (getStarted) await screen.getByRole('dialog', 'Get started').getByRole('button', 'Close').tap();
  });

  test('loads the Sina preset and mounts the existing Connected data surface', async ({ app, screen }) => {
    await screen.getByRole('button', 'Standard mode').tap();
    await screen.getByText('Sina', { exact: true }).tap();
    await expect(screen.getByRole('button', 'Sina')).toBeVisible();
    await app.screenshot('sina-native-preset');

    await screen.getByRole('button', 'Connected data').tap();
    const addData = screen.getByRole('button', 'Add data');
    await addData.waitFor({ timeout: 15000 });
    await expect(addData).toBeVisible();
    await app.screenshot('sina-connected-data-panel');
  });
});
