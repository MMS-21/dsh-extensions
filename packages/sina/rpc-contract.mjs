// Shared by the host reflection export and the generated browser client.
export function createSinaContract(face) {
  function parse(value) {
    if (!value || typeof value !== 'object' || !['stopped', 'starting', 'ready', 'failed'].includes(value.phase)) throw new Error('Invalid Sina runtime state.');
    const result = { phase: value.phase };
    for (const key of ['url', 'error', 'logFile']) {
      if (value[key] !== undefined) {
        if (typeof value[key] !== 'string') throw new Error(`Invalid Sina ${key}.`);
        result[key] = value[key];
      }
    }
    if (value.phase === 'ready') {
      const url = new URL(result.url);
      if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port || url.username || url.password) throw new Error('Invalid Sina service address.');
    }
    return result;
  }
  const descriptors = ['status', 'start'].map(method => ({
    id: `@local/dsh-sina#sina/${method}`, service: 'sina', namespace: 'sina', method,
    invocation: { kind: 'direct' }, parameters: [],
    result: { mode: 'strict', typeSymbol: '@local/dsh-sina#RuntimeState', create: () => ({ parse }), decode: parse, encode: parse },
  }));
  return face === 'host'
    ? { package: '@local/dsh-sina', face, schemas: [], invocations: descriptors, model: { services: [], events: [], objects: [] } }
    : { package: '@local/dsh-sina', descriptors };
}
