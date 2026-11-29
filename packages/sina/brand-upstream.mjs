import { readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { upstreamCommit } from './runtime.mjs';

// A small, reproducible overlay; API identifiers, storage keys and credits stay upstream.
const root = resolve(process.argv[2] || '');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
if (commit !== upstreamCommit) throw new Error(`Expected upstream ${upstreamCommit}; found ${commit}. Review overlay before upgrading.`);
async function replace(file, before, after) {
  const path = join(root, file), source = await readFile(path, 'utf8');
  if (source.includes(after) && !source.includes(before)) return;
  if (!source.includes(before)) throw new Error(`Branding target changed: ${file}`);
  await writeFile(path, source.replaceAll(before, after));
}
await replace('src/app/App.tsx', 'export const toolName = "Data Formulator"', 'export const toolName = "Sina"');
await replace('index.html', '<title>Data Formulator</title>', '<title>Sina</title>');
await replace('index.html', 'name="Data Formulator"', 'name="Sina"');
for (const lang of ['en', 'zh']) {
  const path = join(root, 'src/i18n/locales', lang, 'common.json');
  const data = JSON.parse(await readFile(path, 'utf8'));
  const rename = value => typeof value === 'string' ? value.replaceAll('Data Formulator', 'Sina')
    : Array.isArray(value) ? value.map(rename)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, rename(entry)])) : value;
  await writeFile(path, JSON.stringify(rename(data), null, 2) + '\n');
}
const manifestPath = join(root, 'public/manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.name = manifest.short_name = 'Sina';
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
// Upstream lock embeds Microsoft's build-mirror URLs. Fetch the identical locked
// npm tarballs from the public registry; retain versions and integrity hashes.
const lockPath = join(root, 'yarn.lock');
const lock = await readFile(lockPath, 'utf8');
await writeFile(lockPath, lock.replace(/https:\/\/ms-feed-[^/]+\.pkgs\.visualstudio\.com\/1es-public\/_packaging\/npm-public\/npm\/registry\//g, 'https://registry.npmjs.org/'));
console.log(`Sina branding applied to upstream ${commit}. Microsoft license and About credits retained.`);
