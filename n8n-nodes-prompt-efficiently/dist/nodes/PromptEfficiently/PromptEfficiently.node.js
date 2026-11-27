'use strict';
const pe = require('../../../lib/pe');
let NodeOperationError = Error;
try { NodeOperationError = require('n8n-workflow').NodeOperationError; } catch (e) { /* n8n provides it at runtime */ }

const platformOptions = pe.PLATFORMS.map((p) => ({ name: p.name, value: p.id }));

class PromptEfficiently {
  constructor() {
    this.description = {
      displayName: 'Prompt Efficiently',
      name: 'promptEfficiently',
      icon: 'file:promptEfficiently.svg',
      group: ['transform'],
      version: 1,
      subtitle: '={{$parameter["operation"]}}',
      description: 'Rough usage estimate for an AI prompt, and a shorter rewrite. Not affiliated with the AI products it covers.',
      defaults: { name: 'Prompt Efficiently' },
      inputs: ['main'],
      outputs: ['main'],
      credentials: [{ name: 'promptEfficientlyApi', required: true }],
      properties: [
        {
          displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, default: 'estimate',
          options: [
            { name: 'Estimate Prompt', value: 'estimate', action: 'Estimate what a prompt will cost', description: 'Rough usage estimate for an AI product or API model. Counts one of your daily estimates.' },
            { name: 'Rewrite Prompt', value: 'rewrite', action: 'Get a shorter version of a prompt', description: 'Shorter rewrite that aims to do the same job' },
            { name: 'Send Sign-in Code', value: 'sendCode', action: 'Email a sign-in code to the credential email', description: 'Emails a six-digit code to your PE account' },
          ],
        },
        { displayName: 'Prompt', name: 'prompt', type: 'string', typeOptions: { rows: 5 }, default: '', required: true, displayOptions: { show: { operation: ['estimate', 'rewrite'] } } },
        { displayName: 'AI Product', name: 'platform', type: 'options', options: platformOptions, default: 'chatgpt', displayOptions: { show: { operation: ['estimate'] } } },
        { displayName: 'Task Size', name: 'size', type: 'options', default: 'medium', displayOptions: { show: { operation: ['estimate'] } }, options: [{ name: 'Small (one task or question)', value: 'small' }, { name: 'Medium (small project or feature)', value: 'medium' }, { name: 'Big (many steps)', value: 'big' }] },
        { displayName: 'Plan ID (Optional)', name: 'plan', type: 'string', default: '', description: 'For example free, plus or pro. Leave empty for the free plan.', displayOptions: { show: { operation: ['estimate'] } } },
        { displayName: 'Rewrite Mode', name: 'mode', type: 'options', default: 'shorter', displayOptions: { show: { operation: ['rewrite'] } }, options: [{ name: 'Shorter', value: 'shorter' }, { name: 'Clearer', value: 'clearer' }, { name: 'More Specific', value: 'specific' }] },
        { displayName: 'I Am 18+ and Agree the Prompt Text Is Sent to Prompt Efficiently for Rewriting', name: 'consent', type: 'boolean', default: false, description: 'Required for Rewrite. The prompt text leaves n8n and goes to promptefficiently.com only when this is on.', displayOptions: { show: { operation: ['rewrite'] } } },
      ],
    };
  }

  async execute() {
    const items = this.getInputData();
    const out = [];
    const creds = await this.getCredentials('promptEfficientlyApi');
    const email = String(creds.email || '').trim().toLowerCase();
    const code = String(creds.code || '').trim();
    const fail = (msg, i) => { if (NodeOperationError === Error) throw new Error(msg); throw new NodeOperationError(this.getNode(), msg, { itemIndex: i }); };
    if (!email) throw new Error('Add your Prompt Efficiently account email to the credential.');
    const store = this.getWorkflowStaticData('global');
    store.peTokens = store.peTokens || {};

    async function token(force) {
      let t = force ? '' : store.peTokens[email];
      if (t && (await pe.checkSession(t))) return t;
      delete store.peTokens[email];
      if (!code) throw new pe.PEError('No working PE session and no sign-in code saved. Run Send Sign-in Code, then paste the emailed code into the credential.');
      t = await pe.verifyCode(email, code);
      store.peTokens[email] = t;
      return t;
    }

    for (let i = 0; i < items.length; i++) {
      try {
        const op = this.getNodeParameter('operation', i);
        if (op === 'sendCode') {
          await pe.sendCode(email);
          out.push({ json: { sent: true, email, note: 'Check your inbox, paste the six-digit code into the credential and save.' }, pairedItem: i });
          continue;
        }
        const prompt = String(this.getNodeParameter('prompt', i) || '').trim();
        if (!prompt) throw new pe.PEError('Pass the prompt text.');
        if (prompt.length > 100000) throw new pe.PEError('That prompt is too long (over 100,000 characters).');
        if (op === 'estimate') {
          const platform = this.getNodeParameter('platform', i);
          const size = this.getNodeParameter('size', i);
          const plan = String(this.getNodeParameter('plan', i, '') || '').trim().toLowerCase() || null;
          let t = await token(false); let usage;
          try { usage = await pe.consumeUsage(t); } catch (e) { if (e instanceof pe.SessionExpired) { t = await token(true); usage = await pe.consumeUsage(t); } else throw e; }
          const result = pe.fullEstimate(prompt, platform, size, plan);
          result.account = { plan: usage.pro ? 'Pro' : 'Free' };
          if (!usage.pro && usage.remaining != null) result.account.freeEstimatesLeftToday = usage.remaining;
          out.push({ json: result, pairedItem: i });
        } else if (op === 'rewrite') {
          if (!this.getNodeParameter('consent', i)) throw new pe.PEError('Turn on the 18+ and consent option to send the prompt to Prompt Efficiently for rewriting.');
          const mode = this.getNodeParameter('mode', i);
          let t = await token(false); let r;
          try { r = await pe.aiRewrite(t, prompt, mode); } catch (e) { if (e instanceof pe.SessionExpired) { t = await token(true); r = await pe.aiRewrite(t, prompt, mode); } else throw e; }
          out.push({ json: r, pairedItem: i });
        }
      } catch (e) {
        if (this.continueOnFail()) { out.push({ json: { error: e.message }, pairedItem: i }); continue; }
        fail(e.message, i);
      }
    }
    return [out];
  }
}
module.exports = { PromptEfficiently };
