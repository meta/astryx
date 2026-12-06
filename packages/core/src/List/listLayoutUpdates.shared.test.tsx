// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file listLayoutUpdates.shared.test.tsx
 * @input Two loads of listLayoutUpdates, as the package's List and a swizzled
 *   ListItem (or the reverse) each carry one
 * @output Proves a row reported by one load's List reads as reported in the
 *   other load, a leaving row's kept presentation lands where every load
 *   reads it, and a List given an older copy's handle, with no row tracker,
 *   does not throw
 * @position Shared-state tests for listLayoutUpdates.ts (spec:AST-110 FR3)
 */

import {act, renderHook} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

/** One load of the module, as the package or a copy has. */
async function load() {
  vi.resetModules();
  return import('./listLayoutUpdates');
}

afterEach(async () => {
  (await import('../utils/sharedRealm')).resetSharedStateForTest('list/');
  vi.resetModules();
});

describe('List layout state shared by the package and a swizzled copy', () => {
  it("reads a row the other load's List reported", async () => {
    const pkg = await load();
    const copy = await load();
    const {useAnimatedLayout} = await import('../hooks/useAnimatedLayout');
    const list = document.createElement('ul');
    const row = document.createElement('li');
    list.append(row);
    document.body.append(list);
    const listRef = {current: list};
    const {result} = renderHook(() =>
      pkg.useListLayoutUpdates(
        listRef,
        useAnimatedLayout({containerRef: listRef}),
      ),
    );
    // The List measures before a commit; a leaving ListItem then asks
    // whether its row was reported.
    act(() => {
      result.current();
    });
    expect(copy.isReportedRow(row)).toBe(true);
    list.remove();
  });

  it("keeps a leaving row's presentation where every load reads it", async () => {
    const copy = await load();
    const {sharedWeakMap} = await import('../utils/sharedRealm');
    const row = document.createElement('li');
    row.style.transform = 'translateX(40px)';
    Object.assign(row, {getAnimations: () => []});
    document.body.append(row);
    copy.keepPresentation(row);
    // The package's List writes the record back as the row exits.
    expect(
      sharedWeakMap<HTMLElement, unknown>(
        'list/list-layout-updates/kept-styles',
        1,
      ).get(row),
    ).toBeDefined();
    row.remove();
  });
  it("leaves the rows of a List given an older copy's handle to change at once", async () => {
    const pkg = await load();
    const motion = await import('../motion/animatedLayout');
    const list = document.createElement('ul');
    const row = document.createElement('li');
    list.append(row);
    document.body.append(list);
    const listRef = {current: list};
    // An older copy's handle carries the layout calls but no row tracker.
    const olderHandle = motion.createAnimatedLayout(() => list, {
      reportLayoutChange: motion.reportLayoutChange,
      playLayoutChange: motion.playLayoutChange,
      holdLayoutExit: motion.holdLayoutExit,
      landLayoutGlideSideways: motion.landLayoutGlideSideways,
    } as unknown as Parameters<typeof motion.createAnimatedLayout>[1]);
    const {result, rerender} = renderHook(() =>
      pkg.useListLayoutUpdates(listRef, olderHandle),
    );
    expect(() => {
      act(() => {
        result.current();
      });
      rerender();
    }).not.toThrow();
    expect(pkg.isReportedRow(row)).toBe(false);
    list.remove();
  });
});
