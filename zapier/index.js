'use strict';
const crypto = require('crypto');
const est = require('./lib/estimator');

const ORIGIN = 'https://promptefficiently.com';
const platformChoices = est.PLATFORMS.reduce((o, p) => { o[p.id] = p.name; return o; }, {});

const authentication = {
  type: 'session',
  fields: [
    { key: 'email', label: 'Account email', type: 'string', required: true, helpText: 'Your free Prompt Efficiently account email (promptefficiently.com). Zapier emails nothing: use a code requested from the Send Sign-in Code action or the PE sign-in page.' },
    { key: 'code', label: 'Sign-in code', type: 'password', required: true, helpText: 'The six-digit code PE emails you. Request one at promptefficiently.com (sign in) or with the Send Sign-in Code action, then paste it here.' },
  ],
  sessionConfig: { perform: async (z, bundle) => {
    const r = await z.request({ url: ORIGIN + '/api/verify-code', method: 'POST', body: { email: String(bundle.authData.email).trim().toLowerCase(), code: String(bundle.authData.code).trim() }, skipThrowForStatus: true });
    if (r.status !== 200 || !r.data || !r.data.ok || !r.data.token) throw new z.errors.Error('That sign-in code was not accepted. Codes expire after 10 minutes.', 'AuthenticationError', 400);
    return { sessionKey: r.data.token };
  } },
  test: async (z) => { const r = await z.request({ url: ORIGIN + '/api/session', skipThrowForStatus: true }); if (r.status !== 200) throw new z.errors.Error('Session not accepted', 'AuthenticationError', r.status); return r.data || {}; },
  connectionLabel: '{{bundle.authData.email}}',
};

const includeSession = (request, z, bundle) => { if (bundle.authData.sessionKey) request.headers.Authorization = 'Bearer ' + bundle.authData.sessionKey; request.headers['User-Agent'] = 'PromptEfficiently-Zapier/0.1.0'; return request; };
const handle401 = (response, z) => { if (response.status === 401) throw new z.errors.RefreshAuthError('PE session expired.'); return response; };

const estimatePrompt = {
  key: 'estimate_prompt', noun: 'Estimate',
  display: { label: 'Estimate Prompt', description: 'Rough usage estimate for a prompt on an AI product or API model. Counts one of your daily estimates.' },
  operation: {
    inputFields: [
      { key: 'prompt', label: 'Prompt', required: true, type: 'text' },
      { key: 'platform', label: 'AI product', required: true, choices: platformChoices, default: 'chatgpt' },
      { key: 'size', label: 'Task size', choices: { small: 'Small (one task or question)', medium: 'Medium (small project or feature)', big: 'Big (many steps)' }, default: 'medium' },
      { key: 'plan', label: 'Plan ID (optional)', helpText: 'For example free, plus or pro.' },
    ],
    perform: async (z, bundle) => {
      const text = String(bundle.inputData.prompt || '').trim();
      if (!text) throw new z.errors.HaltedError('Pass the prompt text.');
      if (text.length > 100000) throw new z.errors.HaltedError('That prompt is too long (over 100,000 characters).');
      const platform = est.PLATFORMS.find((p) => p.id === bundle.inputData.platform);
      if (!platform) throw new z.errors.HaltedError("Unknown platform '" + bundle.inputData.platform + "'.");
      const planId = String(bundle.inputData.plan || '').trim().toLowerCase();
      const plan = planId ? (platform.plans || []).find((p) => p.id === planId) : null;
      if (planId && !plan) throw new z.errors.HaltedError("Unknown plan '" + planId + "' for " + platform.name + '.');
      const u = await z.request({ url: ORIGIN + '/api/usage', method: 'POST', body: { requestId: crypto.randomUUID() }, skipThrowForStatus: true });
      handle401(u, z);
      if (u.status === 429) throw new z.errors.HaltedError('The 5 free estimates for today are used. Upgrade to Pro at https://promptefficiently.com/app for unlimited estimates.');
      if (u.status !== 200 || !u.data || typeof u.data.pro !== 'boolean') throw new z.errors.Error('PE quota check failed (' + u.status + '). No estimate was counted.');
      const tt = est.detectTaskType(text); const tokens = est.estimateTokens(text);
      const e = est.computeEstimate(platform, bundle.inputData.size || 'medium', plan, tt && tt.key, tokens);
      return { id: crypto.randomUUID(), platform: platform.name, plan: platform.kind === 'tokens' ? 'Pay per use' : (plan ? plan.label : 'Free'), size: bundle.inputData.size || 'medium', task_type: tt ? tt.label : '', rough_input_tokens: tokens, estimate: e.rangeText, detail: e.subText, verdict: e.verdict, verdict_text: e.verdictText, confidence: platform.confidence || platform.unverified || 'Rough estimate, not a quote.', account_plan: u.data.pro ? 'Pro' : 'Free', free_estimates_left_today: u.data.pro ? null : u.data.remaining, disclaimer: 'Rough guide, not a quote or a reading of your balance. promptefficiently.com' };
    },
    sample: { id: 'x', platform: 'Lovable', plan: 'Free', size: 'medium', estimate: '0.9–1.7 credits', verdict: 'fits', account_plan: 'Free', free_estimates_left_today: 4 },
  },
};

const rewritePrompt = {
  key: 'rewrite_prompt', noun: 'Rewrite',
  display: { label: 'Rewrite Prompt', description: 'Shorter rewrite of a prompt that aims to do the same job. The prompt text is sent to promptefficiently.com.' },
  operation: {
    inputFields: [
      { key: 'prompt', label: 'Prompt', required: true, type: 'text' },
      { key: 'mode', label: 'Mode', choices: { shorter: 'Shorter', clearer: 'Clearer', specific: 'More specific' }, default: 'shorter' },
      { key: 'consent', label: 'I am 18+ and agree the prompt is sent to Prompt Efficiently', type: 'boolean', required: true, helpText: 'Required. The prompt text leaves Zapier and goes to promptefficiently.com only when this is Yes.' },
    ],
    perform: async (z, bundle) => {
      if (!bundle.inputData.consent) throw new z.errors.HaltedError('Set the 18+ and consent field to Yes to send the prompt to Prompt Efficiently for rewriting.');
      const text = String(bundle.inputData.prompt || '').trim();
      if (!text) throw new z.errors.HaltedError('Pass the prompt text.');
      const r = await z.request({ url: ORIGIN + '/api/rewrite', method: 'POST', body: { requestId: crypto.randomUUID(), text, consent: true, adult: true, mode: bundle.inputData.mode || 'shorter' }, skipThrowForStatus: true });
      handle401(r, z);
      if (r.status === 429) throw new z.errors.HaltedError('The free AI rewrites are used on this PE account. Upgrade to Pro at https://promptefficiently.com/app for more.');
      if (r.status !== 200) throw new z.errors.Error('PE rewrite failed (' + r.status + ').');
      return Object.assign({ id: crypto.randomUUID() }, r.data);
    },
    sample: { id: 'x', rewrite: 'Create a landing page for my business.', unchanged: false },
  },
};

module.exports = {
  version: require('./package.json').version,
  platformVersion: '19.3.0',
  authentication,
  beforeRequest: [includeSession],
  creates: { [estimatePrompt.key]: estimatePrompt, [rewritePrompt.key]: rewritePrompt },
};
