---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name>` with `--type page`, `--type block` or `--package` now says when the filter, not the name, left out a template that name selects. Before, `astryx template dashboard --type block` failed with `Unknown template "dashboard"` and suggested `dashboard` itself. It now says `No block template "dashboard"` and lists the templates of that name the filters left out, with their kind and package: `dashboard (page template in @astryxdesign/core)`. When an integration template replaces that Core id, the list names the replacement the bare id selects, for example `acme-dashboard (page template in @acme/widgets that replaces dashboard)`. A name that no template has, filtered or not, keeps the `Unknown template` message and its suggestions. The error code stays `ERR_UNKNOWN_TEMPLATE`.

@dante01yoon
