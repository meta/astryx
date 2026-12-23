---
'@astryxdesign/cli': patch
---

[fix] `astryx hook <name>` and the `hook()` API answer only a hook, as `spec:AST-083` FR7 requires. A name that matches no hook (case and the `use` prefix aside) is refused with `ERR_UNKNOWN_HOOK` and nearby hook names as suggestions, as `astryx component` refuses a name that is not a component. Before, a name within three edits of a hook was answered with that hook's docs (`useModal` printed `useLocale`), and a component's name was answered with the component's doc (`astryx hook Button`). A component name that is also a hook's bare name now reads the hook: `astryx hook Layer` prints `useLayer`. Use the hook's exact name, with or without `use`; the refusal lists the nearby hook names.
@dante01yoon
