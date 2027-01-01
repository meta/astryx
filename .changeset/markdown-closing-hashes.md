---
'@astryxdesign/core': patch
---

[fix] `Markdown`, `Outline`: a heading closed with `#`s, such as `## Setup ##`, shows as "Setup", as CommonMark specifies. The closing `#`s showed as part of the heading before. A `#` with no space before it, as in `# C#`, stays.

@FounderByAI
