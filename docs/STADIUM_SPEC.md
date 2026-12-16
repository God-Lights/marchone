# STADIUM_SPEC

Meters, home plate at the origin, +Z toward center field, +X toward the 3B / left-field side, Y up.
All numbers live in `src/data/stadium.ts` (render meshes and colliders both read it).
**[S]** = from a public source (REFERENCE.md). **[E]** = game estimate.

| Item | Value | Basis |
|------|-------|-------|
| Foul poles | 99 m at +-45 deg | [S] |
| Center field | 122 m | [S] |
| Outfield fence curve | r = 99 + 23 cos(2 theta) | [E] smooth interpolation (gaps ~115 m) |
| Fence height | 4.0 m | [S] (3.8 m in one source) |
| Infield | 90 ft bases, 60 ft 6 in mound | [S] regulation |
| Bowl / roof plan centre | (0, 45) | [E] |
| Stand front wall | 3.5 m outside the playing-area outline | [E] |
| Field-to-ground (plaza) level | +5.5 m (field is sunken) | [E] |
| 1F (T1) | 9 rows, 0.8 m tread / 0.5 m rise, front wall 1.0 m | [E] |
| Concourse L1 | 6 m landing at +5.5 m | [E] |
| 2F / 3F / 4F | 7 / 6 / 4 rows, landings 7 / 6 m; 3F-4F only on the infield side | [E] |
| Exterior wall radius | 122 m from centre; concrete skirt to +13.5 m, glass above | [E] |
| Roof | custom polar-grid membrane, edge 26 m, apex 67.59 m, 24 Warren trusses, 5 ring beams, ~190 ceiling lamps | apex [S], rest [E] |
| Scoreboard | 46 x 11 m, centre-field wall | [E] |
| Seats | 16,792 in 56 sections (pitch 0.5 m) | [E]; official 16,601 |
| Entrances | 5 tunnels (home plate, +-118, +-62 deg), 2 field gates at +-100 deg | [E] |

Shape differences from the real stadium (known): the real roof/plan is not a circle; real 3F/4F overhang the lower tiers
(ours are stepped terraces with landings so every level stays walkable); outfield seating depth, skybox layout and the
real concourse are approximated.

## Seat model
`src/data/sections.json` -> `stadium/seating/layout.ts` builds a typed-array seat table (position, yaw, section, row,
number). Sections are mirrored per side (1B = negative phi). **Seat views are a game approximation, not measured
sight lines.**
