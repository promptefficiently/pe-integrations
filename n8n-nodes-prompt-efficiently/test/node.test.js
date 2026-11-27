'use strict';
// Runs the node against a fake PE server and a minimal stand-in for n8n's execute context.
const assert = require('assert');
const { PromptEfficiently } = require('../dist/nodes/PromptEfficiently/PromptEfficiently.node.js');
let used = 0; const calls = [];
globalThis.fetch = async (url, o) => {
  const path = new URL(url).pathname; calls.push(path);
  const body = o.body ? JSON.parse(o.body) : {};
  const json = (status, obj) => ({ status, json: async () => obj });
  if (path === '/api/verify-code') return body.code === '123456' ? json(200, { ok: true, token: 'tok1' }) : json(400, {});
  if (path === '/api/session') return json(o.headers.Authorization === 'Bearer tok1' ? 200 : 401, {});
  if (path === '/api/usage') { used++; return used > 5 ? json(429, {}) : json(200, { pro: false, remaining: 5 - used }); }
  if (path === '/api/rewrite') return json(200, { rewrite: 'shorter text', unchanged: false });
  if (path === '/api/send-code') return json(200, { ok: true });
  return json(404, {});
};
function ctx(params, creds, store) {
  return {
    getInputData: () => [{ json: {} }], getCredentials: async () => creds, getWorkflowStaticData: () => store,
    getNodeParameter: (n, i, d) => (n in params ? params[n] : d), getNode: () => ({ name: 'PE' }), continueOnFail: () => false,
  };
}
(async () => {
  const store = {}; const creds = { email: 'A@b.com', code: '123456' };
  const node = new PromptEfficiently();
  let r = await node.execute.call(ctx({ operation: 'estimate', prompt: 'Build me a landing page for a dog walker', platform: 'lovable', size: 'medium', plan: '' }, creds, store));
  assert.strictEqual(r[0][0].json.platform, 'Lovable'); assert.strictEqual(r[0][0].json.account.freeEstimatesLeftToday, 4);
  assert.strictEqual(store.peTokens['a@b.com'], 'tok1');
  creds.code = ''; // session is reused without the code
  r = await node.execute.call(ctx({ operation: 'estimate', prompt: 'what is rag?', platform: 'higgsfield', size: 'small', plan: 'free' }, creds, store));
  assert.ok(r[0][0].json.estimate.includes('messages'));
  r = await node.execute.call(ctx({ operation: 'rewrite', prompt: 'please could you kindly write me a function', mode: 'shorter', consent: true }, creds, store));
  assert.strictEqual(r[0][0].json.rewrite, 'shorter text');
  await assert.rejects(node.execute.call(ctx({ operation: 'rewrite', prompt: 'x', mode: 'shorter', consent: false }, creds, store)), /consent|18/i);
  r = await node.execute.call(ctx({ operation: 'sendCode' }, creds, store)); assert.strictEqual(r[0][0].json.sent, true);
  for (let i = 0; i < 3; i++) { try { await node.execute.call(ctx({ operation: 'estimate', prompt: 'a', platform: 'chatgpt', size: 'small', plan: '' }, creds, store)); } catch (e) { assert.match(e.message, /5 free estimates/); console.log('quota error ok'); break; } }
  console.log('n8n node tests passed', calls.length, 'calls');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
