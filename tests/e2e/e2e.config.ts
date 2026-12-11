import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

const url = process.env.MADO_E2E_URL;
if (!url) throw new Error('Start the suite with npm test or npm run test:ai.');
const ai = process.env.MADO_E2E_AI === '1';
const agentConfig = ai ? (await import('./model.local.ts')).default : {};

export default {
  ...agentConfig,
  targets: [{ name: 'web', engine: web(), app: { url } }],
  workers: 1,
  retries: 0,
  tests: ai ? 'tests/mado.ai.e2e.ts' : 'tests/mado.e2e.ts',
} satisfies E2EConfig;
