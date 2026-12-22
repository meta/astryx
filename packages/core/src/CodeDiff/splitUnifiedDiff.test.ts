// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect} from 'vitest';
import {readUnifiedDiff} from './readUnifiedDiff';
import {splitUnifiedDiff} from './splitUnifiedDiff';

const GIT_DIFF = `diff --git a/src/math.ts b/src/math.ts
index 3b18e51..a9c2f7d 100644
--- a/src/math.ts
+++ b/src/math.ts
@@ -1,3 +1,3 @@
 export function add(a: number, b: number) {
-  return a + b;
+  return b + a;
 }
diff --git a/README.md b/README.md
new file mode 100644
index 0000000..e69de29
--- /dev/null
+++ b/README.md
@@ -0,0 +1,2 @@
+# Title
+Body
diff --git a/old/name.ts b/new/name.ts
similarity index 100%
rename from old/name.ts
rename to new/name.ts
diff --git a/src/a.ts b/src/copy.ts
similarity index 100%
copy from src/a.ts
copy to src/copy.ts
diff --git a/logo.png b/logo.png
index 1111111..2222222 100644
Binary files a/logo.png and b/logo.png differ
diff --git a/gone.txt b/gone.txt
deleted file mode 100644
index e69de29..0000000
--- a/gone.txt
+++ /dev/null
@@ -1 +0,0 @@
-bye
\\ No newline at end of file
`;

describe('splitUnifiedDiff', () => {
  it('returns one file per git header, in order, with its paths, kind of change, and line counts', () => {
    expect(
      splitUnifiedDiff(GIT_DIFF).map(({patch: _patch, ...details}) => details),
    ).toEqual([
      {
        path: 'src/math.ts',
        oldPath: 'src/math.ts',
        change: 'modified',
        added: 1,
        removed: 1,
      },
      {path: 'README.md', change: 'added', added: 2, removed: 0},
      {
        path: 'new/name.ts',
        oldPath: 'old/name.ts',
        change: 'renamed',
        added: 0,
        removed: 0,
      },
      // A copy keeps its source, so it reads as an edit of a new path.
      {
        path: 'src/copy.ts',
        oldPath: 'src/a.ts',
        change: 'modified',
        added: 0,
        removed: 0,
      },
      {
        path: 'logo.png',
        oldPath: 'logo.png',
        change: 'binary',
        added: 0,
        removed: 0,
      },
      {oldPath: 'gone.txt', change: 'deleted', added: 0, removed: 1},
    ]);
    // An absent path is absent, not undefined.
    const [, added, , , , deleted] = splitUnifiedDiff(GIT_DIFF);
    expect('oldPath' in added).toBe(false);
    expect('path' in deleted).toBe(false);
  });

  it('gives each file its own text, header included, that reads back to that file alone', () => {
    const files = splitUnifiedDiff(GIT_DIFF);
    expect(files[0].patch).toBe(`diff --git a/src/math.ts b/src/math.ts
index 3b18e51..a9c2f7d 100644
--- a/src/math.ts
+++ b/src/math.ts
@@ -1,3 +1,3 @@
 export function add(a: number, b: number) {
-  return a + b;
+  return b + a;
 }
`);
    const whole = readUnifiedDiff(GIT_DIFF).map(entry => entry.file);
    files.forEach((file, i) => {
      const own = readUnifiedDiff(file.patch).map(entry => entry.file);
      expect(own).toEqual([whole[i]]);
    });
    // Line numbers per side survive the split.
    const [math] = readUnifiedDiff(files[0].patch);
    expect(
      math.file.hunks[0].lines.map(line => [
        line.oldLineNumber,
        line.newLineNumber,
      ]),
    ).toEqual([
      [1, 1],
      [2, null],
      [null, 2],
      [3, 3],
    ]);
  });

  it('keeps the "No newline at end of file" marker with its file', () => {
    const files = splitUnifiedDiff(GIT_DIFF);
    expect(files[5].patch.endsWith('\\ No newline at end of file\n')).toBe(
      true,
    );
  });

  it('gives each file of diff -ru output its own command line and leaves out lines of no file', () => {
    const text = `diff -ruN a/one.txt b/one.txt
--- a/one.txt\t2026-01-01 10:00:00.000000000 +0000
+++ b/one.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-old
+new
Only in a: gone.txt
diff -ruN a/two.txt b/two.txt
--- a/two.txt\t2026-01-01 10:00:00.000000000 +0000
+++ b/two.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-x
+y
`;
    expect(
      splitUnifiedDiff(text).map(({change, added, removed}) => [
        change,
        added,
        removed,
      ]),
    ).toEqual([
      ['modified', 1, 1],
      ['modified', 1, 1],
    ]);
    expect(splitUnifiedDiff(text).map(file => file.patch)).toEqual([
      `diff -ruN a/one.txt b/one.txt
--- a/one.txt\t2026-01-01 10:00:00.000000000 +0000
+++ b/one.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-old
+new
`,
      `diff -ruN a/two.txt b/two.txt
--- a/two.txt\t2026-01-01 10:00:00.000000000 +0000
+++ b/two.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-x
+y
`,
    ]);
  });

  it("keeps a git binary patch's data with its file", () => {
    const binary = `diff --git a/logo.png b/logo.png
index 1111111..2222222 100644
GIT binary patch
literal 12
TcmZ?wbhEHbWMp7q;b6!B0RPWb

literal 10
RcmZ?wbhEHbWMp7q1ONv{0J8u9
`;
    const text = `diff --git a/a.txt b/a.txt
index 3b18e51..a9c2f7d 100644
--- a/a.txt
+++ b/a.txt
@@ -1 +1 @@
-a
+b
`;
    const files = splitUnifiedDiff(`${binary}\n${text}`);
    expect(files.map(file => file.patch)).toEqual([binary, text]);
    expect(
      files.map(({change, added, removed}) => [change, added, removed]),
    ).toEqual([
      ['binary', 0, 0],
      ['modified', 1, 1],
    ]);
  });

  it('leaves a git format-patch signature and the next mail out of the last file', () => {
    const binary = `diff --git a/logo.png b/logo.png
index 1111111..2222222 100644
GIT binary patch
literal 12
TcmZ?wbhEHbWMp7q;b6!B0RPWb
`;
    const modeOnly = `diff --git a/run.sh b/run.sh
old mode 100644
new mode 100755
`;
    const mailbox = `${binary}\n-- \n2.43.0\n\nFrom ${'a'.repeat(40)} Mon Sep 17 00:00:00 2001\nSubject: [PATCH 2/2] Make it run\n\n---\n run.sh | 0\n\n${modeOnly}-- \n2.43.0\n`;
    const files = splitUnifiedDiff(mailbox);
    expect(files.map(file => file.patch)).toEqual([binary, modeOnly]);
    // A mode-only change has no hunks and no binary data: an edit of 0 lines.
    expect(
      files.map(({change, added, removed}) => [change, added, removed]),
    ).toEqual([
      ['binary', 0, 0],
      ['modified', 0, 0],
    ]);
  });

  it('returns a bare hunk as one file with no paths', () => {
    expect(splitUnifiedDiff('@@ -1 +1 @@\n-a\n+b\n')).toEqual([
      {
        patch: '@@ -1 +1 @@\n-a\n+b\n',
        change: 'modified',
        added: 1,
        removed: 1,
      },
    ]);
  });

  it('accepts CRLF line endings', () => {
    const text = GIT_DIFF.split('\n').join('\r\n');
    const files = splitUnifiedDiff(text);
    expect(files).toHaveLength(6);
    expect(files[0].path).toBe('src/math.ts');
    expect(readUnifiedDiff(files[0].patch)[0].file.hunks[0].lines).toHaveLength(
      4,
    );
  });
});
