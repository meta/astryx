// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `largeTitleCollapses` (the composed header's in-row large title, StackScreen revision 17): whether the router should
 * expect the native large title to collapse into the bar row (52 pt of bar travel for sticky headers and the drawn search
 * row). A pure function of the options, the route's place in the stack and the host's revision — not what a device draws.
 */
import {largeTitleCollapses} from './hostProps';
import type {StackHeaderInternalOptions, StackOptions} from './options';

const large: StackOptions = {headerLargeTitleEnabled: true};
const inRow: StackOptions & StackHeaderInternalOptions = {
  headerLargeTitleEnabled: true,
  headerLargeTitleInRow: true,
};
const run = (
  options: StackOptions,
  {root = true, revision = 17 as number | null, ios = true, major = 26} = {},
) => largeTitleCollapses(options, 'system', root, revision, ios, major);

describe('largeTitleCollapses', () => {
  it('no large title, a hidden header or the drawn header: nothing collapses', () => {
    expect(run({})).toBe(false);
    expect(run({...large, headerShown: false})).toBe(false);
    expect(largeTitleCollapses(large, 'drawn', true, 17, true, 26)).toBe(false);
  });

  it('a large title under the row (the default) collapses', () => {
    expect(run(large)).toBe(true);
  });

  it('a large title in the row does not, unless a back button makes UIKit show it below', () => {
    expect(run(inRow)).toBe(false);
    expect(run({...inRow, headerRightItems: [{label: 'Edit'}]})).toBe(false);
    expect(run(inRow, {root: false})).toBe(true);
    expect(run({...inRow, headerBackVisible: false}, {root: false})).toBe(
      false,
    );
  });

  it('an older host and iOS 15–16 lay it out under the row (collapsing)', () => {
    expect(run(inRow, {revision: 16})).toBe(true);
    expect(run(inRow, {revision: null})).toBe(true);
    expect(run(inRow, {major: 16})).toBe(true);
  });

  it('Android (revision 17) keeps it in the small bar row, back arrow or not; a revision-12 Android host collapses it', () => {
    expect(run(inRow, {ios: false})).toBe(false);
    expect(run(inRow, {ios: false, root: false})).toBe(false);
    expect(run(inRow, {ios: false, revision: 12})).toBe(true);
  });
});
