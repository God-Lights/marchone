# PERFORMANCE

## What was measured (and what it means)
Measured in headless Chromium with the **SwiftShader software renderer** inside a cloud container (no GPU):

| Metric | Value |
|--------|-------|
| Draw calls (Medium, typical view) | ~90-120 |
| Triangles / frame | ~0.6-1.1 M (mostly seats: 16,792 x 36) |
| Geometries / textures | 73 / 36 |
| JS heap after load | ~45-57 MB |
| Build chunk (game, gzip) | ~1.8 MB (Rapier WASM is inlined, ~1.4 MB of that) |
| Frame rate | ~10 FPS under SwiftShader at reduced dynamic resolution |

**These FPS numbers say nothing about real hardware.** The 60 FPS desktop / 30 FPS mobile targets were **not
verified** on a real GPU or device. Expectation, not measurement: ~100 draw calls and ~1 M triangles are well
within a mid-range desktop GPU; mobile is the risk.

## Likely bottlenecks (analysis)
1. Seat triangles (one 36-tri mesh x 16.8k). Mitigations present: per-section InstancedMesh with frustum culling,
   distance culling (Low 150 m, Medium 230 m). Not done: low-poly far LOD.
2. Fill rate under the translucent roof membrane + glass facade (transparent, overdraw) -> dynamic resolution (Auto).
3. Shadows: one directional light following the camera (off on Low).
4. Large JS chunk / WASM parse on first entry (lazy-loaded after the menu).

## Quality presets
Low (no shadows, DPR 1) / Medium (1024 shadow, DPR<=1.25) / High (2048, DPR<=1.75) / Ultra (4096, DPR<=2) / Auto
(Medium on desktop, Low on touch devices; dynamic resolution 0.5x-1x targeting 60 / 30 FPS).

## How to measure on a device
Settings -> FPS display. `window.__gocheok.stats()` returns draw calls, triangles, geometry/texture counts, heap.
