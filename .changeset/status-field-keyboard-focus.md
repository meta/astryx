---
'@astryxdesign/core': patch
---

[fix] In a field with a status, focusing its clear, calendar, stepper or status button no longer also lights up the whole field: only the field's own input, text area or trigger draws the field's focus ring. A Typeahead that shows its value draws it while its value token has focus. This applies to TextInput, TextArea, NumberInput, Typeahead, Selector, MultiSelector, Tokenizer, PowerSearch, DateInput, DateRangeInput, DateTimeInput and TimeInput, in every presentation. Every theme keeps its status border, focus ring and forced-colors Highlight border. A field placed inside another field, such as a Selector in a Tokenizer's `endContent`, draws only its own focus paint. A custom field built on the exported status styles is unchanged.
@rubyycheung
