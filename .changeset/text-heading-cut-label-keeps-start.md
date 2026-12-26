---
'@astryxdesign/core': patch
---

[fix] Text, Heading: with `maxLines={1}`, a cut label given as one string or number whose letters all run in one direction, not end-aligned and with no `dir` of its own, now keeps its start on either page. On a right-to-left page, a cut Latin label used to show its end ("…onth") and now shows its start ("Mon…"), as Button, SegmentedControl and Table headings already do. A Hebrew or Arabic label on a left-to-right page keeps its start too. A label with no letter (a number), end-aligned text, a rich node, a label made of several children (`Report {year}`, `{count} reports`), and text with letters of both directions follow the page as before, and text with its own `dir` keeps that direction. An uncut one-line Latin label on a right-to-left page also lays out left to right now, so its edge punctuation and leading signs keep their places ("-5", "Save!"), as in Button.

@cixzhang
