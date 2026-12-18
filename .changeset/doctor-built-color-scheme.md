---
'@astryxdesign/cli': patch
---

[feat] `doctor --built` warns (`built-color-scheme`) when output that uses Astryx has built styles that use `light-dark()` or the `--lightningcss-*` variables a bundler lowers it to, but no rule in a built stylesheet or a page's `<style>` declares `color-scheme: light dark` on `html`, `:root` or `*`. A bundler that lowers `light-dark()` for older targets (Next.js 16 with Lightning CSS) then emits toggle variables nothing defines, and themed surfaces render transparent in system mode — the upgrade break in #14705. The fix names Core's reset stylesheet or an `html { color-scheme: light dark; }` declaration. Lowered output passes only when that same root rule also sets `--lightningcss-light`. The check is left out when built CSS uses neither `light-dark()` nor its lowered variables.
@beingDurgesh
