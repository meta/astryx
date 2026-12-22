// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file patchOf.ts
 * @input An internal DiffFile model
 * @output Exports patchOf(file): the unified-diff text that reads back into
 *   the same model, for tests that describe a file line by line
 * @position Test helper for the CodeDiff suites; not part of the build
 */

import type {DiffFile, DiffLine} from '../diffTypes';

function glyph(line: DiffLine): string {
  return line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' ';
}

/** The unified-diff text of `file`, with a git header when it has a path. */
export function patchOf(file: DiffFile): string {
  const out: string[] = [];
  const oldPath = file.oldPath ?? file.newPath;
  const newPath = file.newPath ?? file.oldPath;
  if (oldPath != null && newPath != null) {
    out.push(`diff --git a/${oldPath} b/${newPath}`);
    if (file.status === 'added') {
      out.push('new file mode 100644');
    } else if (file.status === 'deleted') {
      out.push('deleted file mode 100644');
    } else if (file.status === 'renamed') {
      out.push(`rename from ${oldPath}`, `rename to ${newPath}`);
    }
    if (file.isBinary) {
      out.push(
        `Binary files ${file.oldPath == null ? '/dev/null' : `a/${oldPath}`} and ${
          file.newPath == null ? '/dev/null' : `b/${newPath}`
        } differ`,
      );
    } else if (file.hunks.length > 0) {
      out.push(
        file.oldPath == null ? '--- /dev/null' : `--- a/${oldPath}`,
        file.newPath == null ? '+++ /dev/null' : `+++ b/${newPath}`,
      );
    }
  }
  for (const hunk of file.hunks) {
    out.push(hunk.header);
    for (const line of hunk.lines) {
      out.push(`${glyph(line)}${line.content}`);
    }
  }
  return `${out.join('\n')}\n`;
}
