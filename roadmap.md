# Database foundation

## Post format details
- [x] Add nullable JSON details to posts without a default or access-rule changes.
- [x] Add the column contract check; all 93 live database checks pass.

## Product analytics events
- [x] Create events with insert-own-only access, explicit grants, defaults, validation, and indexes.
- [x] Add eight dedicated events checks; all 92 live database contract checks pass.

## Requested security fixes
- [x] Revoke direct profile-trigger execution; verify isolated new-user profile creation and all 84 live database checks. Live Auth Admin account testing was blocked by HTTP 403.
- [x] Patch cross-spawn and verify the app build, all seven tests, and a clear dependency scan.

## Agent integrations
- [ ] Configure protected read-only MCP tools and consent with email-code return handling.
- [ ] Add browser-local brand tools and verify access boundaries.

- [x] Create ten tables with grants, owner policies, constraints, indexes, and timestamp triggers.
- [x] Create private thumbnails storage with owner-folder access.
- [x] Verify the deployed database contract.
- [x] Add story bank, optional post story fields, and automatic record ID defaults.
- [x] User supplies ANTHROPIC_API_KEY, APIFY_TOKEN, ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID in Project Settings → Secrets.