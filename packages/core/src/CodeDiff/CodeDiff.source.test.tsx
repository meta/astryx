// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';

import {CodeDiff, type CodeDiffSource} from './CodeDiff';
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
`;

describe('CodeDiff source', () => {
  // A file with more than 2,000 changed lines starts folded behind
  // "Show full diff", from two texts or from a patch.
  const LINES = Array.from({length: 2001}, (_, i) => `line ${i}`);
  const TEXTS = {
    before: null,
    after: `${LINES.join('\n')}\n`,
    path: 'generated.txt',
  };
  const PATCH = [
    '--- /dev/null',
    '+++ b/generated.txt',
    '@@ -0,0 +1,2001 @@',
    ...Array.from({length: 2001}, (_, i) => `+line ${i}`),
    '',
  ].join('\n');
  const showFullDiff = () =>
    screen.queryByRole('button', {name: 'Show full diff'});

  it('keeps an opened fold open when a new two-texts source has the same values', async () => {
    const user = userEvent.setup();
    const {rerender} = render(<CodeDiff source={{...TEXTS}} />);
    await user.click(showFullDiff() as HTMLElement);
    expect(showFullDiff()).toBeNull();
    // A new object with the same values is the same input.
    rerender(<CodeDiff source={{...TEXTS}} />);
    expect(showFullDiff()).toBeNull();
    // A changed value is a new input, which folds again.
    rerender(
      <CodeDiff source={{...TEXTS, after: `${TEXTS.after}line 2001\n`}} />,
    );
    expect(showFullDiff()).not.toBeNull();
  }, 30_000);

  it('keeps an opened fold open when a new patch source has the same values', async () => {
    const user = userEvent.setup();
    const {rerender} = render(<CodeDiff source={{patch: PATCH}} />);
    await user.click(showFullDiff() as HTMLElement);
    expect(showFullDiff()).toBeNull();
    rerender(<CodeDiff source={{patch: PATCH}} />);
    expect(showFullDiff()).toBeNull();
    rerender(<CodeDiff source={{patch: `${PATCH}+line 2001\n`}} />);
    expect(showFullDiff()).not.toBeNull();
  }, 30_000);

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
