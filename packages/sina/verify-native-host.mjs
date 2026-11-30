// Run under packaged Electron in Node mode; no UI, credentials or model requests.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as SinaAgent from './native/agent.mjs';
const require = createRequire(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'));
const load = name => import(pathToFileURL(require.resolve(name)).href);
const { Context } = await load('@deepseek-ai/cordis');
const { createScope, scopeOf } = await load('@deepseek-ai/dsh-scope');
const { default: SystemPrompt } = await load('@deepseek-ai/dsh-system-prompt');
const { default: Skills } = await load('@deepseek-ai/dsh-skill');
const ctx = new Context();
const prompt = new SystemPrompt(ctx, { includeHarnessIdentity: false, includeRuntimeContext: false, personaPrefix: 'Regular coding persona' });
const skills = ctx.plugin(Skills, {});
await skills.await();
const analytics = createScope(ctx, {}), regular = createScope(ctx, {});
const fiber = analytics.ctx.plugin(SinaAgent);
try {
  await fiber.await();
  assert.equal(fiber.state, 2, 'Sina scoped plugin must activate');
  const globalAssembly = await prompt.assemble();
  const sinaAssembly = await prompt.assemble({ scope: scopeOf(analytics.ctx) });
  const regularAssembly = await prompt.assemble({ scope: scopeOf(regular.ctx) });
  const persona = assembly => assembly.sections.find(section => section.name === 'deployment:persona-prefix')?.text;
  assert.equal(persona(globalAssembly), 'Regular coding persona');
  assert.equal(persona(regularAssembly), 'Regular coding persona');
  assert.match(persona(sinaAssembly), /You are Sina/);
  await fiber.dispose();
  assert.equal(persona(await prompt.assemble({ scope: scopeOf(analytics.ctx) })), 'Regular coding persona');
  console.log('PASS: packaged DSH scoped persona activation, coding isolation and disposal. No live inference or preset Loader test performed.');
} finally {
  await fiber.dispose(); await analytics.dispose(); await regular.dispose(); await skills.dispose();
}
