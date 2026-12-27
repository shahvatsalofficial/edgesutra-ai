# Jetson Orin Nano Super Developer Kit

Source tag: **declared**. Nothing on a physical Jetson was probed.

- Spec sheet: https://developer.nvidia.com/blog/nvidia-jetson-orin-nano-developer-kit-gets-a-super-boost/ (NVIDIA developer blog, fetched 2026-12-23).
- CPU, as declared by vendor: 6-core Arm Cortex-A78AE v8.2 64-bit.
- Memory, as declared by vendor: 8GB 128-bit LPDDR5.
- The same page lists 67 Sparse TOPS / 33 Dense TOPS and module power 7 W | 15 W | 25 W. Those figures are **as declared by vendor**. They are not measurements and are not copied into the audit inputs.
- `availableMemoryMB` is **8192 MB as declared by vendor**.
- OS `linux` is the usual JetPack Linux, not a probed image.
- Device execution: `NOT_RUN`. Energy, target latency and peak memory: `NOT_MEASURED`.
