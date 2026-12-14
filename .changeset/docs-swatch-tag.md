---
'@astryxdesign/cli': patch
---

[feat] Docs can write a swatch tag, `{@swatch <token> <mode>}`, for a color token's value in light or dark mode. `astryx docs`, `docs()` in text and `--json`, and search show the tag as the color in the neutral theme, such as `#000000`, or `#00000014` when it is translucent. `docs()` with `{swatches: true}` keeps each tag as written, for a surface that draws a swatch. Doctor warns on a tag that names no color token or mode, and `integration verify` warns when an integration that writes tags admits a CLI that shows them as written.
@marie-lucas
