---
'@astryxdesign/cli': minor
---

[breaking] `astryx hook <name>` and the `hook()` API refuse a name that matches no hook with `ERR_UNKNOWN_HOOK`, listing the close names as suggestions, as `astryx component` does for a component. Before, a name within three edits of a hook (such as `useModal`) was answered with that hook's docs (`useLocale`) and exit 0.

Migration: use the exact hook name; the refusal lists the close names, the nearest first.
@dante01yoon
