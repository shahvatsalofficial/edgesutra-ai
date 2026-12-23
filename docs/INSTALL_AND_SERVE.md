# Installation and local report service

No global installs required. Node.js >=22 is required. `npm test`, `npm run demo`. For project-local skills: `node packages/cli/index.mjs install --ide claude --project /some/checked-out/repository`. Check the requested IDE conventions and permissions first.

## Finding your way around the CLI

`edgesutra help` lists commands and `edgesutra help <command>` shows options, examples and exit codes. Add `--json` for one JSON object (errors included), `--quiet` for exit code only, or `--verbose` for diagnostics on stderr. Errors have stable codes: `edgesutra explain ES-E3005`. The full list is in [CLI.md](CLI.md).

## Local report server

`edgesutra serve --reports <directory> [--port 8847]` requires `EDGESUTRA_BEARER_TOKEN` set to a random secret of at least 16 characters, and binds only to loopback. `GET /health` is public. `GET /report?file=<name>.(json|md|html)` requires `Authorization: Bearer <token>`. All writes are rejected. The server is not production ready and must not be reverse-proxied publicly.
