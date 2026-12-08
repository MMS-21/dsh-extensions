import { mkdir, readFile, writeFile, rename, rm, readdir, realpath, open, unlink, rmdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { randomUUID } from 'node:crypto';

const owners = new Map();
const openingOwners = new Map();
const canonicalThreadRecord=id=>id==='thread-state-v2'||id.startsWith('thread-view-v2-');

/** Exclusive v2 workspace owner. It is never acquired by the legacy journal. */
export async function openThreadJournalOwner(root, workspaceId) {
  if (!isAbsolute(root) || typeof workspaceId !== 'string' || !workspaceId) throw new Error('Trusted workspace and absolute journal root are required.');
  await mkdir(root, { recursive: true });
  const canonical = await realpath(root);
  const existing = owners.get(canonical);
  if (existing) {
    if (existing.workspaceId !== workspaceId) throw Object.assign(new Error('Journal root is owned by another workspace.'), { code: 'WRITER_BUSY' });
    return existing.acquire();
  }
  const pending = openingOwners.get(canonical);
  if (pending) {
    const owner = await pending;
    if (owner.workspaceId !== workspaceId) throw Object.assign(new Error('Journal root is owned by another workspace.'), { code: 'WRITER_BUSY' });
    return owner.acquire();
  }
  let finishOpening, failOpening;
  const opening = new Promise((resolve, reject) => { finishOpening = resolve; failOpening = reject; });
  opening.catch(() => {});
  openingOwners.set(canonical, opening);
  try {
  const lock = join(canonical, 'thread-writer-v2.lock');
  try { await mkdir(lock); } catch (error) {
    if (error.code === 'EEXIST') throw Object.assign(new Error('Workspace writer lock exists; manual recovery is required.'), { code: 'WRITER_BUSY' });
    throw error;
  }
  const diagnostic = join(lock, 'owner.json');
  try { await writeFile(diagnostic, JSON.stringify({ pid: process.pid, nonce: randomUUID(), bootTime: Date.now() - Math.floor(process.uptime() * 1000), workspaceId }), { flag: 'wx' }); }
  catch (error) { await rmdir(lock).catch(() => {}); throw error; }
  let queue = Promise.resolve(), closed = false, references = 0;
  const readRecord = async id => {
    try { const value = JSON.parse(await readFile(join(canonical, `${id}.json`), 'utf8')); if (value.id !== id) throw new Error('Journal identity mismatch.'); return value; }
    catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
  };
  const writeRecord = async (id, value) => {
    if (!value || value.id !== id) throw new Error('Journal identity mismatch.');
    const serialized = JSON.stringify(value, (_key, entry) => {
      if (entry === undefined || typeof entry === 'function' || typeof entry === 'symbol' || (typeof entry === 'number' && !Number.isFinite(entry)))
        throw new Error('Journal requires lossless JSON.');
      return entry;
    });
    if (Buffer.byteLength(serialized, 'utf8') > 8 * 1024 * 1024) throw Object.assign(new Error('Journal document exceeds the size limit.'), { code: 'LIMIT' });
    const destination = join(canonical, `${id}.json`), temporary = `${destination}.${randomUUID()}.tmp`;
    let handle, created = false;
    try {
      handle = await open(temporary, 'wx'); created = true; await handle.writeFile(serialized); await handle.sync(); await handle.close(); handle = undefined;
      await rename(temporary, destination);
      let directory;
      try { directory = await open(canonical, 'r'); await directory.sync(); }
      catch (error) { if (!['EINVAL', 'ENOTSUP', 'EISDIR', 'EPERM'].includes(error.code)) throw error; }
      finally { await directory?.close(); }
    } finally { await handle?.close(); if (created) await rm(temporary, { force: true }); }
    return value;
  };
  const owner = {
    workspaceId,
    read(id) {
      if (closed) return Promise.reject(new Error('Writer is closed.'));
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return Promise.reject(new Error('Invalid journal identity.'));
      const operation = queue.catch(() => {}).then(async () => {
        try { const value = JSON.parse(await readFile(join(canonical, `${id}.json`), 'utf8')); if (value.id !== id) throw new Error('Journal identity mismatch.'); return value; }
        catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
      });
      queue = operation;
      return operation;
    },
    listIds(prefix) {
      if (closed) return Promise.reject(new Error('Writer is closed.'));
      if (typeof prefix !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(prefix)) return Promise.reject(new Error('Invalid journal prefix.'));
      const operation = queue.catch(() => {}).then(async () => {
        try { return (await readdir(canonical)).filter(name => name.startsWith(prefix) && /^[a-zA-Z0-9_-]+\.json$/.test(name)).map(name => name.slice(0, -5)); }
        catch (error) { if (error.code === 'ENOENT') return []; throw error; }
      });
      queue = operation;
      return operation;
    },
    /** Legacy journal writes share the workspace owner and atomic replacement. */
    put(value) {
      if (closed) return Promise.reject(new Error('Writer is closed.'));
      if (!value || typeof value.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(value.id)) return Promise.reject(new Error('Invalid journal identity.'));
      if(canonicalThreadRecord(value.id))return Promise.reject(Object.assign(new Error('Canonical thread records require revisioned owner updates.'),{code:'UPGRADE_REQUIRED'}));
      const operation = queue.catch(() => {}).then(() => writeRecord(value.id, value));
      queue = operation;
      return operation;
    },
    /** Read/check/apply/write under the same owner queue for legacy identity metadata. */
    mutate(id, updater) {
      if (closed) return Promise.reject(new Error('Writer is closed.'));
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || typeof updater !== 'function') return Promise.reject(new Error('Invalid journal mutation.'));
      if(canonicalThreadRecord(id))return Promise.reject(Object.assign(new Error('Canonical thread records require revisioned owner updates.'),{code:'UPGRADE_REQUIRED'}));
      const operation = queue.catch(() => {}).then(async () => {
        const next=updater(await readRecord(id));
        if(next&&typeof next.then==='function'){Promise.resolve(next).catch(()=>{});throw new TypeError('Journal mutation callbacks must be synchronous.');}
        return writeRecord(id,next);
      });
      queue = operation;
      return operation;
    },
    update(id, command, updater) {
      if (closed) return Promise.reject(new Error('Writer is closed.'));
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || !command || typeof command !== 'object' || typeof updater !== 'function') return Promise.reject(new Error('Invalid journal update.'));
      const {expectedRevision, requestId, principal, inputDigest} = command;
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || typeof requestId !== 'string' || !requestId || typeof principal !== 'string' || !principal || typeof inputDigest !== 'string' || !inputDigest) return Promise.reject(new Error('Revision and operation receipt are required.'));
      const operation = queue.catch(() => {}).then(async () => {
        const destination = join(canonical, `${id}.json`);
        let current;
        try { current = JSON.parse(await readFile(destination, 'utf8')); if (current.id !== id) throw new Error('Journal identity mismatch.'); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        const receipts = current?.receipts ?? [];
        const prior = receipts.find(row => row.requestId === requestId && row.principal === principal);
        if (prior) {
          if (prior.inputDigest !== inputDigest) throw Object.assign(new Error('Request ID was reused with different input.'), {code:'CONFLICT'});
          return current;
        }
        if ((current?.revision ?? 0) !== expectedRevision) throw Object.assign(new Error('Workspace revision changed.'), {code:'CONFLICT'});
        const next = await updater(current);
        if (!next || next.id !== id) throw new Error('Journal identity mismatch.');
        next.revision = expectedRevision + 1;
        next.receipts = [...receipts, {requestId, principal, inputDigest}];
        if (next.receipts.length > 2000) throw Object.assign(new Error('Operation receipt limit reached.'), {code:'LIMIT'});
        return writeRecord(id, next);
      });
      queue = operation;
      return operation;
    },
    acquire() {
      if (closed) throw new Error('Writer is closed.');
      references++;
      let released = false;
      return {
        read: (...args) => released ? Promise.reject(new Error('Writer lease is closed.')) : owner.read(...args),
        listIds: (...args) => released ? Promise.reject(new Error('Writer lease is closed.')) : owner.listIds(...args),
        put: (...args) => released ? Promise.reject(new Error('Writer lease is closed.')) : owner.put(...args),
        mutate: (...args) => released ? Promise.reject(new Error('Writer lease is closed.')) : owner.mutate(...args),
        update: (...args) => released ? Promise.reject(new Error('Writer lease is closed.')) : owner.update(...args),
        async dispose() {
          if (released) return;
          released = true;
          if (--references) return;
          closed = true; await queue.catch(() => {});
          await unlink(diagnostic); await rmdir(lock); owners.delete(canonical);
        }
      };
    }
  };
  owners.set(canonical, owner);
  finishOpening(owner);
  return owner.acquire();
  } catch (error) {
    failOpening(error);
    throw error;
  } finally {
    openingOwners.delete(canonical);
  }
}

/** Host-side journal. root must be selected by the host, never by a model argument. */
export function createOperationJournal(root, workspaceId = 'legacy-journal') {
  if (!isAbsolute(root)) throw new Error('Journal root must be absolute.');
  const file = id => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid operation identity.');
    return join(root, `${id}.json`);
  };
  async function withOwner(work) {
    const owner = await openThreadJournalOwner(root, workspaceId);
    try { return await work(owner); } finally { await owner.dispose(); }
  }
  const puts = new Map();
  const serialize = value => JSON.stringify(value, (_key, entry) => {
    if (entry === undefined || typeof entry === 'function' || typeof entry === 'symbol' || (typeof entry === 'number' && !Number.isFinite(entry)))
      throw new Error('Journal requires lossless JSON.');
    return entry;
  });
  return {
    async listIds(prefix) {
      if(!/^[a-zA-Z0-9_-]+$/.test(prefix))throw new Error('Invalid journal prefix.');
      return withOwner(owner=>owner.listIds(prefix));
    },
    async get(id) { file(id); return withOwner(owner=>owner.read(id)); },
    put(operation) {
      file(operation?.id); serialize(operation);
      if(canonicalThreadRecord(operation.id))throw Object.assign(new Error('Canonical thread records require revisioned owner updates.'),{code:'UPGRADE_REQUIRED'});
      const previous=puts.get(operation.id)||Promise.resolve();
      const pending=previous.catch(()=>{}).then(()=>withOwner(owner=>owner.put(operation)));
      puts.set(operation.id,pending);
      void pending.finally(()=>{if(puts.get(operation.id)===pending)puts.delete(operation.id);}).catch(()=>{});
      return pending;
    },
    update(id, updater) { file(id); if(canonicalThreadRecord(id))return Promise.reject(Object.assign(new Error('Canonical thread records require revisioned owner updates.'),{code:'UPGRADE_REQUIRED'}));return withOwner(owner=>owner.mutate(id,updater)); },
  };
}
