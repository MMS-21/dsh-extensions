// Real packaged Loader + preset registry. Isolated profile; no model calls.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, cp, writeFile, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = resolve(process.argv[2] || 'D:/DSH/sina-evidence/native-preset');
process.env.DSH_HOME = join(root, 'home');
process.env.DO_NOT_TRACK = '1';
const anchor = join(process.resourcesPath, 'app.asar', 'dsh', 'package.json');
const require = createRequire(anchor);
const bootApi = await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-app-boot')).href);
const { createScope, scopeOf } = await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-scope')).href);
const profileDir = join(root, 'profile'), packageDir = join(profileDir, 'node_modules', '@local', 'dsh-sina');
const approved=process.argv.includes('--approved');
await mkdir(packageDir, { recursive: true });
await cp(fileURLToPath(new URL('./native/', import.meta.url)), join(packageDir, 'native'), { recursive: true });
await writeFile(join(packageDir, 'package.json'), JSON.stringify({ name: '@local/dsh-sina', version: '0.2.0-native-spike', type: 'module',
  exports: { '.': approved?'./native/approved-host.mjs':'./native/host.mjs', './client': approved?'./native/approved-client.js':'./native/client.js', './package.json': './package.json' },
  dsh: { bundle: { patch: './cordis.patch.yml' }, client: { platform: 'web', immediately: true,
    inject: ['@deepseek-ai/dsh-client-ui-sidebar', '@deepseek-ai/dsh-client-ui-layout', '@deepseek-ai/dsh-api-session-controller', '@deepseek-ai/dsh-api-workspace-controller', '@deepseek-ai/dsh-client-ui-workspace', ...(approved?['@deepseek-ai/dsh-client-ui-conversation','@deepseek-ai/dsh-client-ui-theme']:[])] } } }));
await writeFile(join(packageDir, 'cordis.patch.yml'), JSON.stringify([{ insert: [{ id: 'sina-native', name: '@local/dsh-sina' }] }]));
await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'sina-native-preset-fixture', private: true,
  dependencies: { '@local/dsh-sina': 'file:./node_modules/@local/dsh-sina' },
  dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', '@local/dsh-sina'] } } }));
const configPath = join(profileDir, 'cordis.yml'); await writeFile(configPath, '[]\n');
const profile = bootApi.loadProfileDirectory('sina-native-test', profileDir, anchor);
assert.equal(profile.skippedBundles.length, 0);
const patches = [...profile.layers.flatMap(layer => layer.patches), ...profile.patches];
const resolution = await bootApi.createRuntimeResolution({ installAnchor: anchor, profile, home: join(root, 'home') });
let ctx, analytics;
try {
  ctx = await bootApi.boot('sina-native-test', configPath, patches, async ctx => {
    new bootApi.PluginPackages(ctx, { resolution });
    ctx.provide('cmdlineArgs', { get: () => ['--no-open', '--host', '127.0.0.1', '--port', '0'] });
    ctx.provide('appExit', code => { throw new Error(`Unexpected exit ${code}`); });
  }, pathToFileURL(join(profileDir, 'package.json')).href);
  const preset = await ctx.agentPresets.resolve('sina-analytics');
  assert.equal(preset.broken, undefined, JSON.stringify(preset));
  if(!process.argv.includes('--probe-thread-services')){
    const catalog = await ctx.sessionController.modelCatalog();
    assert.ok(Array.isArray(catalog.groups), 'Native model catalog must be available');
  }
  for (const method of ['create', 'selectModel', 'prompt', 'follow', 'cancel']) {
    assert.equal(typeof ctx.sessionController[method], 'function', `Native session method ${method}`);
  }
  analytics = createScope(ctx, {});
  await ctx.agentPresets.mount(analytics.ctx, 'sina-analytics');
  if (process.argv.includes('--probe-thread-services')) {
    const pkg = JSON.parse(await readFile(anchor, 'utf8'));
    const methods = ['list', 'search', 'events', 'state', 'create', 'fork', 'prompt', 'follow', 'cancel', 'observeEvent', 'observeProjections', 'observeState'];
    const scopedServices = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Scoped service injection timed out')), 5000);
      analytics.ctx.inject(['sessionController', 'workspaceRegistry'], scoped => {
        clearTimeout(timer);
        resolve({
          sessionController: Object.fromEntries(methods.map(name => [name, typeof scoped.sessionController?.[name] === 'function'])),
          workspaceRegistry: typeof scoped.workspaceRegistry?.get === 'function'
        });
      });
    });
    const authorizationScope = await new Promise(resolve => {
      let settled=false;
      const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
      const timer=setTimeout(()=>finish({status:'not-exposed'}),1500);
      try{
        analytics.ctx.inject(['remoteAccess','invocation'],scoped=>finish({status:'injected',
          remoteAccessAllows:typeof scoped.remoteAccess?.allows==='function',
          invocationPresent:scoped.invocation!==undefined,
          principalPresent:typeof scoped.invocation?.principal==='string'&&scoped.invocation.principal.length>0}));
      }catch{finish({status:'injection-error'});}
    });
    console.log('THREAD SERVICE PROBE ' + JSON.stringify({
      packageVersion: pkg.version ?? null,
      electron: process.versions.electron ?? null,
      hostSessionController: Object.fromEntries(methods.map(name => [name, typeof ctx.sessionController?.[name] === 'function'])),
      scopedServices,
      authorizationScope,
      qualification: 'Availability and injected authorization-facade shape only; no native session was read or mutated, and event semantics, request authorization, receipts and recovery are not established.'
    }));
  }
  const assembly = await ctx.systemPrompt.assemble({ scope: scopeOf(analytics.ctx) });
  assert.match(assembly.sections.find(row => row.name === 'deployment:persona-prefix')?.text || '', /You are Sina/);
  for (const name of ['sina_list_datasets', 'sina_import_dataset', 'sina_inspect_dataset', 'sina_aggregate_dataset', 'sina_visualize']) {
    assert.ok(assembly.tools.some(tool => tool.name === name), `Scoped analytics tool ${name} must be visible`);
  }
  if (approved) {
    for (const name of ['subagent', 'subagent_fork', 'schedule_create', 'schedule_list', 'schedule_view', 'schedule_edit', 'sina_refresh_dataset']) {
      assert.ok(assembly.tools.some(tool => tool.name === name), `Scoped Sina tool ${name} must be visible`);
    }
    assert.equal(assembly.tools.some(tool => tool.name === 'sina_review_worker_plan'), false);
  }
  const global = await ctx.systemPrompt.assemble();
  assert.doesNotMatch(global.sections.find(row => row.name === 'deployment:persona-prefix')?.text || '', /You are Sina/);
  assert.equal(global.tools.some(tool => tool.name.startsWith('sina_')), false, 'Analytics tools must not leak globally');
  if (process.argv.includes('--prepare-mvp')) {
    const workspacePath = join(root, 'workspace'); await mkdir(workspacePath, { recursive: true });
    if (!ctx.workspaceRegistry.list().some(workspace => workspace.path === workspacePath)) await ctx.workspaceRegistry.create(workspacePath);
    await writeFile(join(root, 'sample.csv'), 'month,revenue,region\nJanuary,120,North\nFebruary,160,North\nMarch,140,North\nApril,200,North\n');
  }
  await analytics.dispose();
  analytics = undefined;
  const regular = createScope(ctx, {});
  try {
    const after = await ctx.systemPrompt.assemble({ scope: scopeOf(regular.ctx) });
    assert.equal(after.tools.some(tool => tool.name.startsWith('sina_')), false, 'Fresh regular scope must not inherit analytics tools');
    assert.doesNotMatch(after.sections.find(row => row.name === 'deployment:persona-prefix')?.text || '', /You are Sina/);
  } finally { await regular.dispose(); }
  console.log('PASS: actual DSH profile discovery, Loader activation, preset resolution, scope binding, regular scope isolation and native model/session API availability. No provider request made.');
} finally { await analytics?.dispose(); await ctx?.fiber.dispose(); }
