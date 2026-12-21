# Agent setup and recovery

Follow [Start from source](../README.md#start-from-source) in a trusted project. For a portable installer, run `npm pack` after building the CLI and install the generated tarball in the target project with `npm install --save-dev "/path/to/package.tgz"`. Run the same setup and doctor commands there.

Setup needs a writable project directory. It installs the selected skills and leaves existing agent instructions alone. Restart the agent session if the skill is missing. For a global installation, replace `npx --no-install threadlatch` below with `threadlatch`.

## Daily use

1. Invoke `$threadlatch` in Codex or `/threadlatch` in Claude Code. Ask “Where did we leave off?” to read the current decisions.
2. Give the agent an excerpt and ask it to remember a decision. Only the text available to the agent can be included.
3. Compare proposed changes with the quotes. Approve the changes you want to keep. You can cancel or leave an ambiguous entry unresolved.
4. Ask for a Markdown handoff to carry a short summary into another chat. Use a JSON backup to preserve the complete archive.

## Check your setup

```sh
npx --no-install threadlatch doctor --output human
```

Run this in the agent's environment. Confirm Node.js and the installed CLI are accessible. Doctor runs the installed CLI to check its version. It also checks the archive, skill digests, write access and ignore rule. Omit `--output human` for JSON with the resolved runner paths.

Setup restores a missing `.threadlatch/` rule. In a Git repository, verify `git check-ignore .threadlatch/` lists the directory and `git ls-files -- .threadlatch/` prints nothing. An ignore rule cannot untrack existing files. Review any tracked files and prior commits before sharing the project.

## Recover a project

- Preserve a corrupt archive before attempting recovery. Restore a JSON backup into an empty memory directory. Browser imports create a separate copy.
- If `write.lock` exists, check for active writers before manually removing a stale lock.
- A successful request or import with an auxiliary-file warning has already been saved. Keep its output, resolve the reported obstruction and run `npx --no-install threadlatch repair --request REQUEST-ID` to regenerate the helper files.
- In the browser, save or export before reloading. Unsaved drafts live only in the current session. After a partial save, analyze remaining proposals against the new revision.

## Update or remove skills

After updating the CLI, run `npx --no-install threadlatch skills install --agent both` to refresh the skills. To remove them, run `npx --no-install threadlatch skills uninstall --agent both`. Choose a single agent if needed. Both operations preserve unrelated files, report local edits and keep project memory.
