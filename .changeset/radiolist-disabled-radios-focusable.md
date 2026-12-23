---
'@astryxdesign/core': patch
---

[fix] **What you need to do:** an individually disabled RadioList option no longer carries native `disabled`, so a `:disabled` CSS selector or a `toBeDisabled()` test assertion no longer matches it; use `[aria-disabled="true"]` or `toHaveAttribute('aria-disabled', 'true')` instead.

RadioList: an individually disabled option stays focusable with `aria-disabled="true"`, as options of a disabled group already do, so keyboard and screen-reader users can reach it and hear that it is unavailable. It still can't be selected and never submits its value, and a required group whose options are all disabled still does not block its form.

Reported by:

@azure-553
