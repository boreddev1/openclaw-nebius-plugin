# OpenClaw Nebius Plugin

Use Nebius Token Factory models inside OpenClaw through a single OpenAI-compatible provider.

This plugin no longer relies on a hand-maintained static model list. Its catalog is generated from Nebius live model metadata via `GET /v1/models?verbose=true`, and the generated snapshot includes region and country information for each model.

## What You Get

- OpenClaw provider id: `nebius`
- Live-generated runtime catalog for Nebius text and multimodal completion models
- Versioned rich metadata in `generated/nebius-models.generated.ts`
- Automatic region metadata such as `eu-north1/FI`, `uk-south1/UK`, and `us-central1/US`
- Proper OpenClaw auth metadata via `setup.providers[].envVars`

Embedding models are preserved in the generated metadata, but they are not registered in the OpenClaw runtime catalog yet because the SDK does not currently expose an embedding-provider registration path here.

## Requirements

- OpenClaw `>= 2026.3.24-beta.2`
- A Nebius Token Factory API key from [studio.nebius.ai](https://studio.nebius.ai/)

## Install

From ClawHub:

```bash
openclaw plugins install clawhub:@colygon/openclaw-nebius
```

For local development, link the checked-out plugin directory instead of copying it:

```bash
openclaw plugins install --force -l /absolute/path/to/openclaw-nebius-plugin
```

## Configure Auth

Set the API key for the gateway LaunchAgent:

```bash
launchctl setenv NEBIUS_API_KEY "v1.YOUR_KEY_HERE"
```

Add or merge this auth profile in `~/.openclaw/agents/main/agent/auth-profiles.json`:

```json
{
  "profiles": {
    "nebius:default": {
      "type": "api_key",
      "provider": "nebius",
      "key": "v1.YOUR_KEY_HERE"
    }
  },
  "lastGood": {
    "nebius": "nebius:default"
  }
}
```

Allow the plugin and restart the gateway:

```bash
openclaw config set plugins.allow '["nebius"]'
openclaw gateway restart
```

If `plugins.allow` already contains other entries, add `"nebius"` without removing the existing ones.

## Verify

```bash
openclaw plugins inspect nebius
openclaw models list --provider nebius
```

All model names must use the `nebius/` prefix. Example:

```text
nebius/Qwen/Qwen3.5-397B-A17B
```

## Keep the Catalog Current

Refresh the generated snapshot from Nebius:

```bash
npm run sync:models
npm run build
```

If your local plugin is linked into OpenClaw, restart the gateway afterward:

```bash
openclaw gateway restart
```

## Development

```bash
npm install
npm run sync:models
npm run check
npm run build
npm test
```

## Repo Guide

- `index.ts` — provider registration and runtime-catalog derivation
- `generated/nebius-models.generated.ts` — generated rich model metadata and deduplicated regions
- `scripts/sync-nebius-models.ts` — live Nebius sync script
- `SETUP.md` — detailed setup and troubleshooting flow
- `SKILL.md` — setup-assistant instructions for OpenClaw/Codex flows

## Notes

- Runtime registration includes Nebius `text->text` and `text+image->text` models.
- Embedding models remain metadata-only for now.
- The plugin uses the default Nebius Token Factory endpoint: `https://api.tokenfactory.nebius.com/v1`
