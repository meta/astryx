// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shared scroll-target rule (ios/scrollView/AstryxScrollTarget.mm, the `AstryxScrollTargetRule` block), compiled with
 * the machine's C compiler and run together with the navigation hosts' content-scroll rule
 * (ios/navigation/AstryxContentScrollRule.h). The stack and tab screens and AstryxScrollTarget decide with it whether a
 * held target is still the target, and whether a scroll view found again is a change.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const read = (file: string) =>
  fs.readFileSync(path.join(__dirname, '../../ios', file), 'utf8');
const rule =
  /\/\/ BEGIN AstryxScrollTargetRule[^\n]*\n([\s\S]*?)\/\/ END AstryxScrollTargetRule/.exec(
    read('scrollView/AstryxScrollTarget.mm'),
  )?.[1];
const contentScroll =
  /\/\/ BEGIN AstryxContentScrollRule[^\n]*\n([\s\S]*?)\/\/ END AstryxContentScrollRule/.exec(
    read('navigation/AstryxContentScrollRule.h'),
  )?.[1];
const compiler = ['cc', 'clang', 'gcc'].find(
  name => spawnSync(name, ['--version'], {stdio: 'ignore'}).status === 0,
);

// `layouts` simulates a screen's layout passes with a target already held: each pass looks again only when the held
// target is no longer live (AstryxContentScrollLooksAgain), and a look again finds the target anew.
const HARNESS = `
#include <stdio.h>
static int layouts(int passes, bool carriesID, bool holdsScrollView, long foundTag, long ownerTag) {
  int searches = 0;
  for (int i = 0; i < passes; i++) {
    bool held = AstryxScrollTargetStillHeld(carriesID, holdsScrollView, foundTag, ownerTag);
    if (AstryxContentScrollLooksAgain(held, false, true, true)) {
      searches++;
      foundTag = ownerTag; /* found again: held from now on */
      carriesID = true;
      holdsScrollView = true;
    }
  }
  return searches;
}
int main(void) {
  printf("held-list %d\\n", AstryxScrollTargetStillHeld(true, true, 40, 40));
  printf("held-wrapper %d\\n", AstryxScrollTargetStillHeld(true, true, 12, 12));
  printf("held-id-moved %d\\n", AstryxScrollTargetStillHeld(false, true, 40, 40));
  printf("held-list-gone %d\\n", AstryxScrollTargetStillHeld(true, false, 40, 40));
  printf("held-recycled %d\\n", AstryxScrollTargetStillHeld(true, true, 2590, 3594));
  printf("changed-other-view %d\\n", AstryxScrollTargetChanged(false, 12, 12));
  printf("changed-recycled %d\\n", AstryxScrollTargetChanged(true, 2590, 3594));
  printf("changed-same %d\\n", AstryxScrollTargetChanged(true, 12, 12));
  printf("searches-wrapper %d\\n", layouts(20, true, true, 12, 12));
  printf("searches-list %d\\n", layouts(20, true, true, 40, 40));
  printf("searches-recycled %d\\n", layouts(20, true, true, 2590, 3594));
  printf("searches-id-moved %d\\n", layouts(20, false, true, 40, 40));
  return 0;
}
`;

function run(): Record<string, number> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scroll-target-rule-'));
  try {
    const file = path.join(dir, 'rule.c');
    fs.writeFileSync(
      file,
      `#include <stdbool.h>\n${rule}\n${contentScroll}\n${HARNESS}`,
    );
    const binary = path.join(dir, 'rule');
    execFileSync(compiler!, [
      '-std=c11',
      '-Wall',
      '-Werror',
      // The content-scroll block has rules this harness does not call.
      '-Wno-unused-function',
      '-o',
      binary,
      file,
    ]);
    return Object.fromEntries(
      execFileSync(binary, {encoding: 'utf8'})
        .trim()
        .split('\n')
        .map(line => {
          const [name, value] = line.split(' ');
          return [name!, Number(value)];
        }),
    );
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

describe('iOS scroll target rule (shared by AstryxScrollTarget and the stack and tab screens)', () => {
  it('the rule blocks are in the native sources', () => {
    expect(rule).toBeDefined();
    expect(contentScroll).toBeDefined();
  });

  (compiler ? it : it.skip)(
    'keeps a live target held, a View with the id around the list included; drops it when the id moved, the list left, or the view was recycled',
    () => {
      const r = run();
      expect([r['held-list'], r['held-wrapper']]).toEqual([1, 1]);
      // A feed switch moves the id to the other list, or the engine recycles the list's view for it (a new React tag).
      expect([
        r['held-id-moved'],
        r['held-list-gone'],
        r['held-recycled'],
      ]).toEqual([0, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'counts another scroll view, or the same one recycled for another list, as a change',
    () => {
      const r = run();
      expect([
        r['changed-other-view'],
        r['changed-recycled'],
        r['changed-same'],
      ]).toEqual([1, 1, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'never searches again for a live target over many layouts (a wrapper View around the list included); searches once after the target changed',
    () => {
      const r = run();
      expect([r['searches-wrapper'], r['searches-list']]).toEqual([0, 0]);
      expect([r['searches-recycled'], r['searches-id-moved']]).toEqual([1, 1]);
    },
  );
});
