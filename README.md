# ThreadLatch

Keep project decisions across coding sessions. See which message changed a decision, review the change, then pick up the work in another agent.

[Türkçe](README.tr.md) · [Get started](#start-from-source) · [Agent setup](docs/ONBOARDING.md) · [Compatibility](docs/evaluations/compatibility.md)

**v0.1 preview** · Local storage · MIT · Available from source

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="site/review-poster.png">
  <img src="site/session.gif" width="1200" alt="Review the SQLite decision against the original quote, save it and recall it in a fresh session.">
</picture>

*Scripted agent dialogue using real CLI data.* [Watch the browser demo (28s)](https://deays.github.io/threadlatch/#example)

## Start from source

Use Node.js 22.12+ on the 22.x line, 24.x or 26.x and npm. Build the CLI in the checkout.

```sh
git clone https://github.com/deAYS/threadlatch.git
cd threadlatch
npm ci
npm run build:cli
```

In the **target npm project**, replace the path below with the absolute path to your checkout. Choose `codex`, `claude-code` or `both`. This adds a local development dependency and updates your npm files. Keep the checkout available for reinstalls.

```sh
npm install --save-dev --install-links "/path/to/threadlatch"
npx --no-install threadlatch setup --agent both --output human
npx --no-install threadlatch doctor --output human
```

Open the project in your agent. Invoke `$threadlatch` in Codex or `/threadlatch` in Claude Code. Try “Remember this decision” with a short excerpt, review the proposed changes and approve the ones to keep. In a new session ask “Where did we leave off?”

Setup preserves existing memory and agent instructions. It adds `.threadlatch/` to `.gitignore`. Check the [setup guide](docs/ONBOARDING.md) for updates, recovery and other installation options.

## Try the browser

Run `npm run dev` in the checkout. Open the local URL and choose the example project. For your own conversation, select messages, copy the request to your AI tool and paste its JSON response back for review.

The browser and CLI keep separate stores. Transfer a complete project with a JSON backup or share a shorter Markdown handoff. Storage is **unencrypted**. Review what you share with an AI service and keep private conversations out of Git.

[Privacy](docs/PRIVACY.md) · [Protocol](docs/protocol.md) · [Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT](LICENSE)
