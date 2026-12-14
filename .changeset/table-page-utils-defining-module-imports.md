---
'@astryxdesign/core': patch
---

[perf] Table, its plugins, and the date, time, menu, selector, typeahead, token and toolbar components it reaches import Core's internal utilities from their own modules instead of the `utils` index. A bundler that assigns modules to chunks by reachability, such as esbuild, then no longer counts the date utilities as reached from a table page. No behavior change.

@cixzhang
