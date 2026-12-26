---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs namespace is now an overview with five sub-pages, listed in workflow order: Chart types, Layout & interactions, Styling, Accessibility, and Token reference. On the docsite, the sub-pages are /docs/visualization-chart-types, /docs/visualization-layout-and-interactions, /docs/visualization-chart-styling and /docs/visualization-accessibility, and the Token reference palettes are on the Styling page's Tokens tab. The data-colors guide moved under Styling (`visualization/chart-styling/data-colors-in-renderers`); the docsite redirects its old address there. The Layout & interactions page pairs guidance and implementation notes with examples for responsive layout, data content, chart states, filtering, inspection, and right-to-left layouts, and gives short Recharts, D3, and Vega-Lite recipes for the accessible name, keyboard focus, and tooltip.

Compatibility: `docs-tree.json.visualization/data-colors-in-renderers`,
`docs-tree.json.visualization/data-colors-in-renderers.mentions`,
`docs-tree.json.visualization/data-colors-in-renderers.sections` and
`docs-tree.json.visualization/data-colors-in-renderers.type` name a docs-tree
route, which is catalog data (spec:AST-017 FR45). The guide is now
`visualization/chart-styling/data-colors-in-renderers`; the response schema is unchanged.
@marie-lucas @rubyycheung
