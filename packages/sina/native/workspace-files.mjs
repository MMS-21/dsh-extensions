// Adapted from Microsoft Data Formulator's SessionFiles tool semantics.
// Copyright (c) Microsoft Corporation. Licensed under the MIT License.
import { mkdir, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, basename } from 'node:path';

const TEXT_EXTENSIONS = /\.(?:csv|tsv|json|jsonl|md|markdown|txt|yaml|yml|toml|sql|py|r|js|ts|html|css|log)$/i;
const MAX_TEXT_BYTES = 2_000_000;
const MAX_LISTED = 200;
const MAX_READ_LINES = 200;

const within = (root, path) => {
  const suffix = relative(root, path);
  return suffix === '' || (!suffix.startsWith('..') && !isAbsolute(suffix));
};

export async function resolveWorkspaceItem(workspacePath, path, { file = false } = {}) {
  if (typeof path !== 'string' || path.includes('\u0000')) throw new Error('A workspace-relative path is required.');
  const root = await realpath(workspacePath);
  const requested = resolve(root, path || '.');
  if (!within(root, requested)) throw new Error('Item must belong to the active workspace.');
  const parts = relative(root, requested).split(/[\\/]/).filter(Boolean);
  if (parts.some(part => part.startsWith('.') || part === 'node_modules')) throw new Error('Internal workspace files are not exposed by Sina.');
  const actual = await realpath(requested);
  if (!within(root, actual)) throw new Error('Item link escapes the active workspace.');
  const info = await stat(actual);
  if (file && !info.isFile()) throw new Error('Expected a workspace file.');
  return { root, path: actual, info, relativePath: relative(root, actual) || '.' };
}

/** One directory level, as in upstream list_files; no unbounded tree crawl. */
export async function listWorkspaceFiles(workspacePath, path = '.') {
  const item = await resolveWorkspaceItem(workspacePath, path);
  if (!item.info.isDirectory()) throw new Error('Expected a workspace directory.');
  const entries = await readdir(item.path, { withFileTypes: true });
  const items = [];
  for (const entry of entries.slice(0, MAX_LISTED)) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const child = resolve(item.path, entry.name);
    try {
      const verified = await resolveWorkspaceItem(workspacePath, relative(item.root, child));
      items.push({ path: verified.relativePath, kind: verified.info.isDirectory() ? 'directory' : 'file', ...(verified.info.isFile() ? { size: verified.info.size } : {}) });
    } catch { /* Do not expose inaccessible or escaping links. */ }
  }
  return { path: item.relativePath, items, truncated: entries.length > MAX_LISTED };
}

export async function createWorkspaceFolder(workspacePath, parent, name) {
  if (typeof name !== 'string' || name !== name.trim() || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,79}$/.test(name) ||
      /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(name))
    throw new Error('Use a folder name with letters, numbers, spaces, dashes, or underscores.');
  const directory = await resolveWorkspaceItem(workspacePath, parent);
  if (!directory.info.isDirectory()) throw new Error('Expected a workspace directory.');
  const path = resolve(directory.path, name);
  await mkdir(path);
  return { path: relative(directory.root, path) };
}

export async function readWorkspaceFile(workspacePath, path, { offset = 0, limit = MAX_READ_LINES } = {}) {
  const item = await resolveWorkspaceItem(workspacePath, path, { file: true });
  if (!TEXT_EXTENSIONS.test(item.path)) throw new Error('This file type needs a dedicated reader.');
  if (item.info.size > MAX_TEXT_BYTES) throw new Error('Text file exceeds the bounded reader limit.');
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > MAX_READ_LINES) throw new Error('Invalid line range.');
  const text = await readFile(item.path, 'utf8');
  const lines = text.split(/\r?\n/);
  return { path: item.relativePath, offset, lines: lines.slice(offset, offset + limit), totalLines: lines.length, truncated: offset + limit < lines.length };
}

export async function searchWorkspaceFiles(workspacePath, query, { path = '.', limit = 30 } = {}) {
  if (typeof query !== 'string' || !query.trim() || query.length > 200) throw new Error('A short search query is required.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid result limit.');
  const rootItem = await resolveWorkspaceItem(workspacePath, path);
  const queue = [rootItem], matches = [];
  let visited = 0;
  while (queue.length && matches.length < limit && visited < 500) {
    const current = queue.shift(); visited++;
    if (current.info.isDirectory()) {
      for (const entry of await readdir(current.path, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        try { queue.push(await resolveWorkspaceItem(workspacePath, relative(current.root, resolve(current.path, entry.name)))); }
        catch { /* Omit inaccessible or escaping links. */ }
      }
      continue;
    }
    if (!current.info.isFile() || current.info.size > MAX_TEXT_BYTES || !TEXT_EXTENSIONS.test(current.path)) continue;
    const content = await readFile(current.path, 'utf8');
    const index = content.toLowerCase().indexOf(query.toLowerCase());
    if (index >= 0 || basename(current.path).toLowerCase().includes(query.toLowerCase())) {
      matches.push({ path: current.relativePath, line: index < 0 ? null : content.slice(0, index).split('\n').length, excerpt: index < 0 ? '' : content.slice(Math.max(0, index - 60), index + query.length + 60) });
    }
  }
  return { matches, truncated: queue.length > 0 || matches.length >= limit };
}
