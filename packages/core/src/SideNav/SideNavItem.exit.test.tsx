// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavItem.exit.test.tsx
 * @input SideNav with a collapsible rail and a nested group, with the shared
 *   reveal's exit held open
 * @output Tests that a group's exit cut short by the rail collapsing does not
 *   leave the group showing its rows when the rail opens again
 * @position Separate from SideNav.test.tsx because it replaces the shared
 *   motion's exit with one that never finishes
 */

import {render} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {SideNav} from './SideNav';
import {SideNavItem} from './SideNavItem';

vi.mock('../motion/animatedLayout', async importOriginal => {
  const original =
    await importOriginal<typeof import('../motion/animatedLayout')>();
  return {
    ...original,
    // Every change counts as measured, and an exit is held until the region
    // goes away, as in a browser mid-exit.
    reportLayoutChange: () => ({measureBefore: () => {}, animate: () => true}),
    playLayoutChange: () => {},
    holdLayoutExit: () => true,
  };
});

function Nav({
  isRailCollapsed,
  isGroupCollapsed,
}: {
  isRailCollapsed: boolean;
  isGroupCollapsed: boolean;
}) {
  return (
    <SideNav collapsible={{isCollapsed: isRailCollapsed, hasButton: false}}>
      <SideNavItem
        label="Settings"
        collapsible={{isCollapsed: isGroupCollapsed}}>
        <SideNavItem label="General" href="/settings/general" />
      </SideNavItem>
    </SideNav>
  );
}

function groupDisplay(): string | null {
  const group = document.querySelector<HTMLElement>(
    '[role="group"][aria-labelledby]',
  );
  return group == null ? null : getComputedStyle(group).display;
}

describe('SideNavItem group exit', () => {
  it('keeps a group hidden when the rail collapses during its exit and opens again', () => {
    const {rerender} = render(
      <Nav isRailCollapsed={false} isGroupCollapsed={false} />,
    );
    // The close starts an exit that stays held.
    rerender(<Nav isRailCollapsed={false} isGroupCollapsed />);
    expect(groupDisplay()).not.toBe('none');
    // The rail collapses mid-exit, so the group is removed.
    rerender(<Nav isRailCollapsed isGroupCollapsed />);
    expect(groupDisplay()).toBeNull();
    rerender(<Nav isRailCollapsed={false} isGroupCollapsed />);
    expect(groupDisplay()).toBe('none');
  });
});
