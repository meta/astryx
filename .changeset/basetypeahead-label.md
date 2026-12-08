---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] BaseTypeahead: a new optional `label` prop names the input for a direct caller that shows no visible label, so the bare combobox no longer needs a hand-written `aria-label`. A composed owner's visible label, passed through `aria-labelledby`, still names the input instead; Typeahead and Tokenizer are unchanged.

@cixzhang
