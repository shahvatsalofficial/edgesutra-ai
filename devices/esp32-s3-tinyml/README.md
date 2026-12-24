# ESP32-S3 (TinyML)

Source tag: **declared**. Nothing on a physical ESP32-S3 was probed.

- Spec sheet: https://www.espressif.com/en/products/socs/esp32-s3 (Espressif, fetched 2026-12-23).
- As declared by vendor: dual-core Xtensa LX7 MCU up to 240 MHz, **512 KB of internal SRAM**. The same page says the chip supports PSRAM, but it does not state a PSRAM size, so this gallery row does **not** invent one.
- `availableMemoryMB` is **0.5 MB as declared by vendor** (512 KB internal SRAM).
- OS `freertos` is the usual ESP-IDF environment, not a probed image. The gallery reference runtime does not list `freertos`, and the 64 MB synthetic reference model does not fit in 0.5 MB, so the static audit is `BLOCKED`.
- Device execution: `NOT_RUN`. Energy, target latency and peak memory: `NOT_MEASURED`.
