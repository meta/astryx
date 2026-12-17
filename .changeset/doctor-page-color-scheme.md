---
'@astryxdesign/cli': patch
---

[feat] `astryx doctor` has a heuristic warning, `page-color-scheme`, for an app that loads Core's `reset.css` while its own `.css` paints fixed light colors or switches colors on a dark class, and nothing sets the page's `color-scheme`. In OS dark mode such an app can show light text on light surfaces. The warning names the lines to add. It is a heuristic: some setups get no warning or a false one, such as colors set in Tailwind classes or Sass, or Core's CSS compiled into a build folder like `public/`.

@nynexman4464
