# Contributing

Contributions are welcome! Please open an issue describing model format, target device, runtime, expected evidence and security impact. Add deterministic fixtures, negative tests, and documentation. For hardware-specific PRs include real device/OS/runtime versions, model or synthetic fixture provenance, sample sizes and limitations. Never commit model weights or private data without permissions. Run `npm test`, `npm run demo`, and include output summaries; obtain approval for third-party dependencies. Follow CODE_OF_CONDUCT.md and SECURITY.md.

## Device gallery

Add a folder `devices/<name>/` with `device.json`, `README.md` and `verdict-snapshot.json`. Use the [submit device evidence](.github/ISSUE_TEMPLATE/submit-device-evidence.yml) form.

Rules that CI enforces (`npm run check:devices`, `npm run audit:devices`):

- `id` equals the folder name. `sourceTag` is `declared` in this release. `probed` is rejected until a later probe path exists.
- Every number has `label: "as declared by vendor"` and `source` equal to an https spec-sheet URL you actually opened.
- `recordedOn` is a real `YYYY-MM-DD`. Older than 18 months fails unless `stale: true` and the README says stale.
- README cites the spec sheet, says numbers are as declared by vendor, and states `NOT_RUN` and `NOT_MEASURED`.
- Do not invent RAM, TOPS, latency, energy or peak memory. If the vendor page does not state a size, omit it.
- After editing a manifest, run `node scripts/check-devices.mjs --write-snapshots` so the verdict snapshot matches a live audit of the synthetic reference bundle.
