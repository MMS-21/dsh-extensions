import { beforeEach, describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { readFileSync } from 'node:fs';

function testEntryUrl() {
  const file = process.env.SINA_TEST_ENTRY || new URL('../../../../sina-evidence/native/entry.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).url;
}

describe('Sina in isolated DSH', () => {
  beforeEach(async ({ app, screen }) => {
    await app.open(testEntryUrl());
    await screen.getByRole('combobox', 'Experience').waitFor();
  });

  test('loads the real analytics app through the host HTTP startup route', async ({ screen, browser }) => {
    const startupResponse = browser.waitForResponse('**/api/sina/start', { timeout: 120000 });

    await screen.getByRole('combobox', 'Experience').selectOption('Sina — analytics');
    const response = await startupResponse;
    const frame = browser.frameLocator('iframe[title="Sina analytics"]');
    await frame.getByRole('heading', "First, let's Select a model").waitFor({ timeout: 60000 });

    expect(response.status).toBe(200);
    await expect(frame.getByRole('heading', "First, let's Select a model")).toBeVisible();
  });

  test('preserves unsaved edits across experience switches', async ({ screen, browser }) => {
    const draft = 'Sina integration draft — do not send.';
    const composer = screen.getByRole('textbox', 'Describe what you want to build, / commands, @ files or sessions');
    await composer.fill(draft);
    // This credential-free fixture prompts on first composer interaction.
    await screen.getByRole('dialog', 'Get started').getByRole('button', 'Close').tap();
    await screen.getByRole('dialog', 'Get started').waitFor({ state: 'hidden' });
    await screen.getByRole('combobox', 'Experience').selectOption('Sina — analytics');
    const frame = browser.frameLocator('iframe[title="Sina analytics"]');
    await frame.getByRole('heading', "First, let's Select a model").getByRole('button', 'Select a model').tap();
    await frame.getByRole('textbox', 'Model').fill('sina-preserve-draft');
    await frame.getByRole('dialog', 'Models').waitFor();

    await screen.getByRole('combobox', 'Experience').selectOption('DSH');
    const returnedDraft = await composer.inputValue();
    await screen.getByRole('combobox', 'Experience').selectOption('Sina — analytics');
    await frame.getByRole('dialog', 'Models').waitFor();

    expect(returnedDraft).toBe(draft);
    await expect(frame.getByRole('textbox', 'Model')).toHaveValue('sina-preserve-draft');
  });
});
