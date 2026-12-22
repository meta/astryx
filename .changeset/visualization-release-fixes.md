---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs fix copyable examples and fill gaps in the chart defaults. The D3 recipes keep an all-zero chart on the baseline instead of drawing half-height bars, skip a missing count instead of drawing it as zero, and fit the y-axis to readings above an expected bound. A new Recharts recipe reads every series at the inspected x in the declared order, with "No data" for a missing value, in one status line; the Recharts stack keeps its rows in stack order. The themed Recharts figure runs with prebuilt Astryx CSS and no StyleX compiler, has a group role, a status line, column headings, and a target label that no longer covers a bar. The overview says that Astryx Charts is canary-only and what a stable Core uses instead. Bars are vertical by default, and horizontal only when the category labels can't fit comfortably below them, never because of the number of bars alone. Stacks and candlesticks need a visible non-color cue in the plot, grouped bars name their groups under the bars, and compact cards keep the plot readable. Anatomy says when the automatic Charts table appears and when you supply your own.
@marie-lucas
