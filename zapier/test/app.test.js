'use strict';
// Runs the Zapier app through zapier-platform-core's tester against a fake PE server (no network).
const assert = require('assert');
const zapier = require('zapier-platform-core');
const nock = require('nock').default;
const App = require('../index');
const appTester = zapier.createAppTester(App);
const bundle = { authData: { email: 'A@b.com', code: '123456' } };

(async () => {
  let used = 0;
  nock('https://promptefficiently.com').persist()
    .post('/api/verify-code', (b) => b.code === '123456').reply(200, { ok: true, token: 'tok1' })
    .get('/api/session').matchHeader('authorization', 'Bearer tok1').reply(200, {})
    .post('/api/usage').reply(() => { used++; return used > 5 ? [429, {}] : [200, { pro: false, remaining: 5 - used }]; })
    .post('/api/rewrite').reply(200, { rewrite: 'shorter', unchanged: false });

  const sk = await appTester(App.authentication.sessionConfig.perform, bundle);
  assert.strictEqual(sk.sessionKey, 'tok1');
  const auth = { email: 'a@b.com', sessionKey: 'tok1' };
  const t = await appTester(App.authentication.test, { authData: auth });
  assert.ok(t);
  const r = await appTester(App.creates.estimate_prompt.operation.perform, { authData: auth, inputData: { prompt: 'Build me a landing page for a dog walker', platform: 'lovable', size: 'medium' } });
  assert.strictEqual(r.platform, 'Lovable'); assert.strictEqual(r.estimate, '0.9–1.7 credits'); assert.strictEqual(r.free_estimates_left_today, 4);
  const w = await appTester(App.creates.rewrite_prompt.operation.perform, { authData: auth, inputData: { prompt: 'please kindly write a function', mode: 'shorter', consent: true } });
  assert.strictEqual(w.rewrite, 'shorter');
  await assert.rejects(appTester(App.creates.rewrite_prompt.operation.perform, { authData: auth, inputData: { prompt: 'x', consent: false } }), /consent/i);
  await assert.rejects(appTester(App.creates.estimate_prompt.operation.perform, { authData: auth, inputData: { prompt: 'x', platform: 'nope' } }), /Unknown platform/);
  console.log('zapier app tests passed');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
