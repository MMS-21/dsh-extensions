import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, appendFile, stat, writeFile } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';

export const upstreamCommit = '5477f0e236426dc8f74a498ec400414fba7fbc0f';

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

// The DSH host owns this controller. Switching views must not call stop().
export function createRuntime({ python, dataDir, timeoutMs = 60000, spawnProcess = spawn, probe = fetch, allocatePort = availablePort }) {
  if (!isAbsolute(python || '') || !isAbsolute(dataDir || '')) throw new Error('Sina requires absolute Python and data directory paths.');
  let child, pending, stopRequested = false, state = { phase: 'stopped' };
  let logQueue = Promise.resolve();
  const logFile = join(dataDir, 'runtime.log');
  const record = event => {
    logQueue = logQueue.then(async () => {
      const size = await stat(logFile).then(s => s.size).catch(() => 0);
      if (size > 256 * 1024) await writeFile(logFile, '');
      await appendFile(logFile, JSON.stringify({ time: new Date().toISOString(), ...event }) + '\n');
    }).catch(() => {});
  };
  async function launch() {
    await mkdir(dataDir, { recursive: true });
    state = { phase: 'starting' };
    try {
      if (stopRequested) throw new Error('Sina startup cancelled.');
      const port = await allocatePort();
      if (stopRequested) throw new Error('Sina startup cancelled.');
      const url = `http://127.0.0.1:${port}`;
      const owned = spawnProcess(python, ['-m', 'data_formulator', '--host', '127.0.0.1', '--port', String(port), '--data-dir', dataDir], {
        windowsHide: true, shell: false, stdio: 'ignore',
        env: { ...process.env, DATA_FORMULATOR_HOME: dataDir, DATA_FORMULATOR_DESKTOP: '1', FLASK_DEBUG: '0' },
      });
      child = owned;
      let failure;
      owned.once('error', () => { failure = new Error('Could not launch Sina Python runtime. Verify its installation.'); });
      owned.once('exit', code => {
        failure = new Error(`Sina runtime exited (${code ?? 'signal'}).`);
        if (child === owned) { child = undefined; state = { phase: 'failed', error: failure.message }; }
        record({ event: 'exit', code });
      });
      record({ event: 'launch', port, upstreamCommit });
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (stopRequested) throw new Error('Sina startup cancelled.');
        if (failure) throw failure;
        try {
          const response = await probe(url, { signal: AbortSignal.timeout(1000) });
          if (response.ok && !failure && !stopRequested) { state = { phase: 'ready', url }; record({ event: 'ready' }); return { ...state }; }
        } catch { /* Service may still be loading Python dependencies. */ }
        if (stopRequested) throw new Error('Sina startup cancelled.');
        if (failure) throw failure;
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      throw new Error('Sina readiness timed out. Check the Python environment before retrying.');
    } catch (error) {
      state = stopRequested ? { phase: 'stopped' } : { phase: 'failed', error: error.message };
      if (child) { const owned = child; child = undefined; owned.kill(); }
      record({ event: 'failed', message: error.message });
      throw error;
    }
  }
  return {
    status: () => ({ ...state, logFile }),
    start() {
      if (pending) return pending;
      if (state.phase === 'ready') return Promise.resolve({ ...state });
      stopRequested = false;
      pending = launch().finally(() => { pending = undefined; });
      return pending;
    },
    async stop() {
      // Cancel startup immediately, then settle it before publishing stopped.
      stopRequested = true;
      const owned = child; child = undefined;
      if (owned) owned.kill();
      if (pending) await pending.catch(() => {});
      state = { phase: 'stopped' };
      record({ event: 'stop' });
      await logQueue;
    },
  };
}
