import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';
import { readFileSync } from 'node:fs';
const entryFile = process.env.SINA_TEST_ENTRY || new URL('../../../sina-evidence/native/entry.json', import.meta.url);
const origin = new URL(JSON.parse(readFileSync(entryFile, 'utf8')).url).origin;

export default {
  tests: 'tests/**/*.e2e.ts',
  targets: [{ name: 'isolated-dsh', engine: web(), app: { url: origin, environment: 'test' } }],
  workers: 1,
  retries: 0,
  timeout: 120000,
} satisfies E2EConfig;
