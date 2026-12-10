---
'@astryxdesign/core': patch
---

[docs] Core's component docs now list 36 props their code declares that the tables left out, and mark `required` as the code does for 14 more. Every Core doc the drift check can pair with its source now agrees with it; the check still lets a table leave out `className`, `style`, `xstyle`, `data-testid`, `ref`, `key`, `@internal` props, and props inherited from React or the DOM. The new rows include the class name and inline style props of DateRangeInput, DateTimeInput, and TimeInput; TableCell's `scope`, `headers`, `colSpan`, `rowSpan`, and `contextMenuActions`; Table's `scrollWrapper`; TopNavItem's link props and `size`; and the `onKeyDown` of Tokenizer and Typeahead. The `required` flags of 14 props now match the code. Among them, DropdownMenu's `items` and ResizeHandle's `resizable` are optional, and Toast's `type` is required on the card (`useToast()`'s show function sets it to `'info'`).

@nynexman4464
