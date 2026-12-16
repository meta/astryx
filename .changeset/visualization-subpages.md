---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs namespace is now an overview with five sub-pages: Chart types, Layout & interactions, Styling, Accessibility, and Token reference. The data-colors guide moved under Styling (`visualization/foundations/data-colors-in-renderers`); the docsite redirects its old address. The Layout & interactions page pairs guidance and implementation notes with examples for responsive layout, data content, chart states, filtering, inspection, and right-to-left layouts.

Compatibility: `docs-tree.json.visualization/data-colors-in-renderers`,
`docs-tree.json.visualization/data-colors-in-renderers.mentions`,
`docs-tree.json.visualization/data-colors-in-renderers.sections` and
`docs-tree.json.visualization/data-colors-in-renderers.type` name a docs-tree
route, which is catalog data (spec:AST-017 FR45). The guide is now
`visualization/foundations/data-colors-in-renderers`; the response schema is unchanged.
@marie-lucas
