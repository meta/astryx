---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput save only text that is a date. Before, text that no date format matched went to the browser's own date parser, which invents or moves dates: `meeting 3` saved 1 March 2001, and `2026/04/31` saved 1 May. The field now keeps such text and shows its error. A date that ends in an ASCII digit and has a time in ASCII digits and colons after it, such as `11/9/2026 10:30 AM`, still saves on Enter or blur, as the date that was written: the time is ignored, and a zone after it, such as `Z`, `GMT+1` or `EST`, no longer moves the date. Some other text that the browser's parser read is no longer a date, such as `due Nov 9, 2026` and `10:30 Nov 9, 2026`. `parseDateInput` from `@astryxdesign/core/utils` is unchanged.

@cixzhang
