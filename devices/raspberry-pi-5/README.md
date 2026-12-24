# Raspberry Pi 5 (8 GB)

Source tag: **declared**. Nothing on a physical Pi was probed.

- Spec sheet: https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-product-brief.pdf (Raspberry Pi Ltd product brief, fetched 2026-12-23; the PDF is marked Published November 2026).
- Processor, as declared by vendor: Broadcom BCM2712, 2.4 GHz quad-core 64-bit Arm Cortex-A76.
- Memory, as declared by vendor: LPDDR4X-4267 SDRAM, 8 GB option on that brief (this gallery row). Other SKUs (1/2/4/16 GB) are not this row.
- `availableMemoryMB` is **8192 MB as declared by vendor**. It is installed RAM from the brief, not free memory measured on a board.
- OS `linux` is the usual Raspberry Pi OS family, not a probed image.
- Device execution: `NOT_RUN`. Energy, target latency and peak memory: `NOT_MEASURED`.

The committed `verdict-snapshot.json` is the static audit of this manifest against `devices/reference/`. It does not prove the model runs on a Pi.
