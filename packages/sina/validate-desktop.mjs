// Launch the exact child-host entry used by Electron Desktop, with an isolated
// prepared profile. No manual registry or gateway registration occurs here.
import { fork } from 'node:child_process';
import { join, resolve } from 'node:path';
import { createWriteStream, readFileSync } from 'node:fs';
import { mkdir, writeFile, access } from 'node:fs/promises';
const root = resolve(process.argv[2] || 'D:/DSH/sina-evidence/native');
const runtime = join(process.resourcesPath, 'app.asar', 'dsh');
await mkdir(root, { recursive: true });
const env = Object.fromEntries(['PATH', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'SystemRoot', 'TEMP', 'TMP', 'ComSpec'].filter(key => process.env[key]).map(key => [key, process.env[key]]));
const version = JSON.parse(readFileSync(join(process.resourcesPath, 'app.asar', 'package.json'), 'utf8')).version;
Object.assign(env, { ELECTRON_RUN_AS_NODE: '1', DSH_HOME: join(root, 'home'), DSH_CLIENT_VERSION: version, DO_NOT_TRACK: '1' });
const child = fork(join(runtime, 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'index.js'), [runtime, join(root, 'profile')], {
  execPath: process.execPath, execArgv: ['--expose-internals'], env, windowsHide: true,
  cwd: join(root, 'profile'), stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
});
child.stdout.pipe(createWriteStream(join(root, 'host-stdout.log')));
child.stderr.pipe(createWriteStream(join(root, 'host-stderr.log')));
let stopping = false;
const stop = () => { if (!stopping && child.connected) { stopping = true; child.send({ type: 'shutdown' }); } };
child.on('message', async message => {
  if (message?.type === 'ready') {
    await writeFile(join(root, 'entry.json'), JSON.stringify({ url: message.url }));
    console.log('NATIVE_DESKTOP_HOST_READY ' + new URL(message.url).origin);
  }
  if (message?.type === 'fatal') {
    await writeFile(join(root, 'failure.txt'), message.diagnostic || message.message);
    console.error('Native Desktop host failed; see ' + join(root, 'failure.txt')); stop();
  }
});
const timer = setInterval(async () => {
  if (await access(join(root, 'stop.flag')).then(() => true, () => false)) stop();
}, 500);
child.on('exit', code => { clearInterval(timer); console.log('NATIVE_DESKTOP_HOST_EXIT ' + code); process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
