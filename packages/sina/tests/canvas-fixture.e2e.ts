import { beforeEach, describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { readFileSync } from 'node:fs';

function testEntryUrl() {
  const file = process.env.SINA_TEST_ENTRY || new URL('../../../../sina-evidence/thread-canvas-fixture-20261130/entry.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).url;
}

describe('Sina mounted synthetic canvas fixture', () => {
  beforeEach(async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 1000 });
    await app.open(testEntryUrl());
    await screen.getByRole('button', 'New session').first().waitFor();
    const getStarted = await browser.evaluate(() => [...document.querySelectorAll('[role="dialog"]')]
      .some(dialog => dialog.textContent?.includes('Get started')));
    if (getStarted) await screen.getByRole('dialog', 'Get started').getByRole('button', 'Close').tap();
    await screen.getByRole('button', 'Standard mode').tap();
  });

  test('mounts the real canvas, exact anchors, artifacts, keyboard controls and all guide steps', async ({ app, screen, browser }) => {
    await screen.getByRole('button', 'Synthetic canvas fixture').tap();
    await screen.getByTestId('sina-fixture-banner').waitFor();
    await screen.getByRole('button', 'Spatial view').waitFor();
    await app.screenshot('canvas-fixture-synthetic-conversation');

    const legacyProjection = screen.getByRole('button', 'Use legacy projection');
    await expect(legacyProjection).toBeEnabled();
    await legacyProjection.tap();
    await expect(screen.getByTestId('sina-fixture-projection')).toContainText('legacy');
    await screen.getByRole('button', 'Spatial view').tap();
    const legacyCanvas = screen.getByRole('region', 'Spatial conversation canvas');
    await legacyCanvas.waitFor();
    const legacyBranch = screen.getByRole('group', /Synthetic fixture: explain the first request/);
    await legacyBranch.tap();
    const legacyExpand = legacyBranch.getByRole('button', 'Expand thread');
    if (await legacyExpand.isVisible()) await legacyExpand.tap();
    await expect(screen.getByRole('button', 'Go to branch source message, event 2')).toHaveCount(0);
    await expect(screen.getByText('Earlier history is incomplete or unverified', { exact: false })).toHaveCount(0);
    await app.screenshot('canvas-fixture-legacy-projection');
    await screen.getByRole('button', 'Conversation view').tap();
    const v2Projection = screen.getByRole('button', 'Use v2 projection');
    await expect(v2Projection).toBeEnabled();
    await v2Projection.tap();
    await expect(screen.getByTestId('sina-fixture-projection')).toContainText('v2');

    await screen.getByRole('button', 'Spatial view').tap();
    const canvas = screen.getByRole('region', 'Spatial conversation canvas');
    await canvas.waitFor();
    const cardSurface = await browser.evaluate(() => {
      const visit = (root: Document | ShadowRoot): { background: string; border: string } | undefined => {
        for (const node of root.querySelectorAll('*')) {
          if ((node as HTMLElement).classList?.contains('sina-spatial-card')) {
            const style = getComputedStyle(node);
            return { background: style.backgroundColor, border: style.borderWidth };
          }
          if (node.shadowRoot) {
            const nested = visit(node.shadowRoot);
            if (nested) return nested;
          }
        }
        return undefined;
      };
      return visit(document);
    });
    expect(cardSurface?.background).toBe('rgba(0, 0, 0, 0)');
    expect(cardSurface?.border).toBe('0px');
    await app.screenshot('canvas-fixture-spatial-overview');

    const zoomLevel = browser.locator('.sina-spatial-canvas');
    await expect(zoomLevel).toHaveAttribute('data-spatial-zoom', 'full');
    for (let step = 0; step < 3; step++) await screen.getByRole('button', 'Zoom out').tap();
    await expect(zoomLevel).toHaveAttribute('data-spatial-zoom', 'compact');
    for (let step = 0; step < 3; step++) await screen.getByRole('button', 'Zoom out').tap();
    await expect(zoomLevel).toHaveAttribute('data-spatial-zoom', 'overview');
    await app.screenshot('canvas-fixture-semantic-zoom-overview');
    await screen.getByRole('button', 'Zoom in').tap();
    await screen.getByRole('button', 'Zoom in').tap();
    await screen.getByRole('button', 'Zoom in').tap();
    await screen.getByRole('button', 'Zoom in').tap();
    await expect(zoomLevel).toHaveAttribute('data-spatial-zoom', 'full');

    const layer = browser.locator('.sina-spatial-layer');
    const beforePan = await layer.getAttribute('style');
    const viewportBox = await canvas.boundingBox();
    if (!viewportBox) throw new Error('Spatial viewport has no visible bounds.');
    const panX = viewportBox.x + viewportBox.width * 0.85;
    const panY = viewportBox.y + viewportBox.height * 0.72;
    await browser.mouse.move(panX, panY);
    await browser.mouse.down();
    await browser.mouse.move(panX + 56, panY + 24);
    await browser.mouse.up();
    const afterPan = await layer.getAttribute('style');
    expect(afterPan).not.toBe(beforePan);
    await app.screenshot('canvas-fixture-spatial-pan');

    const cards = browser.locator('.sina-spatial-card');
    const expandIfCollapsed = async (card: ReturnType<typeof screen.getByRole>) => {
      const expand = card.getByRole('button', 'Expand thread');
      if (await expand.isVisible()) await expand.tap();
    };
    await expect(cards.first()).toBeVisible();
    const ancestry = browser.locator('.sina-spatial-ancestry');
    await expect(ancestry).toHaveCount(2);
    const checkExactEdges = async () => {
      const observed = await browser.evaluate(() => {
        const findLayer = (root: Document | ShadowRoot): Element | null => {
          const layer = root.querySelector('.sina-spatial-layer');
          if (layer) return layer;
          for (const element of root.querySelectorAll('*')) {
            if (element.shadowRoot) {
              const nested = findLayer(element.shadowRoot);
              if (nested) return nested;
            }
          }
          return null;
        };
        const layer = findLayer(document);
        if (!layer) return [];
        const targets = [...layer.querySelectorAll('[data-spatial-origin-link]')];
        const sources = [...layer.querySelectorAll('[data-spatial-origin]')];
        return [...layer.querySelectorAll<SVGPathElement>('.sina-spatial-ancestry')].map((path, index) => {
          const target = targets[index];
          const id = target?.getAttribute('data-spatial-origin-link');
          const source = sources.find(node => node.getAttribute('data-spatial-origin') === id);
          const transform = path.getScreenCTM();
          if (!source || !target || !transform || path.getTotalLength() <= 0 ||
            getComputedStyle(path).stroke === 'none' || getComputedStyle(path).visibility !== 'visible') return {id, error: -1};
          const start = path.getPointAtLength(0).matrixTransform(transform);
          const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(transform);
          const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
          return {id, error: Math.max(Math.hypot(start.x-a.right,start.y-a.top-a.height/2),
            Math.hypot(end.x-b.left,end.y-b.top-b.height/2))};
        });
      });
      expect(observed.map(edge => edge.id).sort()).toEqual(['fixture-root:2','fixture-root:8']);
      for (const edge of observed) expect(edge.error >= 0 && edge.error < 2).toBe(true);
    };
    await checkExactEdges();
    await screen.getByRole('button', 'Zoom in').tap();
    await checkExactEdges();
    await screen.getByRole('button', 'Zoom out').tap();
    await cards.first().tap();
    await expect(cards.first()).toHaveAttribute('aria-selected', 'true');
    await app.screenshot('canvas-fixture-selection-highlight');

    const messageBranch = screen.getByRole('group', /Synthetic fixture: explain the first request/);
    await messageBranch.tap();
    await expandIfCollapsed(messageBranch);
    const branchSource = screen.getByRole('button', 'Go to branch source message, event 2');
    await branchSource.waitFor();
    await expect(branchSource).toContainText('fixture-root');
    await expect(branchSource).toContainText('native fork unverified');
    await app.screenshot('canvas-fixture-exact-message-ancestry');

    const artifactBranch = screen.getByRole('group', /Synthetic artifact branch/);
    await artifactBranch.tap();
    await expandIfCollapsed(artifactBranch);
    const chartSource = screen.getByRole('button', 'Go to branch source chart, event 8');
    await chartSource.waitFor();
    await expect(chartSource).toContainText('fixture-sales-chart');
    await expect(screen.getByText('Earlier history is incomplete or unverified', { exact: false })).toHaveCount(0);
    await app.screenshot('canvas-fixture-exact-artifact-ancestry');

    const incompleteBranch = screen.getByRole('group', /Synthetic incomplete-history branch/);
    await incompleteBranch.tap();
    await expandIfCollapsed(incompleteBranch);
    await expect(screen.getByText('Earlier history is incomplete or unverified', { exact: false })).toBeVisible();
    await expect(messageBranch.getByText('Earlier history is incomplete or unverified', { exact: false })).toHaveCount(0);
    await expect(artifactBranch.getByText('Earlier history is incomplete or unverified', { exact: false })).toHaveCount(0);
    await app.screenshot('canvas-fixture-artifact-and-history');

    const artifactThread = screen.getByRole('group', /Create a synthetic chart and summary/);
    await artifactThread.tap();
    await expandIfCollapsed(artifactThread);
    await artifactThread.focus();
    await browser.keyboard.press('Enter');
    const inspector = screen.getByRole('region', { name: /Thread details/ });
    await inspector.waitFor();
    await expect(inspector).toContainText('Create a synthetic chart and summary');
    await expect(inspector.getByRole('button', 'Synthetic summary')).toBeVisible();
    await app.screenshot('canvas-fixture-artifact-inspection');
    await browser.keyboard.press('Escape');
    await inspector.waitFor({ state: 'hidden' });

    await cards.first().tap();
    const move = screen.getByRole('button', 'Move selected (1)');
    await move.waitFor();
    const before = await cards.first().getAttribute('style');
    await move.tap();
    await browser.keyboard.press('ArrowRight');
    const after = await cards.first().getAttribute('style');
    expect(after).not.toBe(before);
    await checkExactEdges();
    await screen.getByRole('button', 'Finish moving').tap();

    await screen.getByRole('button', 'Spatial canvas options').tap();
    const options = screen.getByRole('menu');
    for (const operation of [
      'Branch (native host support unavailable)',
      'Pin reference (native host support unavailable)',
      'Synthesize (native host support unavailable)',
      'Latest work (native activity service unavailable)',
    ]) await expect(options.getByRole('menuitem', operation)).toHaveAttribute('aria-disabled', 'true');
    await screen.getByRole('menuitem', 'Five-step canvas guide').tap();
    const steps = [
      'Branch at an exact boundary',
      'Pin exact references',
      'Synthesize independently',
      'Check latest work',
      'Inspect without rerouting',
    ];
    for (let index = 0; index < steps.length; index++) {
      await screen.getByRole('dialog').getByText(steps[index], { exact: false }).waitFor();
      await app.screenshot('canvas-guide-step-' + (index + 1));
      if (index < steps.length - 1) await screen.getByRole('dialog').getByRole('button', 'Next').tap();
    }
    await screen.getByRole('dialog').getByRole('button', 'Back').tap();
    await screen.getByRole('dialog').getByRole('button', 'Next').tap();
    await screen.getByRole('dialog').getByRole('button', 'Finish').tap();
    await screen.getByRole('dialog').waitFor({ state: 'hidden' });

    await screen.getByRole('button', 'Spatial canvas options').tap();
    await screen.getByRole('menuitem', 'Five-step canvas guide').tap();
    await screen.getByRole('dialog').getByRole('button', 'Skip guide').tap();
    await screen.getByRole('dialog').waitFor({ state: 'hidden' });
    await app.screenshot('canvas-fixture-qualified-final');

    await screen.getByRole('button', 'Conversation view').tap();
    await screen.getByRole('tab', 'Synthetic summary').tap();
    await expect(screen.getByText(/Sales peak in Beta/)).toBeVisible();
    await app.screenshot('canvas-fixture-dataformulator-report-inspection');
  });
});
