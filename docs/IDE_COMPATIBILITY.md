# IDE skills and portability

Canonical skills live in `skills/edgesutra-*/SKILL.md`. Shared references live in `skills/edgesutra-shared/`. Claude specialist definitions are in `.claude/agents/`.

Install with `node packages/cli/index.mjs install --ide HOST --project PATH`. `--dry-run` writes nothing. `--list` shows skills. `--update` upgrades only files this tool installed and refuses to overwrite a local edit unless `--force` is set. `uninstall` removes only tracked files.

File presence after install is checked by `node scripts/check-ide-files.mjs`. Native discovery and automatic routing in each real IDE have **not** been validated. A copied file is not proof that the IDE loaded the skill.

| Host | Project-local path | Extra file written by install | File presence | Native activation |
|---|---|---|---|---|
| Claude Code | `.claude/skills/` | none | checked by script | NOT_TESTED |
| Cursor | `.cursor/skills/` | `.cursor/rules/edgesutra.mdc` | checked by script | NOT_TESTED |
| Codex | `.agents/skills/` | none | checked by script | NOT_TESTED |
| Gemini CLI | `.gemini/skills/` | none | checked by script | NOT_TESTED |
| GitHub Copilot | `.github/skills/` | `.github/copilot-instructions.md` (skipped if that file already exists) | checked by script | NOT_TESTED |
| OpenCode | `.opencode/skills/` | none | checked by script | NOT_TESTED |
| Antigravity | `.agent/skills/` | none | checked by script | NOT_TESTED |

Hosts not in this table were not checked. Global install paths are out of scope. Portable skill text can still be read as Markdown when a host does not discover skills automatically.

macOS IDE activation was not checked (owner uses Windows).
