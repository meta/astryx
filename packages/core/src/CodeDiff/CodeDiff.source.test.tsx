// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {CodeDiff, type CodeDiffSource} from './CodeDiff';
import type * as DiffTextsModule from './diffTexts';
import type * as ReadUnifiedDiffModule from './readUnifiedDiff';
import {splitUnifiedDiff} from './splitUnifiedDiff';

const reads = vi.hoisted(() => ({texts: 0, patches: 0}));

vi.mock('./diffTexts', async importOriginal => {
  const actual = await importOriginal<typeof DiffTextsModule>();
  return {
    ...actual,
    diffTexts: (...args: Parameters<typeof actual.diffTexts>) => {
      reads.texts++;
      return actual.diffTexts(...args);
    },
  };
});

vi.mock('./readUnifiedDiff', async importOriginal => {
  const actual = await importOriginal<typeof ReadUnifiedDiffModule>();
  return {
    ...actual,
    readUnifiedDiff: (...args: Parameters<typeof actual.readUnifiedDiff>) => {
      reads.patches++;
      return actual.readUnifiedDiff(...args);
    },
  };
});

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
`;

describe('CodeDiff source', () => {
  it('diffs two texts again only when a field value changes', () => {
    reads.texts = 0;
    const {rerender} = render(
      <CodeDiff source={{before: 'a\n', after: 'b\n', path: 'a.ts'}} />,
    );
    expect(reads.texts).toBe(1);
    // A new object with the same values.
    rerender(<CodeDiff source={{before: 'a\n', after: 'b\n', path: 'a.ts'}} />);
    expect(reads.texts).toBe(1);
    rerender(<CodeDiff source={{before: 'a\n', after: 'c\n', path: 'a.ts'}} />);
    expect(reads.texts).toBe(2);
    rerender(
      <CodeDiff
        source={{before: 'a\n', after: 'c\n', path: 'a.ts', contextLines: 1}}
      />,
    );
    expect(reads.texts).toBe(3);
  });

  it('reads a patch again only when a field value changes', () => {
    const [file] = splitUnifiedDiff(GIT_DIFF);
    reads.patches = 0;
    const {rerender} = render(<CodeDiff source={{...file}} />);
    expect(reads.patches).toBe(1);
    rerender(<CodeDiff source={{...file}} />);
    expect(reads.patches).toBe(1);
    rerender(<CodeDiff source={{...file, path: 'src/sum.ts'}} />);
    expect(reads.patches).toBe(2);
  });

  it('takes each splitUnifiedDiff entry as it stands, shown as its patch alone', () => {
    const files = splitUnifiedDiff(GIT_DIFF);
    expect(files.map(file => file.change)).toEqual([
      'modified',
      'added',
      'renamed',
      'modified',
      'binary',
      'deleted',
    ]);
    for (const file of files) {
      const source: CodeDiffSource = file;
      const entry = render(<CodeDiff source={source} />);
      const patchOnly = render(<CodeDiff source={{patch: file.patch}} />);
      expect(entry.container.textContent).toBe(patchOnly.container.textContent);
      entry.unmount();
      patchOnly.unmount();
    }
  });

  it('shows a copy under its new path, not as a rename', () => {
    const copy = splitUnifiedDiff(GIT_DIFF)[3];
    const {container} = render(<CodeDiff source={copy} />);
    expect(container.textContent).toContain('src/copy.ts');
    expect(container.textContent).not.toContain('src/a.ts → src/copy.ts');
  });
});
