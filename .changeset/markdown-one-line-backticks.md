---
'@astryxdesign/core': patch
---

[fix] `Markdown`: three or more backticks that open and close on one line, such as ` ```npm install``` `, read as inline code, as CommonMark specifies. They opened a code block before: the command disappeared and everything after it showed as code.

@FounderByAI
