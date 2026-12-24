// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The iOS menu guard's decision (ios/AstryxGestureRootView.mm, the pure C block between `BEGIN AstryxMenuGuardDecision`
 * and `END`), compiled with the machine's C compiler and run: which menu containers count as a menu that is up, and
 * which touches the guard cancels. Without the rule a DropdownMenu's first tap does nothing, and a context-menu
 * container that outlives its menu (fading out, or left until UIKit tears it down) cancels the next tap anywhere.
 * What UIKit's container looks like on a device is the platform package's simulator evidence; this checks the rule.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const source = fs.readFileSync(
  path.join(__dirname, '../../ios/AstryxGestureRootView.mm'),
  'utf8',
);
const block =
  /\/\/ BEGIN AstryxMenuGuardDecision[^\n]*\n([\s\S]*?)\/\/ END AstryxMenuGuardDecision/.exec(
    source,
  )?.[1];
const compiler = ['cc', 'clang', 'gcc'].find(
  name => spawnSync(name, ['--version'], {stdio: 'ignore'}).status === 0,
);

const HARNESS = `
#include <stdio.h>
static AstryxMenuContainerState up(void) {
  AstryxMenuContainerState s = {.hidden = false, .alpha = 1.0f, .presentedOpacity = 1.0f, .takesTouches = true, .visibleContentViews = 1};
  return s;
}
int main(void) {
  AstryxMenuContainerState s;
  s = up(); printf("up %d\\n", AstryxMenuContainerIsUp(s));
  s = up(); s.hidden = true; printf("hidden %d\\n", AstryxMenuContainerIsUp(s));
  s = up(); s.alpha = 0.0f; printf("model-alpha-0 %d\\n", AstryxMenuContainerIsUp(s));
  s = up(); s.presentedOpacity = 0.0f; printf("faded-out %d\\n", AstryxMenuContainerIsUp(s));
  s = up(); s.takesTouches = false; printf("no-touches %d\\n", AstryxMenuContainerIsUp(s));
  s = up(); s.visibleContentViews = 0; printf("empty %d\\n", AstryxMenuContainerIsUp(s));
  printf("cancel-first %d\\n", AstryxMenuGuardShouldCancel(true, false));
  printf("cancel-again %d\\n", AstryxMenuGuardShouldCancel(true, true));
  printf("cancel-none %d\\n", AstryxMenuGuardShouldCancel(false, false));
  return 0;
}
`;

function run(): Record<string, number> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-guard-'));
  try {
    const file = path.join(dir, 'guard.c');
    fs.writeFileSync(file, `${block}\n${HARNESS}`);
    const binary = path.join(dir, 'guard');
    execFileSync(compiler!, [
      '-std=c11',
      '-Wall',
      '-Werror',
      '-o',
      binary,
      file,
    ]);
    const out = execFileSync(binary, {encoding: 'utf8'});
    return Object.fromEntries(
      out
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

describe('iOS menu guard decision', () => {
  it('the decision block is in the native source', () => {
    expect(block).toBeDefined();
    expect(source).toContain(
      'AstryxMenuGuardShouldCancel(container != nil, container != nil && container == AstryxLastCancelledContainer)',
    );
  });

  (compiler ? it : it.skip)(
    'counts only a menu that is up, and cancels one touch per container',
    () => {
      const r = run();
      expect(r.up).toBe(1);
      // A container that outlived its menu is not a menu that is up: hidden, faded (model or drawn), not taking touches,
      // or with no visible platter.
      expect([
        r.hidden,
        r['model-alpha-0'],
        r['faded-out'],
        r['no-touches'],
        r.empty,
      ]).toEqual([0, 0, 0, 0, 0]);
      // The touch that dismisses a menu is cancelled (UIKit's own views get nothing from it); a later touch that still
      // finds the same container is not (that container is leaving); no menu, no cancel.
      expect([r['cancel-first'], r['cancel-again'], r['cancel-none']]).toEqual([
        1, 0, 0,
      ]);
    },
  );
});
