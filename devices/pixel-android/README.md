# Pixel 10 (Android)

Source tag: **declared**. Nothing on a physical Pixel was probed.

- Spec sheet: https://support.google.com/pixelphone/answer/7158570?hl=en (Google Pixel phone help, tech specs, fetched 2026-12-23).
- The Pixel 10 section of that page lists **12 GB RAM**, **Google Tensor G5**, and **Launched with Android 16**.
- `availableMemoryMB` is **12288 MB as declared by vendor**.
- OS is recorded as `android`. The gallery reference runtime declares `linux`, `windows` and `darwin` only, so the static OS check fails. That is a declared-contract result, not a phone test.
- Device execution: `NOT_RUN`. Energy, target latency and peak memory: `NOT_MEASURED`.
