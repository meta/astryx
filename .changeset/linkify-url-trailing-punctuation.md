---
'@astryxdesign/core': patch
---

[fix] `useLinkify` no longer links a `?`, `!`, `.`, `:`, `*`, `_` or `~` that ends a sentence after a URL, and it keeps one level of balanced parentheses inside the URL, such as `Mercury_(planet)`, as Markdown does; nested pairs, pairs that hold a comma, and full-width marks such as `。` are not handled. A URL that really ends in one of `?!.:*_~` now links without that character, and `https://` followed only by such characters stays plain text. Custom patterns match the same text, but a URL's new end can change which custom matches link: one that starts in a mark the URL used to end with now links on its own, and one that follows a `(...)` pair, such as `#123` in `https://example.com/a(b)#123`, is now part of the URL's link.

@abhiramshaji-cyber
