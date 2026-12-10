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
  it('returns one file per git header, in order, with its paths', () => {
    expect(
      splitUnifiedDiff(GIT_DIFF).map(({oldPath, newPath}) => [
        oldPath,
        newPath,
      ]),
    ).toEqual([
      ['src/math.ts', 'src/math.ts'],
      [null, 'README.md'],
      ['old/name.ts', 'new/name.ts'],
      ['src/a.ts', 'src/copy.ts'],
      ['logo.png', 'logo.png'],
      ['gone.txt', null],
    ]);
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

  it('reads classic diff -u output with timestamps', () => {
    const text = `--- a.txt\t2026-01-01 10:00:00.000000000 +0000
+++ b.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-old
+new
--- c.txt\t2026-01-01 10:00:00.000000000 +0000
+++ c.txt\t2026-01-02 10:00:00.000000000 +0000
@@ -1 +1 @@
-x
+y
`;
    expect(
      splitUnifiedDiff(text).map(({oldPath, newPath}) => [oldPath, newPath]),
    ).toEqual([
      ['a.txt', 'b.txt'],
      ['c.txt', 'c.txt'],
    ]);
  });

  it('returns a bare hunk as one file with no paths', () => {
    expect(splitUnifiedDiff('@@ -1 +1 @@\n-a\n+b\n')).toEqual([
      {oldPath: null, newPath: null, patch: '@@ -1 +1 @@\n-a\n+b\n'},
    ]);
  });

  it('accepts CRLF line endings', () => {
    const text = GIT_DIFF.split('\n').join('\r\n');
    const files = splitUnifiedDiff(text);
    expect(files).toHaveLength(6);
    expect(files[0].newPath).toBe('src/math.ts');
    expect(readUnifiedDiff(files[0].patch)[0].file.hunks[0].lines).toHaveLength(
      4,
    );
  });

  it('reads paths with spaces and decodes git-quoted paths', () => {
    const text = `diff --git a/my docs/read me.md b/my docs/read me.md
--- a/my docs/read me.md
+++ b/my docs/read me.md
@@ -1 +1 @@
-a
+b
diff --git "a/caf\\303\\251.md" "b/caf\\303\\251.md"
--- "a/caf\\303\\251.md"
+++ "b/caf\\303\\251.md"
@@ -1 +1 @@
-a
+b
`;
    expect(splitUnifiedDiff(text).map(file => file.newPath)).toEqual([
      'my docs/read me.md',
      'café.md',
    ]);
  });

  it('returns an empty array for text that holds no diff', () => {
    expect(splitUnifiedDiff('')).toEqual([]);
    expect(splitUnifiedDiff('Not a diff at all.\nJust prose.\n')).toEqual([]);
  });
});
