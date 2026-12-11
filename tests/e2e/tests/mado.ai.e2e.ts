import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

test('navigates to a linked Markdown document using an agent', async ({ app, agent, screen }) => {
  await app.open('/index.md');
  await expect(screen.getByRole('heading', { name: 'Initial heading', exact: true })).toBeVisible();
  await agent.act('Open the next Markdown document using the link in the document body.');
  await expect(screen.getByRole('heading', { name: 'Next document', exact: true })).toBeVisible();
});
