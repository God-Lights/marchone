# ARCHITECTURE

```
src/
  core/        Game loop, quality presets + dynamic resolution, storage (localStorage), event emitter
  data/        stadium.ts (all dimensions), sections.json (seat sections)
  world/       geo.ts (MeshBuilder, CollisionSet), stadiumWorld.ts (assembles everything)
  stadium/     exterior/ field/ roof/ seating/ concourse/  — procedural generators
  physics/     Rapier world wrapper (trimesh + cuboid colliders only)
  player/      PlayerBody (capsule + KinematicCharacterController), avatar (procedural, CanvasTexture jersey)
  controls/    keyboard+mouse (Pointer Lock optional), touch (joystick/look/buttons), gamepad
  camera/      first/third person rig, collision-safe orbit, seat view limits, photo camera
  interactions/ seat spatial hash
  ui/          menu + GL login button, HUD, minimap (plain DOM, SVG icons)
  modes/       mode registry (Free Roam, Ground Tour, Seat View, Game Day prototype; Photo is an overlay)
  audio/       procedural crowd murmur (WebAudio, no assets)
  web/         React bootstrap shell only; worker/ = existing Hono + GL Account auth (unchanged)
```

* **Render vs physics are separate.** Generators return `{ mesh, collision }`; collision is a `CollisionSet` (merged
  triangle soups + cuboids) with no seats or decoration. Seats have no colliders (player walks through rows; aisles
  are the stepped terrace itself).
* **Bowl**: a stand cross-section (`LOWER_PROFILE`, `UPPER_PROFILE[zone]`) swept around the bowl at `rIn(phi)`, the
  radius of a 3.5 m offset of the field outline. Same profile -> render strip + collision strip.
* **Player**: capsule r=0.3 / 1.7 m, KCC with autostep 0.56 m, snap-to-ground 0.65 m, max slope 50 deg. Fixed 60 Hz
  physics steps with interpolation; camera height is smoothed (stairs do not shake it). Fall/NaN recovery returns
  to the last grounded position.
* **Auth**: unchanged Cloudflare Worker (`/api/me`, `/auth/login`, `/auth/logout`). The menu shows a login *button*
  linking to `/auth/login`; nothing redirects automatically. Guests can play. Gating play behind login would be a
  one-line check in `ui/app.ts`.
* **Hosting**: the brief says Cloudflare Pages; the repo already deploys a Worker with static assets (needed for GL
  auth), so the static client is served from there. A Pages build works too: `npm run build` -> `dist/client`.
* **Swapping in GLB**: generators are isolated per area; replace e.g. `buildRoof()` with a `GLTFLoader` result and
  keep its `CollisionSet` (or add a simplified collision GLB). No GLB files are referenced today.
* **Test hooks**: `window.__gocheok` (state, teleport, game) is exposed for Playwright; it is harmless in production.

## Not implemented (stubs / follow-ups)
Game Day beyond a scoreboard/ambience prototype (no NPCs/players/cheer animation); KTX2 textures (no external
textures exist); seat LOD (sections are distance-culled instead); per-zone streaming (everything builds at load);
real GLB detail models; audio assets.
