---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs namespace is now a short overview with five sub-pages: Chart types & anatomy, Foundations, Layout & interactions, Accessibility, and References. The data-colors guide moved under Foundations (`visualization/foundations/data-colors-in-renderers`); the docsite redirects its old address. The other four sub-pages are placeholders.

Compatibility: `docs-tree.json.visualization/data-colors-in-renderers`,
`docs-tree.json.visualization/data-colors-in-renderers.mentions`,
`docs-tree.json.visualization/data-colors-in-renderers.sections` and
`docs-tree.json.visualization/data-colors-in-renderers.type` name a docs-tree
route, which is catalog data (spec:AST-017 FR45). The guide is now
`visualization/foundations/data-colors-in-renderers`; the response schema is unchanged.
@marie-lucas
