# n8n-nodes-prompt-efficiently

n8n node for [Prompt Efficiently](https://promptefficiently.com). MIT.

## Operations
- **Estimate Prompt**: rough usage estimate for 36 AI products and API models. Counts one of your daily estimates.
- **Rewrite Prompt**: shorter rewrite (needs the 18+ and consent switch).
- **Send Sign-in Code**: emails a six-digit code to your Prompt Efficiently account.

## Set up
1. Create a free account at promptefficiently.com (email code, no password).
2. In n8n add a *Prompt Efficiently API* credential with your account email.
3. Run **Send Sign-in Code**, paste the emailed code into the credential's Sign-in Code field and save. The node keeps the session in the workflow's static data after the first use.

Install as a community node: `n8n-nodes-prompt-efficiently`.

Estimates are rough, not quotes. Not affiliated with the AI products it covers.
