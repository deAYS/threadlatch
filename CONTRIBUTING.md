# Contributing

Use Node.js 22 (22.12 or later), 24 or 26, and npm. Start with `npm ci`, then run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run test:package`. Install Chromium with `npx --no-install playwright install chromium` before `npm run test:e2e`. Keep the lockfile and exact dependency versions. Add meaningful regression tests for source validation, merge semantics and data preservation; tests of prompt wording alone do not establish model accuracy.

Read the [protocol](docs/protocol.md), [roadmap](docs/ROADMAP.md) and [agent integration](docs/AGENT-INTEGRATION.md). Shared schemas and merge rules belong in the platform-independent core. CLI output goes to dist-cli; web assets go to dist. Preserve the manual Pages workflow. Do not add automatic deployment, provider calls, analytics or history capture without a separately reviewed design.

Use synthetic sources in fixtures, screenshots, issues and PRs. Never submit private conversations, account identifiers, secrets or local machine paths. Review the staged diff before committing. Keep .threadlatch, local test workspaces and package installation manifests out of public Git history.

A PR should explain the user-visible problem, resulting behavior and actual validation. Record unsupported test environments and pending provider evaluations explicitly. Do not advertise a provider as tested from file/process tests alone. Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Refresh the demos

Run `npm run demo` with Chromium and FFmpeg (including libx264) installed. Use `npm run demo -- agent` or `npm run demo -- browser` to update just one recording. The renderer uses a disposable CLI project in `test-results/`, a fresh browser profile and a synthetic proposal. No model account or personal chat history is needed. Check the quote, saved revision and final memory before committing the generated files in `site/`.
