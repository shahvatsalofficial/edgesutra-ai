# Installation and local report service

Windows first: download `edgesutra-win-x64.exe`, check `Get-FileHash .\edgesutra-win-x64.exe -Algorithm SHA256` against `SHA256SUMS`, then run `.\edgesutra-win-x64.exe audit --out .\edge-audit`. Linux uses `edgesutra-linux-x64`. The single-file executable embeds Node.js. npm users still need Node.js >=22: `npx edgesutra-ai audit --out ./edge-audit`. No global installs required for the npm path. `npm test`, `npm run demo`. For project-local skills: `node packages/cli/index.mjs install --ide claude --project /some/checked-out/repository`. Check the requested IDE conventions and permissions first.

## Finding your way around the CLI

`edgesutra help` lists commands and `edgesutra help <command>` shows options, examples and exit codes. Add `--json` for one JSON object (errors included), `--quiet` for exit code only, or `--verbose` for diagnostics on stderr. Errors have stable codes: `edgesutra explain ES-E3005`. The full list is in [CLI.md](CLI.md).

## Start in two minutes

```bash
npx edgesutra-ai init --yes --model path/to/model.json --dir .
npx edgesutra-ai audit --out ./edge-audit --model model.json --device device.json --runtime runtime.json
```

`init` never overwrites without `--force`. `--dry-run` lists every file and writes nothing. `--dir` values that contain `..` are rejected. On a terminal with no flags, `init` asks six questions and explains why each one matters.

## Shell completions

```powershell
# Windows PowerShell (current session)
node packages/cli/index.mjs completion powershell | Out-String | Invoke-Expression
# persist for later sessions
Add-Content $PROFILE "`nedgesutra completion powershell | Out-String | Invoke-Expression"
```

```bash
# bash
source <(edgesutra completion bash)
# zsh
source <(edgesutra completion zsh)
```

The scripts are generated from the command registry, so a later command is completed automatically.

## Local report server

`edgesutra serve --reports <directory> [--port 8847]` requires `EDGESUTRA_BEARER_TOKEN` set to a random secret of at least 16 characters, and binds only to loopback. `GET /health` is public. `GET /report?file=<name>.(json|md|html)` requires `Authorization: Bearer <token>`. All writes are rejected. The server is not production ready and must not be reverse-proxied publicly.
