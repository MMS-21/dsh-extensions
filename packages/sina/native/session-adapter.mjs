import { SINA_PRESET_ID } from './preset.mjs';

/** Native DSH service consumer. No provider credentials or separate agent loop. */
export function createSessionAdapter({ service, journal, uuid = () => crypto.randomUUID() }) {
  const active = new Map();
  const unwrap = result => {
    if (!result?.ok) throw new Error(result?.error?.message || 'DSH rejected the request.');
    return result.value;
  };
  const save = async (operation, changes) => {
    const next = { ...operation, ...changes };
    await journal.put(next);
    return next;
  };
  function submit(input) {
    // Capture destination and immutable content before any asynchronous work.
    const captured = structuredClone(input);
    const id = captured.requestId || uuid();
    if (active.has(id)) return active.get(id);
    const pending = execute(captured, id).finally(() => active.delete(id));
    active.set(id, pending);
    return pending;
  }
  async function execute(input, id) {
    let operation = await journal.get(id);
    if (operation) {
      if (operation.workspaceId !== input.workspaceId) throw new Error('Request belongs to another workspace.');
      if (operation.phase === 'accepted') return operation;
      // Retrying an unknown create/model selection can duplicate or alter work.
      if (operation.phase !== 'unknown' || !operation.sessionId || operation.stage !== 'prompt') {
        throw new Error('Reconcile this operation before retrying.');
      }
    } else {
      if (!input.workspaceId || !input.model?.provider || !input.model?.model) throw new Error('Choose a workspace and native model.');
      if (!Array.isArray(input.content) || !input.content.length) throw new Error('Prompt content is required.');
      operation = await save({ id, workspaceId: input.workspaceId, model: input.model,
        content: input.content, sessionId: input.sessionId || null,
        candidate: uuid(), agentPreset: input.agentPreset || SINA_PRESET_ID,
        ...(input.clientTimeZone ? { clientTimeZone: input.clientTimeZone } : {}) },
      { phase: 'prepared', stage: 'create' });
    }
    let attempted = false;
    let rejected = false;
    try {
      if (!operation.sessionId) {
        operation = await save(operation, { phase: 'running', stage: 'create' });
        attempted = true;
        const reply = await service.create({ workspaceId: operation.workspaceId,
          sessionId: operation.candidate,
          ...(operation.agentPreset ? { agentPreset: operation.agentPreset } : {}) });
        rejected = !reply?.ok;
        const created = unwrap(reply);
        if (!created?.sessionId) throw new Error('DSH returned no session identity.');
        operation = await save(operation, { sessionId: created.sessionId, stage: 'model' });
        attempted = false;
      }
      if (operation.stage !== 'prompt') {
        operation = await save(operation, { phase: 'running', stage: 'model' });
        attempted = true; rejected = false;
        const reply = await service.selectModel({ ...operation.model, sessionId: operation.sessionId });
        rejected = !reply?.ok; unwrap(reply);
        operation = await save(operation, { stage: 'prompt' });
        attempted = false;
      }
      operation = await save(operation, { phase: 'running', stage: 'prompt' });
      attempted = true; rejected = false;
      const reply = await service.prompt({ sessionId: operation.sessionId, requestId: operation.id,
        mode: 'queue', content: operation.content,
        ...(operation.clientTimeZone ? { clientTimeZone: operation.clientTimeZone } : {}) });
      rejected = !reply?.ok;
      const receipt = unwrap(reply);
      if (!receipt?.accepted) { rejected = true; throw new Error('DSH did not accept the prompt.'); }
      return await save(operation, { phase: 'accepted', error: null });
    } catch (error) {
      return save(operation, { phase: attempted && !rejected ? 'unknown' : 'failed', error: String(error.message || error) });
    }
  }
  return {
    submit,
    modelCatalog: async () => unwrap(await service.modelCatalog()),
    cancel: async sessionId => unwrap(await service.cancel({ sessionId })),
    follow: (sessionId, signal) => service.follow({ address: { kind: 'session', sessionId }, maxMessages: 50 }, signal),
  };
}
