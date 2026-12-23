---
'@astryxdesign/core': patch
---

[fix] `useAnnounceRenderedText` no longer reads `document` while rendering, so components that use it, such as Selector, Typeahead, ChatComposer and Spinner, no longer throw from it where there is no `document`, such as react-test-renderer or another non-DOM client renderer. A render with no document counts as part of the page's first load.

@light-merlin-dark
