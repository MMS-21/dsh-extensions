import { mkdir, readFile, writeFile, rename, rm, readdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { randomUUID } from 'node:crypto';

/** Host-side journal. root must be selected by the host, never by a model argument. */
export function createOperationJournal(root) {
  if (!isAbsolute(root)) throw new Error('Journal root must be absolute.');
  const file = id => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid operation identity.');
    return join(root, `${id}.json`);
  };
  const queues = new Map();
  return {
    async listIds(prefix) {
      if(!/^[a-zA-Z0-9_-]+$/.test(prefix))throw new Error('Invalid journal prefix.');
      try{return(await readdir(root)).filter(name=>name.startsWith(prefix)&&/^[a-zA-Z0-9_-]+\.json$/.test(name)).map(name=>name.slice(0,-5));}
      catch(error){if(error.code==='ENOENT')return[];throw error;}
    },
    async get(id) {
      try {
        const value = JSON.parse(await readFile(file(id), 'utf8'));
        if (value.id !== id) throw new Error('Journal identity mismatch.');
        return value;
      } catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
    },
    put(operation) {
      const destination = file(operation.id);
      const serialized = JSON.stringify(operation, (_key, value) => {
        if (value === undefined || typeof value === 'function' || typeof value === 'symbol' ||
            (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Journal requires lossless JSON.');
        return value;
      });
      const previous = queues.get(operation.id) || Promise.resolve();
      const pending = previous.catch(() => {}).then(async () => {
        await mkdir(root, { recursive: true });
        const temporary = `${destination}.${randomUUID()}.tmp`;
        try {
          await writeFile(temporary, serialized, { flag: 'wx' });
          await rename(temporary, destination);
        } finally { await rm(temporary, { force: true }); }
      });
      queues.set(operation.id, pending);
      void pending.finally(() => { if (queues.get(operation.id) === pending) queues.delete(operation.id); }).catch(() => {});
      return pending;
    },
  };
}
