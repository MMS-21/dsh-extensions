import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { createRuntime } from './runtime.mjs';

async function hostModule(name) {
  try { return await import(name); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !process.versions.electron || !process.resourcesPath) throw error;
    const require = createRequire(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'));
    return import(pathToFileURL(require.resolve(name)).href);
  }
}
const { TypertRemoteService } = await hostModule('@deepseek-ai/dsh-typert-protocol');

export default class SinaService extends TypertRemoteService {
  constructor(ctx, config) {
    super(ctx, 'sina');
    this.runtime = createRuntime({ python: config.python, dataDir: config.dataDir, timeoutMs: 120000 });
    ctx.effect(() => () => this.runtime.stop());
  }
  status() { return this.runtime.status(); }
  async start() {
    try { return await this.runtime.start(); }
    catch (error) { return { phase: 'failed', error: error.message, logFile: this.runtime.status().logFile }; }
  }
}
