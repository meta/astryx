---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name>` with `--type page`, `--type block` or `--package` now says when the filter, not the name, left out a template that name selects. Before, `astryx template dashboard --type block` failed with `Unknown template "dashboard"` and suggested `dashboard` itself. It now says `No block template "dashboard"` and lists the templates of that name the filters left out, with their kind and package: `dashboard (page template in @astryxdesign/core)`. When an integration template replaces that Core id, the list can name the replacement the bare id selects, for example `acme-dashboard (page template in @acme/widgets that replaces dashboard)`. The list follows the shared not-found rule. A component or hook hint (`astryx component …` or `astryx hook …`) goes after the last template suggestion that matches the typed name at least as well under that rule, or first if none does. If the hint would come last, the list stays unchanged; otherwise the last template suggestion drops. So with `acme-table` replacing `table`, `astryx template table --type block` suggests `astryx component Table` instead of `acme-table`. A template whose own id is the typed name keeps its place. A name that no template has, filtered or not, keeps the `Unknown template` message and its suggestions. The error code stays `ERR_UNKNOWN_TEMPLATE`.

@dante01yoon
