---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] Themes can style the box of every input with one key, `field-box`, for example `'field-box': {base: {borderRadius: '4px'}}`. It covers the text, number, date, time, file, typeahead and tokenizer inputs, PowerSearch, and selectors with the `input` variant, and takes `size` and `status` rules. An input's own key, such as `text-input`, wins over an equally specific `field-box` rule. Before, a theme had to name every input.

@cixzhang
