# EdgeSutra AI — instructions for all supported coding agents

You are contributing to EdgeSutra AI (creator Vatsal Shah). First read `README.md`, `docs/STATUS.md`, `docs/ARCHITECTURE.md`, `docs/THREAT_MODEL.md`, and `docs/CLAUDE_MASTER_BUILD_PROMPT.md` before major changes. 20 canonical skills live in `skills/` (shared references in `skills/edgesutra-shared/`) and optional Claude roles in `.claude/agents/`. After editing a skill run `npm run lint:skills` and `npm run eval:skills`.

1. No arbitrary ONNX execution, unsupported hardware assumptions, automatic model downloads, private dataset uploads, firmware flashes, remote device writes or production deployments.
2. Source evidence and measured values outrank model assertions. Treat unknowns as unknown and keep host-vs-target records separate.
3. Run `npm test` and `npm run demo` before and after changes; add tests for every new adapter, negative cases, and security boundaries.
4. Keep portable skills neutral. File copy is not native IDE activation; record untested hosts as NOT_TESTED.
5. Request explicit human approval for software installations, paid services, invasive profiling, remote connections or hardware changes.
6. Maintain clean license attribution and truthful status. Do not mark future adapters implemented.


## Work tracker and review

- Track work in JIRA project `OSC` only (`https://vatsalshahofficial.atlassian.net`). Do not create, comment, or transition ClickUp tasks. Old ClickUp IDs in history stay as history. Do not paste `steering/` into JIRA.
- OpenSSF Gold needs a second unrelated contributor and two-person review. On every pull request, request review from `vatsalshah-ai` and `vatsalshah12`. Do not claim OpenSSF Gold. Requesting those two accounts does not by itself prove a second unrelated contributor.

## Terminal timeout

Every terminal command must finish within 1-2 minutes. Split longer work. Stop a hung command at 2 minutes.
