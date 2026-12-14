---
'@astryxdesign/cli': minor
---

[breaking] `astryx hook <name>` and the `hook()` API answer only a hook. A name that matches no hook (case and the `use` prefix aside) is refused with `ERR_UNKNOWN_HOOK` and nearby hook names as suggestions, as `astryx component` refuses a name that is not a component. Before, a name within three edits of a hook was answered with that hook's docs (`useModal` printed `useLocale`, and a typo such as `useLayers` printed `useLayer`), and a component's name was answered with the component's doc (`astryx hook Button`). A component name that is also a hook's bare name now reads the hook: `astryx hook Layer` prints `useLayer`.

Migration: use the hook's exact name, with or without `use`; the refusal lists the nearby hook names. To read a component's doc, use `astryx component <name>`; the refusal points there for most components, though not for `ContextMenuItem` or `ChatComposerTokenElement`.
@dante01yoon
