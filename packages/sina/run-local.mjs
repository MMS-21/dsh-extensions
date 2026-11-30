import { createRuntime } from './runtime.mjs';
import { resolve, join } from 'node:path';

const root = resolve(process.argv[2] || '../../../research/data-formulator');
const runtime = createRuntime({
  python: join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'),
  dataDir: resolve(process.argv[3] || './.local-data'),
  timeoutMs: 120000,
});
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await runtime.stop(); process.exit(0); });
try { console.log(JSON.stringify(await runtime.start())); }
catch (error) { console.error(error.message); console.error(runtime.status().logFile); process.exitCode = 1; }
