---
'@astryxdesign/cli': patch
---

[fix] `astryx swizzle` of a component kept as one file at the top of its package's source, such as Charts' `ChartAxis`, copies only the modules that component runs and imports the package's public names from the package. Before, it started from the package's own `index.ts`, copied the package's other components with it, and gave the axis a private copy of the chart context, so the copy threw `Must be used inside <Chart>` inside the installed `Chart`.

@cixzhang
