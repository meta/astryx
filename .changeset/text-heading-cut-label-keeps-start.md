---
'@astryxdesign/core': patch
---

[fix] Text, Heading: with `maxLines={1}`, a cut label given as one string or number in one script, not end-aligned and with no `dir` of its own, now keeps its start on either page. On a right-to-left page, a cut Latin label used to show its end ("…onth") and now shows its start ("Mon…"), as Button, SegmentedControl and Table headings already do. A Hebrew or Arabic label on a left-to-right page keeps its start too. End-aligned text, a rich node, a label made of several children (`Report {year}`, `{count} reports`), and text that mixes both scripts follow the page as before, and text with its own `dir` keeps that direction. Only letters decide the direction now, as everywhere a cut label takes its own: across Button, Badge, SegmentedControl, Table headings and DropdownMenu sub-menus too, a label with no right-to-left letter (Arabic-Indic, Persian, NKo or Adlam digits alone, Hebrew punctuation alone, or only a right-to-left mark) takes `ltr`. An uncut one-line Latin label on a right-to-left page also lays out left to right now, so its edge punctuation and leading signs keep their places ("-5", "Save!"), as in Button.

@cixzhang
