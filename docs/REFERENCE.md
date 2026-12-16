# REFERENCE — sources (Phase 0)

Research was limited to public web search results (no site scraping, no photos downloaded). **No photo, logo
or model from any third party is used in the game**; everything is generated in code.

| # | Fact used | Value | Source | Notes |
|---|-----------|-------|--------|-------|
| 1 | Foul-pole distance | 99 m | Seoul city press page (news.seoul.go.kr/citybuild/archives/228715), Wikipedia "Gocheok Sky Dome" | agree |
| 2 | Center-field distance | 122 m | same | agree |
| 3 | Fence height | 4 m (Seoul city) vs 3.8 m (Wikipedia infobox) | conflict — **4.0 m used** | |
| 4 | Roof height above ground | 67.59 m | Seoul city page; one travel guide | used for the apex |
| 5 | Seating | 16,601 (Seoul Facilities Corp. intro page, sisul.or.kr/open_content/skydome/introduce) vs 16,744 (Wikipedia / news) vs "about 17,000" | conflict — game has 16,792 | official figure preferred; game count is a layout result, not a claim |
| 6 | Structure | RC lower structure; roof = steel truss + Teflon (PTFE) membrane hybrid | Seoul city page | |
| 7 | Opening | 15 Sep 2015, first domed stadium in Korea | Wikipedia | |
| 8 | Gross floor area | 83,623 m2 | Seoul city page | not used for geometry |
| 9 | Seat categories | 1F/2F table, infield burgundy / dark burgundy, 3F/4F reserved, outfield reserved, family, cheer stand, skybox | task brief; sisul seat map naming | zone names only; geometry is ours |

Not found publicly (all estimated, see STADIUM_SPEC.md): roof plan diameter/shape, tier cross-sections, concourse
layout, scoreboard size, alley distances, exact seat rows.

Not used: non-public facilities were not researched or modelled.

## User-supplied file
A SketchUp file (`고초록_고척_스카이돔_Gocheok_Sky_Dome.skp`, 6.5 MB, SketchUp 2026 format) was attached to the
session. It is **not** included in the repository or the build: SketchUp's format cannot be read/converted in this
environment (no SDK) and its authorship/licence is unknown. To use it, export it from SketchUp as glTF/GLB, confirm
you hold the rights, and see "Swapping in GLB" in ARCHITECTURE.md.
