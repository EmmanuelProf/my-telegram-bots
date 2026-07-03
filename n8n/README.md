# Mentorable Growth Agent n8n Workflows

This folder contains importable n8n workflows for a human-approved Mentorable growth agent system.

## Files

- `mentorable-growth-agent.workflow.json`
- `mentorable-approved-publishing-router.workflow.json`
- `import-workflows.ps1`

## Workflow 1: Daily Growth Packet

`mentorable-growth-agent.workflow.json` runs every weekday at 09:00 in your n8n instance timezone and generates a structured Mentorable growth packet:

- Application/content draft, including `How will AI agents transform mentorship?`
- Mentor spotlight and SEO/trend ideas
- Growth experiment brief
- Community engagement reply drafts
- Product feedback hypotheses
- Marketplace intelligence items
- Operator review checklist

This workflow does not publish externally. It generates and routes work for review.

Built-in optional destinations are included but disabled by default:

- Slack review notification
- Telegram operator notification
- Notion packet logging
- Google Sheets webhook logging

Enable each node after setting the matching environment variables.

## Workflow 2: Approved Publishing Router

`mentorable-approved-publishing-router.workflow.json` exposes a webhook that accepts only explicitly approved items. It rejects payloads unless they include:

```json
{
  "approved": true,
  "approved_by": "operator name or id",
  "destination": "slack | telegram | notion | sheets | external",
  "item": {
    "title": "Example",
    "text": "Approved content"
  }
}
```

Publishing/logging nodes are disabled by default. Enable only the channels you have credentials and policies for.

## Required Environment Variables

```bash
OPENAI_API_KEY=your_openai_key
```

## Optional Environment Variables

```bash
OPENAI_MODEL=gpt-5.4-mini
MENTORABLE_SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
MENTORABLE_TELEGRAM_BOT_TOKEN=your_telegram_bot_token
MENTORABLE_TELEGRAM_CHAT_ID=your_operator_or_channel_chat_id
NOTION_API_TOKEN=secret_...
MENTORABLE_NOTION_DATABASE_ID=your_notion_database_id
MENTORABLE_GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
MENTORABLE_EXTERNAL_PUBLISHING_WEBHOOK_URL=https://your-custom-publisher.example/webhook
```

## Manual Import Steps

1. Open n8n.
2. Go to `Workflows`.
3. Choose `Import from File`.
4. Import `n8n/mentorable-growth-agent.workflow.json`.
5. Import `n8n/mentorable-approved-publishing-router.workflow.json`.
6. Set `OPENAI_API_KEY` and any optional channel variables in your n8n environment.
7. Open the daily workflow and enable the Slack, Telegram, Notion, and Sheets nodes you want.
8. Run the daily workflow manually once and inspect the generated packet.
9. Activate the workflows only after the test output looks right.

## API Import Steps

Create a fresh n8n API key, then run:

```powershell
$env:N8N_BASE_URL = "https://ungnawed-imaginational-dione.ngrok-free.dev"
$env:N8N_API_KEY = "your_fresh_n8n_api_key"
.\n8n\import-workflows.ps1
```

The previously supplied token expired on `2026-04-12`, so a fresh key is required.

## Google Sheets Webhook Pattern

The workflow expects a webhook URL for Sheets. The easiest route is a Google Apps Script web app that receives JSON and appends a row. The row should store:

- `run_date`
- `generated_at`
- `summary`
- `scorecard`
- `approval_required`
- `packet`

## Safety Model

Generation, approval, and publishing are intentionally separated:

1. Daily workflow generates and logs work.
2. Human operator reviews and approves selected items.
3. Approved-only router accepts explicit approval payloads.
4. Channel-specific publishing nodes remain disabled until you enable them.

This keeps the agent useful without letting it post unsupervised.
