# Changelog

## Unreleased

## 0.3.0 — 2026-12-24

### Added
- Device examples gallery in `devices/` (Raspberry Pi 5, Jetson Orin Nano, Pixel 10, Copilot+ NPU class, ESP32-S3). Numbers are as declared by vendor with a cited spec sheet. Checks: `npm run check:devices`, `npm run audit:devices`. CLI: `edgesutra devices`. Pages gallery and fleet-matrix demo from `npm run docs`.
- Single-file executables for Windows (`edgesutra-win-x64.exe`) and Linux (`edgesutra-linux-x64`) built with Node SEA. Fixtures, schemas, rules, skills and brand SVGs are embedded assets. Build-only tools `esbuild` and `postject` are pinned and are not shipped. CI workflow: `.github/workflows/binaries.yml` (`workflow_call`).

### Added (skills)
- Skill linter (`npm run lint:skills`), offline golden-prompt evals (`npm run eval:skills`) and an IDE file-presence check (`npm run check:ide-files`).
- Shared skill references under `skills/edgesutra-shared/`. Cursor rule and Copilot instructions written on install.
- `install --update`, `--list`, `--dry-run` and `uninstall`. Edits are kept unless `--force`. Recorded in `.edgesutra-install.json`.

### API
- Public ESM library entry: `import {audit, inspect, check, plan, compare, verify, render} from "edgesutra-ai"`.
- `package.json` `exports` publishes `.`, `./schemas/*` and `./package.json`. Deep imports of `packages/*.mjs` are private and are refused by Node.
- TypeScript declarations in `types/`, generated from JSDoc. Checks: `npm run typecheck`, `check:types`, `check:api`, `check:deps`.
- Semver policy for this surface is in [docs/API.md](docs/API.md). The recorded surface is `api/edgesutra.api.json`.

### Added (share kit)
- `edgesutra card` writes a share-safe 1200×630 SVG and PNG (light and dark) from a report bundle. Paths, host names, secrets and claim words are kept off the image.
- `edgesutra badge` writes a static README badge that states the evidence tier and never says pass, ready or compatible for a `NOT_RUN` result.
- Try page, results gallery at `/results/`, launch drafts in `docs/launch/`, and checks `check:gallery`, `check:launch`, `check:no-social`. Drafts are never posted. Device examples stay at `/gallery/`.

### Added (Edge AI Watch)
- Weekly recorded feed of public GitHub releases (`data/watch.json`), `/whats-new/`, Atom `feed.xml`, and readiness pages built only from real audit bundles.
- Checks: `npm run check:watch`, `check:feed`, `check:whats-new`, `check:readiness`, `check:watch-workflow`. The scheduled workflow opens a pull request and never pushes to `main`.

### Added (CLI)
- `edgesutra init`: six plain-language questions, or `--yes --model` for CI, writes manifests, `edgesutra.config.json`, a README snippet and an optional workflow. Never overwrites without `--force`; `--dry-run` writes nothing; `..` in `--dir` is rejected.
- `edgesutra completion powershell|bash|zsh`: scripts generated from the command registry.
- `--json`, `--quiet`, `--verbose` and `--help` on every command; `NO_COLOR` support; no ANSI codes when output is piped or the terminal cannot show them.
- Stable error codes (`ES-E####`) with cause and fix hint, and `edgesutra explain <finding id or error code>`.
- `edgesutra help <command>` with examples and exit codes; "did you mean" for mistyped commands, options and ids.
- CLI reference generated from command metadata: [docs/CLI.md](docs/CLI.md) and a Pages page. New checks: `npm run check:explain`, `check:cli-docs`, `check:coverage`.
- Command registry: one module per command under `packages/cli/commands/`.

### Changed (CLI)
- Unknown options are now rejected with exit code 2; before, some commands ignored them.
- An unknown command prints an error with a suggestion instead of the whole help text.
- Error messages now start `EdgeSutra error [ES-E####]:` and include cause and fix lines.

### Fixed
- `docs/INSTALL_AND_SERVE.md` named the wrong token variable, length and report route for `serve`; `llms.txt` said Node.js 20+.

### Release and supply chain
- The release workflow builds, attests, publishes to npm and creates the GitHub Release from one tag, with `SHA256SUMS`, a CycloneDX SBOM and artifact attestations. It no longer installs an unpinned `npm@latest`.
- npm has had no release since 0.2.0: the 0.2.1 and 0.2.2 publish runs failed with `E404`.
- `release.yml` calls `.github/workflows/binaries.yml` with `attest: true` and attaches `edgesutra-win-x64.exe`, `edgesutra-linux-x64` and a combined `SHA256SUMS`.

### Added (CI)
- PR title check, commit-SHA pin check for Actions, seeded property and fuzz tests, `security.txt` on the docs site and a ruleset file that records branch protection.

### Changed (CI)
- CODEOWNERS requests `@shahvatsalofficial` and `@vatsalshah-ai`; setup-node 7.2.0 and codeql-action 4.39.6; the clean-install check installs the packed tarball offline.

### Fixed
- Unused imports and an ambiguous condition reported by CodeQL.
- File reads and writes no longer check a path and then use it. `init` creates files with exclusive open. Release pack and smoke install run npm through `npm-cli.js` with argument arrays. Browser CI tools install from `.github/ci-tools/package-lock.json`. The packed public API check now runs from `scripts/smoke-api.mjs` instead of an ad-hoc `npm install` in the workflow.
- `release.yml` treated `npm view` of a version that is not on the registry yet as a hard failure, so the first publish of 0.3.0 never ran. The view step now continues when that version is missing.
- Binary attestation never ran on a tag because the called workflow still sees `push`, not `workflow_call`. The GitHub Release job also waited on npm publish, so a trusted-publisher failure left no GitHub Release.
- A `installedRuntimes` value that is not a list no longer crashes `check`, and a string can no longer match the runtime id by substring.
- File reads check and read the same open descriptor (JSON input, ONNX inspection, report server), closing a swap-between-check-and-read race.

### Added
- Brand kit in `assets/brand/`; logo in the README, docs site and HTML reports; favicons, web manifest and social-card metadata.
- `brand/` page with downloads (deterministic zip), colours with computed contrast ratios and usage rules.
- `scripts/check-brand.mjs` (safe SVGs, required files, page references, AA theme colours), run by `npm test` and CI.
- Workflows: CodeQL (JavaScript and Actions), Quality (coverage floor, docs build, proof pack), Security (dependency review, zero-dependency gate, actionlint, zizmor), OpenSSF Scorecard; weekly Dependabot for Actions; CODEOWNERS.

### Changed
- Docs site and HTML report colours follow the brand tokens in light and dark; header, sidebar, footer and button tap targets are at least 44 px.
- The npm package now includes the two brand SVGs that HTML reports inline.
- Workflow tokens narrowed to per-job permissions; checkouts no longer persist credentials.
- `main` is protected: changes land through pull requests with required checks.

## 0.2.2 — 2026-11-25

### Changed
- Documentation site rebuilt as a website: light theme by default with a dark toggle, responsive desktop and mobile layouts, sticky navigation, on-page contents, copy buttons.
- New visuals: pipeline and CI flow charts, a verdict decision flowchart, an evidence-tier ladder, a "says / never says" comparison, a benchmark chart and proof bars.
- New page: seven real-world scenarios whose terminal output is produced by running the real CLI when the site is built.
- Site is generated by `npm run docs` (`documents/build.mjs`, zero dependencies) and covered by `tests/docs.test.mjs` (light default, dark toggle, no broken internal links).

## 0.2.1 — 2026-11-17

### Added
- Documentation site on GitHub Pages: <https://shahvatsalofficial.github.io/edgesutra-ai/> (`documents/`, built by `npm run docs`, deployed by `pages.yml`). Includes canonical/Open Graph metadata and JSON-LD for search and LLM discovery.

### Changed
- Minimum Node.js is now 22 (Node 20 is end-of-life). CI matrix: Linux 22/24, Windows 22/24, macOS 24.
- All GitHub Actions upgraded to current majors and pinned by commit SHA (checkout v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2, Pages actions v6/v5).
- Release workflow publishes through npm trusted publishing (OIDC) with provenance; no stored token.

## 0.2.0 — 2026-11-16

First public release.

### Added
- `edgesutra audit --out DIR`: one command writes JSON + Markdown + HTML audit reports, all supporting artifacts and `SHA256SUMS.txt`. Verdict is `BLOCKED` or `REVIEW_REQUIRED`; `GO_CANDIDATE` is never produced without on-device evidence.
- Report engine rewritten: shared block model so Markdown and HTML carry identical content; responsive, dark-mode-aware, escaped HTML; tables, severity pills, evidence-tier and not-tested sections.
- `--version`, documented exit codes (0 ok, 1 blocked/incompatible, 2 error), `edgesutra-ai` bin alias.
- Cross-platform test runner (`scripts/run-tests.mjs`); `tests/audit.test.mjs`.
- Legal, trust and proof documentation (`docs/LEGAL_AND_TRUST.md`, `docs/proof/`), `llms.txt`, `CITATION.cff`, `NOTICE`.
- CI: Linux/Windows/macOS matrix, tarball clean-install smoke test, audit artifact upload, secret scan; tag-driven release workflow with npm provenance.

### Fixed
- Test suite failed on Windows: four symlink tests threw `EPERM` when symlinks are not permitted. They now skip explicitly (never silently pass) and run wherever symlinks are allowed (Linux/macOS CI).
- `npm test` shell glob was not expanded by `cmd.exe` on Node 20 (Windows CI).
- Benchmark `host.id` embedded the raw hostname; it is now a short SHA-256 prefix so shared reports do not leak machine names.
- `check` now exits `1` for `INCOMPATIBLE` so CI can gate on it.

### Changed
- Package renamed `edgesutra-ai`, no longer `private`; `files` allowlist for a small tarball.

## 0.1.0 — 2026-11-11

Initial offline-first starter. Not published.
