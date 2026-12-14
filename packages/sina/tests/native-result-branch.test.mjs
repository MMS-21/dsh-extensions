import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const client = await readFile(new URL('../native/approved-client-source.js', import.meta.url), 'utf8');
const branchSource = client.match(/const branch=async source=>\{[\s\S]*?\n    \};/)[0];

test('an unbound result forks its exact native event without saving to a Sina graph', async () => {
  const calls = [];
  const ctx = {
    workspaces: { list: { getSnapshot: () => ({ items: [{ workspaceId: 'w', sessionIds: ['parent'] }] }) } },
    remote: { session: { fork: async args => { calls.push(['fork', args]); return { sessionId: 'child' }; } } },
    uiWorkspace: { openSession: id => calls.push(['open', id]) },
  };
  const rpc = async (method, args) => {
    assert.equal(method, 'resolveAnalysis');
    assert.deepEqual(args, { sessionId: 'parent' });
    return { status: 'unbound', analysisKey: null, canonical: false };
  };
  const branch = new Function('ctx', 'rpc', 'unwrap', `let branchPending=false, workspaceId; const threadSessionIds=['parent']; ${branchSource} return branch;`)(ctx, rpc, result => result);
  await branch({ sessionId: 'parent', atSeq: 42 });
  assert.deepEqual(calls, [['fork', { sessionId: 'parent', atSeq: 42 }], ['open', 'child']]);
});
