'use strict';
// Prompt Efficiently client: estimate math runs locally, only a random request id
// is sent to promptefficiently.com to count usage against the account quota.
const crypto = require('crypto');
const est = require('./estimator');
const ORIGIN = 'https://promptefficiently.com';
const UA = 'PromptEfficiently-Integration/0.1.0';

class PEError extends Error {}
class SessionExpired extends PEError {}

async function request(path, token, data, fetchImpl) {
  const f = fetchImpl || globalThis.fetch;
  const headers = { 'Content-Type': 'application/json', 'User-Agent': UA };
  if (token) headers.Authorization = 'Bearer ' + token;
  let res;
  try {
    res = await f(ORIGIN + path, { method: data === undefined ? 'GET' : 'POST', headers, body: data === undefined ? undefined : JSON.stringify(data) });
  } catch (e) {
    throw new PEError('Could not reach promptefficiently.com. Try again shortly.');
  }
  let payload = {};
  try { payload = await res.json(); } catch (e) { payload = {}; }
  return { status: res.status, payload };
}

async function sendCode(email, f) {
  const r = await request('/api/send-code', null, { email }, f);
  if (r.status !== 200) throw new PEError('PE would not send a sign-in code to that email (' + (r.payload.error || r.status) + ').');
}
async function verifyCode(email, code, f) {
  const r = await request('/api/verify-code', null, { email, code }, f);
  if (r.status !== 200 || !r.payload.ok || !r.payload.token) throw new PEError('That sign-in code was not accepted. Codes expire after 10 minutes. Run Send Sign-in Code for a fresh one.');
  return r.payload.token;
}
async function checkSession(token, f) { return (await request('/api/session', token, undefined, f)).status === 200; }
async function consumeUsage(token, f) {
  const r = await request('/api/usage', token, { requestId: crypto.randomUUID() }, f);
  if (r.status === 401) throw new SessionExpired('PE session expired.');
  if (r.status === 429) throw new PEError('The 5 free estimates for today are used. Upgrade to Pro at https://promptefficiently.com/app for unlimited estimates.');
  if (r.status !== 200 || typeof r.payload.pro !== 'boolean') throw new PEError('PE quota check failed (' + (r.payload.error || r.status) + '). No estimate was counted.');
  return { pro: r.payload.pro, remaining: r.payload.remaining };
}
async function aiRewrite(token, text, mode, f) {
  const r = await request('/api/rewrite', token, { requestId: crypto.randomUUID(), text, consent: true, adult: true, mode }, f);
  if (r.status === 401) throw new SessionExpired('PE session expired.');
  if (r.status === 429) throw new PEError('The free AI rewrites are used on this PE account. Upgrade to Pro at https://promptefficiently.com/app for more.');
  if (r.status !== 200) throw new PEError('PE rewrite failed (' + (r.payload.error || r.status) + ').');
  return r.payload;
}

function fullEstimate(text, platformId, size, planId) {
  const platform = est.PLATFORMS.find((p) => p.id === platformId);
  if (!platform) throw new PEError("Unknown platform '" + platformId + "'.");
  const plan = planId ? (platform.plans || []).find((p) => p.id === planId) : null;
  if (planId && !plan) throw new PEError("Unknown plan '" + planId + "' for " + platform.name + '.');
  const tt = est.detectTaskType(text);
  const tokens = est.estimateTokens(text);
  const e = est.computeEstimate(platform, size, plan, tt && tt.key, tokens);
  return {
    platform: platform.name,
    plan: platform.kind === 'tokens' ? 'Pay per use' : (plan ? plan.label : 'Free'),
    size,
    taskType: tt ? tt.label : null,
    roughInputTokens: tokens,
    estimate: e.rangeText,
    detail: e.subText,
    verdict: e.verdict,
    verdictText: e.verdictText,
    confidence: platform.confidence || platform.unverified || 'Rough estimate, not a quote.',
    disclaimer: 'Rough guide, not a quote or a reading of your balance. promptefficiently.com',
  };
}
module.exports = { PEError, SessionExpired, sendCode, verifyCode, checkSession, consumeUsage, aiRewrite, fullEstimate, PLATFORMS: est.PLATFORMS, ORIGIN };
