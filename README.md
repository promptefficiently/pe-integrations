# Prompt Efficiently integrations

Free, MIT-licensed connectors for [Prompt Efficiently](https://promptefficiently.com): a rough usage estimate for an AI prompt before you send it, and a shorter rewrite that aims to do the same job.

- `n8n-nodes-prompt-efficiently/`: n8n community node (Estimate Prompt, Rewrite Prompt, Send Sign-in Code).
- `langflow/`: single-file Langflow components (Estimate, Rewrite, Send Sign-in Code).
- `zapier/`: Zapier app (Estimate Prompt, Rewrite Prompt).

You need a free Prompt Efficiently account (sign-in is an email code, no password). Free accounts get 5 estimates and 5 rewrites a day. Pro is billed on promptefficiently.com.

How it works: the estimate maths runs on your machine. Only a random request id goes to promptefficiently.com to count the day's usage. The rewrite sends the prompt text to Prompt Efficiently only when you switch on the 18+ consent option.

Estimates are rough guides, not quotes or a reading of your balance. Not affiliated with the AI products it covers.

Other places Prompt Efficiently runs: browser extension, VS Code, Claude Code, Codex, Gemini CLI, Dify plugin. See https://github.com/promptefficiently.
