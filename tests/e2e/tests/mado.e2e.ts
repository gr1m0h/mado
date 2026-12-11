import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

test('renders Markdown in the browser', async ({ app, screen }) => {
  await app.open('/index.md');
  await expect(screen.getByRole('heading', { name: 'Initial heading', exact: true })).toBeVisible();
});

test('navigates to a linked Markdown document', async ({ app, screen }) => {
  await app.open('/index.md');
  await expect(screen.getByRole('heading', { name: 'Initial heading', exact: true })).toBeVisible();
  await screen.getByRole('link', { name: 'Next document', exact: true }).tap();
  await expect(screen.getByRole('heading', { name: 'Next document', exact: true })).toBeVisible();
});

test('reflects file changes without a page reload', async ({ app, screen, context }) => {
  const root = process.env.MADO_E2E_FIXTURES;
  if (!root) throw new Error('Missing isolated fixture directory.');
  const file = join(root, 'live.md');
  const original = await readFile(file, 'utf8');
  // The server creates the watcher before sending SSE response headers.
  const [events] = await Promise.all([
    context.waitForResponse('**/__mado/events?path=live.md'),
    app.open('/live.md'),
  ]);
  expect(events.status).toBe(200);
  await expect(screen.getByRole('heading', { name: 'Live initial heading', exact: true })).toBeVisible();
  const timeOrigin = await context.evaluate(() => performance.timeOrigin);
  try {
    await writeFile(file, '# Live updated heading\n');
    await expect(screen.getByRole('heading', { name: 'Live updated heading', exact: true })).toBeVisible();
    await expect(screen.getByRole('heading', { name: 'Live initial heading', exact: true })).not.toBeVisible();
    expect(await context.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
  } finally {
    await writeFile(file, original);
  }
});
