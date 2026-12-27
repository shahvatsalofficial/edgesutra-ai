# Claude Code — EdgeSutra AI

Read `AGENTS.md` and `docs/CLAUDE_MASTER_BUILD_PROMPT.md`. Skill edits must pass `npm run lint:skills` and `npm run eval:skills`. Use EdgeSutra Prime as orchestrator and delegate scoped read-only investigations to specialist roles from `.claude/agents/` where Claude supports subagents. Their existence does not imply all subagents run automatically. Preserve no-key CLI. Implementation order: real ONNX schema/operator analysis -> official ONNX Runtime fixture tests -> quantization adapters -> approved real-device evaluation -> server/dashboard.
