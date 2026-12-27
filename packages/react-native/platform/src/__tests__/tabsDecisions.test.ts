// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The iOS tabs host's decisions (the navigation design §3.4, §3.6), compiled with the machine's C compiler and run: the pure
 * C blocks between `BEGIN`/`END` markers in ios/navigation/AstryxTabsHostSurfaceView.mm (what a tap on a tab does, what a
 * re-select does, when the router's selection is applied, which tab a long-pressed button is),
 * ios/navigation/AstryxTabScreenSurfaceView.mm (when a tab adopts its stack's navigation controller) and
 * ios/navigation/AstryxTabAccessorySurfaceView.mm (the accessory's placement from the trait) and
 * ios/navigation/AstryxVerticalBar.mm (when a bar counts as vertical: its own geometry, never an orientation). UIKit's
 * behaviour around them is the cloud-Mac evidence; this checks the rules.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const read = (file: string) =>
  fs.readFileSync(path.join(__dirname, '../../ios/navigation', file), 'utf8');
const block = (file: string, name: string) =>
  new RegExp(`// BEGIN ${name}[^\\n]*\\n([\\s\\S]*?)// END ${name}`).exec(
    read(file),
  )?.[1];
const host = block('AstryxTabsHostSurfaceView.mm', 'AstryxTabsDecisions');
const screen = block(
  'AstryxTabScreenSurfaceView.mm',
  'AstryxTabContentDecision',
);
const accessory = block(
  'AstryxTabAccessorySurfaceView.mm',
  'AstryxTabAccessoryDecision',
);
const verticalBar = block('AstryxVerticalBar.mm', 'AstryxVerticalBarDecisions');
const compiler = ['cc', 'clang', 'gcc'].find(
  name => spawnSync(name, ['--version'], {stdio: 'ignore'}).status === 0,
);

const HARNESS = `
#include <stdio.h>
int main(void) {
  printf("tap-other %d\\n", (int)AstryxTabTapDecide(false, true));
  printf("tap-selected %d\\n", (int)AstryxTabTapDecide(true, true));
  printf("tap-refused %d\\n", (int)AstryxTabTapDecide(false, false));
  printf("tap-selected-refused %d\\n", (int)AstryxTabTapDecide(true, false));
  printf("re-deep %d\\n", (int)AstryxTabReselectDecide(false, 3, true, false));
  printf("re-deep-guarded %d\\n", (int)AstryxTabReselectDecide(false, 3, false, false));
  printf("re-deep-moving %d\\n", (int)AstryxTabReselectDecide(false, 3, true, true));
  printf("re-root %d\\n", (int)AstryxTabReselectDecide(false, 1, true, false));
  printf("re-root-guarded %d\\n", (int)AstryxTabReselectDecide(false, 1, false, false));
  printf("re-nostack %d\\n", (int)AstryxTabReselectDecide(false, 0, false, false));
  printf("re-none-deep %d\\n", (int)AstryxTabReselectDecide(true, 3, true, false));
  printf("re-none-root %d\\n", (int)AstryxTabReselectDecide(true, 1, true, false));
  printf("sel-asked %d\\n", AstryxTabsAppliesSelection(true, true, false));
  printf("sel-unasked %d\\n", AstryxTabsAppliesSelection(false, true, false));
  printf("sel-unmounted %d\\n", AstryxTabsAppliesSelection(true, false, false));
  printf("sel-already %d\\n", AstryxTabsAppliesSelection(true, true, true));
  printf("btn-ltr %d\\n", AstryxTabsButtonTab(1, 4, 4, false));
  printf("btn-rtl %d\\n", AstryxTabsButtonTab(0, 4, 4, true));
  printf("btn-mismatch %d\\n", AstryxTabsButtonTab(1, 5, 4, false));
  printf("btn-missing %d\\n", AstryxTabsButtonTab(-1, 4, 4, false));
  printf("adopt-one %d\\n", AstryxTabAdoptsStack(1, 0, 0));
  printf("adopt-modal %d\\n", AstryxTabAdoptsStack(1, 2, 0));
  printf("adopt-sibling %d\\n", AstryxTabAdoptsStack(1, 0, 1));
  printf("adopt-two %d\\n", AstryxTabAdoptsStack(2, 0, 0));
  printf("adopt-none %d\\n", AstryxTabAdoptsStack(0, 0, 3));
  printf("defer-shown %d\\n", AstryxTabDefersAdoption(true, true));
  printf("defer-hidden %d\\n", AstryxTabDefersAdoption(true, false));
  printf("defer-swap %d\\n", AstryxTabDefersAdoption(false, true));
  printf("inst-first-build %d\\n", AstryxTabsTabInstalled(true, false, false));
  printf("inst-unasked %d\\n", AstryxTabsTabInstalled(true, true, false));
  printf("inst-selected %d\\n", AstryxTabsTabInstalled(true, true, true));
  printf("inst-other %d\\n", AstryxTabsTabInstalled(false, true, true));
  printf("reuse-unasked %d\\n", AstryxTabsReusesTab(true, false, false));
  printf("reuse-same %d\\n", AstryxTabsReusesTab(true, true, true));
  printf("reuse-changed %d\\n", AstryxTabsReusesTab(true, true, false));
  printf("reuse-role %d\\n", AstryxTabsReusesTab(false, false, true));
  printf("first-other %d\\n", AstryxTabsFirstBuildSelectsFirst(true, true, false));
  printf("first-first %d\\n", AstryxTabsFirstBuildSelectsFirst(true, true, true));
  printf("first-none %d\\n", AstryxTabsFirstBuildSelectsFirst(true, false, false));
  printf("first-rebuild %d\\n", AstryxTabsFirstBuildSelectsFirst(false, true, false));
  double from = 100;
  int d1 = AstryxTabsDragExpands(&from, 150, 8, false);
  printf("drag-down %d\\n", d1);
  printf("drag-down-from %d\\n", (int)from);
  printf("drag-back-small %d\\n", AstryxTabsDragExpands(&from, 145, 8, false));
  printf("drag-back-past %d\\n", AstryxTabsDragExpands(&from, 140, 8, false));
  double up = 100;
  int u1 = AstryxTabsDragExpands(&up, 40, 8, true);
  printf("inv-up %d\\n", u1);
  printf("inv-up-from %d\\n", (int)up);
  printf("inv-back-past %d\\n", AstryxTabsDragExpands(&up, 50, 8, true));
  printf("page-top %d\\n", AstryxTabsShowsBarForPage(true, -116, 116));
  printf("page-top-overscroll %d\\n", AstryxTabsShowsBarForPage(true, -130, 116));
  printf("page-near-top %d\\n", AstryxTabsShowsBarForPage(true, -115.5, 116));
  printf("page-scrolled %d\\n", AstryxTabsShowsBarForPage(true, 640, 116));
  printf("page-none %d\\n", AstryxTabsShowsBarForPage(false, 0, 0));
  printf("env-unspecified %d\\n", (int)AstryxTabPlacementForEnvironment(0));
  printf("env-none %d\\n", (int)AstryxTabPlacementForEnvironment(1));
  printf("env-regular %d\\n", (int)AstryxTabPlacementForEnvironment(2));
  printf("env-inline %d\\n", (int)AstryxTabPlacementForEnvironment(3));
  printf("bar-horizontal %d\\n", AstryxBarIsVertical(393, 83));
  printf("bar-vertical %d\\n", AstryxBarIsVertical(72, 640));
  printf("bar-square %d\\n", AstryxBarIsVertical(80, 80));
  printf("bar-empty %d\\n", AstryxBarIsVertical(0, 0));
  return 0;
}
`;

function run(): Record<string, number> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tabs-decisions-'));
  try {
    const file = path.join(dir, 'decisions.c');
    fs.writeFileSync(
      file,
      `${host}\n${screen}\n${accessory}\n${verticalBar}\n${HARNESS}`,
    );
    const binary = path.join(dir, 'decisions');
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

// AstryxTabTap: select 0, reselect 1, refuse 2. AstryxTabReselect: nothing 0, pop to root 1, prevented 2, scroll to
// top 3. AstryxTabPlacement: unknown 0, expanded 1, inline 2.
describe('iOS tabs host decisions', () => {
  it('the decision blocks are in the native sources', () => {
    expect(host).toBeDefined();
    expect(screen).toBeDefined();
    expect(accessory).toBeDefined();
    expect(verticalBar).toBeDefined();
  });

  (compiler ? it : it.skip)(
    'a bar is vertical only when it is taller than wide (its geometry, never an orientation)',
    () => {
      const r = run();
      expect([
        r['bar-horizontal'],
        r['bar-vertical'],
        r['bar-square'],
        r['bar-empty'],
      ]).toEqual([0, 1, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'a tap selects another tab, re-selects the selected one, and is refused (still reported) for a tab with selection off',
    () => {
      const r = run();
      expect([r['tap-other'], r['tap-selected'], r['tap-refused']]).toEqual([
        0, 1, 2,
      ]);
      // The selected tab (selected by the router) re-selects even with selection off.
      expect(r['tap-selected-refused']).toBe(1);
    },
  );

  (compiler ? it : it.skip)(
    'a re-select pops a deep stack to its root unless a route guards removal, scrolls a root to the top, and does nothing under none',
    () => {
      const r = run();
      expect([r['re-deep'], r['re-deep-guarded'], r['re-deep-moving']]).toEqual(
        [1, 2, 0],
      );
      expect([r['re-root'], r['re-root-guarded'], r['re-nostack']]).toEqual([
        3, 3, 3,
      ]);
      expect([r['re-none-deep'], r['re-none-root']]).toEqual([0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    "applies the router's selection only when asked, mounted and not already shown",
    () => {
      const r = run();
      expect([
        r['sel-asked'],
        r['sel-unasked'],
        r['sel-unmounted'],
        r['sel-already'],
      ]).toEqual([1, 0, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'maps a long-pressed button to its tab by position only when the counts agree',
    () => {
      const r = run();
      expect([
        r['btn-ltr'],
        r['btn-rtl'],
        r['btn-mismatch'],
        r['btn-missing'],
      ]).toEqual([1, 3, -1, -1]);
    },
  );

  (compiler ? it : it.skip)(
    "adopts the stack only when it is the screen's one child beside presentation hosts",
    () => {
      const r = run();
      expect([
        r['adopt-one'],
        r['adopt-modal'],
        r['adopt-sibling'],
        r['adopt-two'],
        r['adopt-none'],
      ]).toEqual([1, 1, 0, 0, 0]);
      // A stack arriving in the selected, installed tab waits (replacing a selected UITab can blank it); hidden or a stack swap: at once.
      expect([r['defer-shown'], r['defer-hidden'], r['defer-swap']]).toEqual([
        1, 0, 0,
      ]);
      // "Installed" = selected + a tab UIKit already asked for its controller: the first build (no tab, or not asked yet)
      // adopts a stack directly; a lazily opened selected tab (asked) defers.
      expect([
        r['inst-first-build'],
        r['inst-unasked'],
        r['inst-selected'],
        r['inst-other'],
      ]).toEqual([0, 0, 1, 0]);
      // A tab is kept while UIKit has not asked (the provider hands out the current controller) or got the same one.
      expect([
        r['reuse-unasked'],
        r['reuse-same'],
        r['reuse-changed'],
        r['reuse-role'],
      ]).toEqual([1, 1, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'the first build puts a wanted tab other than the first in alone first (UIKit switches once)',
    () => {
      const r = run();
      // Only the first build (no tabs yet) with a wanted tab that is not the first; a rebuild keeps its selection.
      expect([
        r['first-other'],
        r['first-first'],
        r['first-none'],
        r['first-rebuild'],
      ]).toEqual([1, 0, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'expands the bar on a drag back past the slop from the furthest minimizing offset (inverted for onScrollUp)',
    () => {
      const r = run();
      // Further down: no expansion, the furthest offset moves with it.
      expect([r['drag-down'], r['drag-down-from']]).toEqual([0, 150]);
      expect([r['drag-back-small'], r['drag-back-past']]).toEqual([0, 1]);
      expect([r['inv-up'], r['inv-up-from']]).toEqual([0, 40]);
      expect(r['inv-back-past']).toBe(1);
    },
  );

  (compiler ? it : it.skip)(
    'shows the whole bar for a page shown again or given a new scroll view at its top, and keeps it as it is for a scrolled one',
    () => {
      const r = run();
      // A feed switch hands the screen's scroll target to another list: at its top (within 1 pt, a pull past it
      // included) the bar expands; scrolled, it stays minimized; no scroll view, nothing.
      expect([
        r['page-top'],
        r['page-top-overscroll'],
        r['page-near-top'],
      ]).toEqual([1, 1, 1]);
      expect([r['page-scrolled'], r['page-none']]).toEqual([0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'reads the accessory placement from the tab accessory environment',
    () => {
      const r = run();
      expect([
        r['env-unspecified'],
        r['env-none'],
        r['env-regular'],
        r['env-inline'],
      ]).toEqual([0, 0, 1, 2]);
    },
  );
});
