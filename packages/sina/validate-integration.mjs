// Run with the packaged Electron in Node mode. Uses only an isolated test profile.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdir, cp, writeFile, access } from 'node:fs/promises';
const root = resolve(process.argv[2] || 'D:/DSH/sina-evidence/integration');
process.env.DSH_HOME = join(root, 'home');
const anchor = join(process.resourcesPath, 'app.asar', 'dsh', 'package.json');
const require = createRequire(anchor);
const bootApi = await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-app-boot')).href);
const profileDir = join(root, 'profile');
const packageDir = join(profileDir, 'node_modules', '@local', 'dsh-sina');
await mkdir(packageDir, { recursive: true });
const source = fileURLToPath(new URL('.', import.meta.url));
for (const file of ['package.json', 'index.js', 'client.js', 'runtime.mjs', 'rpc-contract.mjs', 'typert.host.js', 'cordis.patch.yml']) await cp(join(source, file), join(packageDir, file));
await writeFile(join(packageDir, 'cordis.patch.yml'), JSON.stringify([{ insert: [{ id: 'sina', name: '@local/dsh-sina', config: {
  python: 'D:/DSH/research/data-formulator/.venv/Scripts/python.exe', dataDir: join(root, 'data'),
} }] }]));
await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'sina-integration-profile', private: true, dependencies: { '@local/dsh-sina': 'file:./node_modules/@local/dsh-sina' },
  dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', '@local/dsh-sina'] } } }));
const configPath = join(profileDir, 'cordis.yml'); await writeFile(configPath, '[]\n');
// Fixture setup only: avoid treating first-run account/preview onboarding as a
// Sina regression. No credentials or account data are seeded.
await writeFile(join(profileDir, 'cordis.patch.yml'), JSON.stringify([
  { id: 'ui-settings-general', config: { welcomeNoticeVersion: '2026-09-28.1' } },
  { id: 'ui-settings-account', config: { version: 1, step: 'done' } },
]));
const profile = bootApi.loadProfileDirectory('sina-test', profileDir, anchor);
if (profile.skippedBundles.length) throw new Error(JSON.stringify(profile.skippedBundles));
const patches = [...profile.layers.flatMap(layer => layer.patches), ...profile.patches];
if (process.argv.includes('--inspect')) {
  console.log(JSON.stringify(bootApi.composeEntries([patches]).filter(row => /server|connect|typert|sina|client-runner/.test(row.name)), null, 2));
  process.exit(0);
}
const resolution = await bootApi.createRuntimeResolution({ installAnchor: anchor, profile, home: join(root, 'home') });
let ctx;
try {
  ctx = await bootApi.boot('sina-test', configPath, patches, async ctx => {
    new bootApi.PluginPackages(ctx, { resolution });
    ctx.provide('cmdlineArgs', { get: () => ['--no-open', '--host', '127.0.0.1', '--port', '54867'] });
    ctx.provide('appExit', code => { throw new Error(`Test host requested exit ${code}`); });
  }, pathToFileURL(join(profileDir, 'package.json')).href);
  console.log('SINA_TEST_BOOTED');
  console.log(JSON.stringify({ endpoints: ctx.typert.local.list().filter(x => x.namespace === 'sina'), services: Object.keys(ctx.reflect.props).filter(x => /sina|web|connection/.test(x)) }, null, 2));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await ctx.fiber.dispose(); process.exit(0); });
  const stopTimer = setInterval(async () => {
    if (!await access(join(root, 'stop.flag')).then(() => true, () => false)) return;
    clearInterval(stopTimer); await ctx.fiber.dispose(); process.exit(0);
  }, 500);
} catch (error) {
  console.error(error.stack);
  if (error.composition) console.error(JSON.stringify(error.composition, null, 2));
  process.exitCode = 1;
}
