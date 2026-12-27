// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every library-owned scroll container lets a tap on a control act while the keyboard is up
 * (`keyboardShouldPersistTaps="handled"`, internal/keyboardTaps.ts), so a Button below a text field fires on the first
 * tap, not the second (React Native's default `never` spends it dismissing the keyboard). With `handled`, a tap that no
 * control takes still dismisses the keyboard, as UIKit does. Asserted on each container's host scroll view; the
 * keyboard itself has no Jest stand-in.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {Text} from '../../Text/Text';
import {Button} from '../../Button/Button';
import {LayoutContent} from '../../Layout/LayoutContent';
import {LayoutPanel} from '../../Layout/LayoutPanel';
import {AppShell} from '../../AppShell/AppShell';
import {ScrollableArea} from '../../ScrollableArea/ScrollableArea';
import {StackItem} from '../../Stack/StackItem';
import {SideNav} from '../../SideNav/SideNav';
import {Drawer} from '../../Drawer/Drawer';
import {ListGroupedPage} from '../../List/groupedListMetrics';

function scrollViews(root: ReactTestInstance): ReactTestInstance[] {
  return root.findAll(node => (node.type as unknown) === 'RCTScrollView');
}

const body = (
  <>
    <Text>Field above</Text>
    <Button label="Save" onClick={() => undefined} />
  </>
);

describe('library scroll containers keep taps while the keyboard is up', () => {
  it.each([
    ['LayoutContent', <LayoutContent key="c">{body}</LayoutContent>],
    ['LayoutPanel', <LayoutPanel key="p">{body}</LayoutPanel>],
    ['AppShell (fill)', <AppShell key="a">{body}</AppShell>],
    [
      'AppShell (auto)',
      <AppShell key="b" height="auto">
        {body}
      </AppShell>,
    ],
    [
      'ScrollableArea',
      <ScrollableArea key="s" label="Area">
        {body}
      </ScrollableArea>,
    ],
    [
      'StackItem (scrollable)',
      <StackItem key="i" isScrollable>
        {body}
      </StackItem>,
    ],
    ['SideNav', <SideNav key="n">{body}</SideNav>],
    [
      'Drawer',
      <Drawer key="d" label="Details" isOpen onOpenChange={() => undefined}>
        {body}
      </Drawer>,
    ],
    ['ListGroupedPage', <ListGroupedPage key="g">{body}</ListGroupedPage>],
  ] as const)(
    '%s: keyboardShouldPersistTaps="handled" on its scroll view',
    (_name, element) => {
      const tree = renderWithTheme(element);
      const views = scrollViews(tree.root);
      expect(views.length).toBeGreaterThan(0);
      for (const view of views) {
        expect(view.props.keyboardShouldPersistTaps).toBe('handled');
      }
    },
  );
});
