---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[component] Core adds `CodeDiff`, imported from `@astryxdesign/core/CodeDiff` or the package root together with `splitUnifiedDiff` and the `CodeDiffLineRef` and value types. CodeDiff shows a read-only, syntax-highlighted diff of one file in unified or split view, from two versions of the file (`before` and `after`, `null` for an added or deleted side) or from one file's unified diff (`patch`, the text `git diff` prints, read as written). `splitUnifiedDiff(text)` splits a whole `git diff` into one patch per file. CodeDiff has review annotation rows under any line, optional line-number buttons, and folds for a change too large to show line by line. Every changed line reads as added or removed without colour, also under forced colours. Every code and diff-marking colour in the hunk area comes from CodeBlock's syntax-theme slots, so each syntax theme styles CodeDiff and a CodeBlock diff alike. When the file has a path, a file header above the hunks shows the path, a status token for an added, deleted, or renamed file, and the line counts when lines changed, and is a disclosure that starts open; `collapsible` takes the same `CollapsibleConfig` as Banner and Collapsible. `astryx template` lists its "Unified and split view" showcase and its "CodeDiff — Viewed files" example.

@ernestt

Upgrade: Lab's `DiffViewer`, `parseUnifiedDiff` and `createDiffFile` were removed. Use Core's `CodeDiff` in place of `DiffViewer`: pass `createDiffFile`'s two texts to CodeDiff as `before` and `after`, and in place of `parseUnifiedDiff`, pass one file's diff as `patch`, splitting a whole diff with `splitUnifiedDiff`. A line ref now carries `kind` and `text` in place of `line` and `hunkIndex`.
