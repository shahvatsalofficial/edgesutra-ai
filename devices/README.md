# Device gallery

Five popular targets. Every number is **as declared by vendor** unless a future record is marked `probed` with evidence. This release accepts only `declared`. Device execution is `NOT_RUN`. Energy, target latency and peak memory are `NOT_MEASURED`.

| Folder | Target | Spec sheet recorded |
|---|---|---|
| `raspberry-pi-5` | Raspberry Pi 5, 8 GB | 2026-12-23 |
| `jetson-orin-nano` | Jetson Orin Nano Super | 2026-12-23 |
| `pixel-android` | Pixel 10 | 2026-12-23 |
| `windows-copilot-plus-npu` | Copilot+ PC class minimum | 2026-12-23 |
| `esp32-s3-tinyml` | ESP32-S3, 512 KB SRAM | 2026-12-23 |

Validate with `node scripts/check-devices.mjs`. Re-audit snapshots with `node scripts/audit-devices.mjs`. Add a device with the [submit device evidence](../.github/ISSUE_TEMPLATE/submit-device-evidence.yml) form and the rules in [CONTRIBUTING.md](../CONTRIBUTING.md).
