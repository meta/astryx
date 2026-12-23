---
'@astryxdesign/cli': patch
'@astryxdesign/theme-butter': patch
'@astryxdesign/theme-chocolate': patch
'@astryxdesign/theme-gothic': patch
'@astryxdesign/theme-matcha': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/theme-stone': patch
'@astryxdesign/theme-y2k': patch
---

[fix] Theme CSS sets the page's color scheme again, to the modes the theme supports: `light dark` for a two-mode theme, as through 0.7.16, and the one mode for a light-only or dark-only theme such as Gothic. Apps that load a theme without `reset.css` get their menus, tooltips and cards back where their bundler lowers `light-dark()`. Who changes on upgrade: apps that load `reset.css` with a two-mode theme see no change. A page that draws light around Astryx and sets no scheme of its own now follows the reader's device; add `:where(html:not([data-theme])) { color-scheme: light; }` to keep it light. Hosts that set their scheme only with `<meta name="color-scheme" content="light">` follow the device too; the same line keeps them light. To follow the device on purpose, add `html { color-scheme: light dark }` or load `reset.css`. Gothic pages are now dark. A server-rendered page with a one-mode theme sets `data-astryx-theme` on `<html>` to start in its mode.

@cixzhang
