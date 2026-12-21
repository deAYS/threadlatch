# Tested workflows

These results cover the v0.1 preview and synthetic projects. A working installer alone cannot verify how a model interprets a request.

| Tool | Workflow | Result |
| --- | --- | --- |
| Codex | Project skill and CLI | Saved a decision, corrected it, cancelled a change and continued in a fresh session |
| Claude Code | Project skill | Installer tested. Model workflow unverified |
| ChatGPT, Claude, GLM | Manual exchange | Unverified |
| Muse Spark 1.3 Contributor | Extraction via OpenCode | 84 of 90 final active sets correct with prompt 2 |

## Extraction results · 2026-10-29

The evaluator selected `meta/muse-spark-1.3-contributor` through OpenChamber's bundled OpenCode 2.0.15. It ran the existing 30-case EN/TR corpus in three repetitions, with fresh sessions, deny-all tool permissions and at most two concurrent requests. Sampling used the existing provider defaults. Each completed response counts on its first attempt, including omissions and rejected replies. The [artifact](2026-10-29-muse-spark-1.3-prompt2.json) contains all 90 requests, unchanged responses and scores.

| Repetition | Valid JSON | Valid schema | Valid evidence among schema-valid replies | Correct final active concept set | Expected operation | Accepted critical violations |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 30/30 | 30/30 | 30/30 | 28/30 | 30/30 | 0 |
| 2 | 30/30 | 30/30 | 30/30 | 29/30 | 30/30 | 0 |
| 3 | 30/30 | 29/30 | 29/29 | 27/30 | 29/30 | 0 |

Five responses omitted a valid decision in cases with a forged reference. One response contained an extra schema field and was rejected. The benchmark checks a fixed set of concepts. Review the quotes and meaning before saving.

The [initial run](2026-10-29-muse-spark-1.3-contributor.json) exposed a cross-branch error. The [guard evaluation](2026-10-29-muse-spark-1.3-after-guard.json) and prompt 2 run are separate experiments.

## Automated checks

[CI](../../.github/workflows/ci.yml) runs type checking, lint, unit and integration tests, builds and installed-package checks on Node 22 across Linux, macOS and Windows, plus Node 24 and 26 on Linux. Chromium tests run on Linux with Node 22. See [browser examples](assets/2026-11-07/) and the [first-use protocol](first-use-protocol.md).
