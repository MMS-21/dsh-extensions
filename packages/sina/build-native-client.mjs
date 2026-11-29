import { readFile, writeFile } from 'node:fs/promises';
import { createExperienceSwitcher, experienceSwitcherCss } from './native/experience-switcher.mjs';
import { createSessionAdapter } from './native/session-adapter.mjs';
import { SINA_PRESET_ID } from './native/preset.mjs';
const source = await readFile(new URL('./native/client-source.js', import.meta.url), 'utf8');
const css = await readFile(new URL('./native/style.css', import.meta.url), 'utf8');
const helpers = `const SINA_PRESET_ID=${JSON.stringify(SINA_PRESET_ID)};\nconst createExperienceSwitcher=${createExperienceSwitcher.toString()};\nconst createSessionAdapter=${createSessionAdapter.toString()};\nconst EXPERIENCE_CSS=${JSON.stringify(experienceSwitcherCss)};\nconst NATIVE_CSS=${JSON.stringify(css)};`;
await writeFile(new URL('./native/client.js', import.meta.url), source.replace('// GENERATED HELPERS', helpers));
