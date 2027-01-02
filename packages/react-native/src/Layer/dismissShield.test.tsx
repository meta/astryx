// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Outside-tap dismissal is swallowed (docs/research/hig/rules.md R13; audit row 5): while a library surface that closes
 * on an outside tap is open — Popover, DropdownMenu, ContextMenu, HoverCard, a tap-opened Tooltip, a Selector's option
 * list — the LayerProvider lays a dismiss shield over the app, under the layers. The dismissing touch lands on it, is
 * claimed there (so the button, row or scroll view under the finger never gets it), and closes the surface; the shield
 * goes when the surface closes.
 * The test renderer has no hit-testing: "the touch lands on the shield" is asserted as structure (the shield fills the
 * layer host, takes touches, and is drawn above the app content: a later sibling branch) plus what the shield does with
 * the touch in the responder model (test/responder.ts). Not device evidence.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {ContextMenu} from '../ContextMenu/ContextMenu';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {HoverCard} from '../HoverCard/HoverCard';
import {Item} from '../Item/Item';
import {LONG_PRESS_MS} from '../platform/constants';
import {Popover} from '../Popover/Popover';
import {Selector} from '../Selector/Selector';
import {Tooltip} from '../Tooltip/Tooltip';
import {LayerProvider} from './LayerProvider';

const SHIELD = 'astryx-layer-dismiss-shield';
/** The last open state an overlay reported through onOpenChange. */
let reported: boolean | null = null;
const onOpenChange = (open: boolean) => {
  reported = open;
};
beforeEach(() => {
  reported = null;
});

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  for (const tree of mounted.splice(0)) {
    act(() => tree.unmount());
  }
});

/** The overlay beside a Button the dismissing tap would land on without the shield. */
function mount(
  overlay: React.ReactElement,
  under: jest.Mock,
): ReactTestRenderer {
  const tree = renderWithTheme(
    <LayerProvider id="layers">
      <View>
        {overlay}
        <Button id="under" label="Underneath" onClick={under} />
      </View>
    </LayerProvider>,
  );
  mounted.push(tree);
  return tree;
}

function touchEnds(node: ReactTestInstance) {
  act(() =>
    node.props.onTouchStart({
      nativeEvent: {pageX: 5, pageY: 5, touches: [{}], timestamp: 1},
    }),
  );
  if (
    typeof node.props.onResponderGrant === 'function' &&
    typeof node.props.onStartShouldSetResponder === 'function'
  ) {
    act(() => node.props.onResponderGrant());
  }
  act(() => node.props.onTouchEnd({nativeEvent: {touches: []}}));
}

/** Whether `top` is drawn above `below`: below their lowest common ancestor, top's branch is a later sibling. */
function drawnAbove(top: ReactTestInstance, below: ReactTestInstance): boolean {
  const chain = (node: ReactTestInstance) => {
    const out: ReactTestInstance[] = [];
    for (
      let current: ReactTestInstance | null = node;
      current;
      current = current.parent
    ) {
      out.unshift(current);
    }
    return out;
  };
  const a = chain(top);
  const b = chain(below);
  let depth = 0;
  while (a[depth] && a[depth] === b[depth]) {
    depth++;
  }
  const parent = a[depth - 1]!;
  const kids = parent.children.filter(
    (child): child is ReactTestInstance => typeof child !== 'string',
  );
  return kids.indexOf(a[depth]!) > kids.indexOf(b[depth]!);
}

interface Overlay {
  render(): React.ReactElement;
  open(tree: ReactTestRenderer): void;
  isOpen(tree: ReactTestRenderer): boolean;
}

const OVERLAYS: ReadonlyArray<[string, Overlay]> = [
  [
    'Popover',
    {
      render: () => (
        <Popover
          id="p"
          label="Recent files"
          content={<Text>Inside</Text>}
          onOpenChange={onOpenChange}>
          <Button label="Recent" variant="secondary" />
        </Popover>
      ),
      open: tree => touchEnds(findByTestID(tree.root, 'p')),
      isOpen: () => reported === true,
    },
  ],
  [
    'DropdownMenu',
    {
      render: () => (
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={[{label: 'Copy'}]}
        />
      ),
      open: tree => press(findByTestID(tree.root, 'm')),
      isOpen: tree =>
        findByTestID(tree.root, 'm').props.accessibilityState?.expanded ===
        true,
    },
  ],
  [
    'ContextMenu',
    {
      render: () => (
        <ContextMenu id="cm" items={[{label: 'Copy'}]}>
          <Item id="row" label="Row" onClick={() => undefined} />
        </ContextMenu>
      ),
      open: tree => {
        const touch = finger(
          pressHostOf(findByTestID(tree.root, 'row')),
          10,
          10,
        );
        act(() => {
          jest.advanceTimersByTime(LONG_PRESS_MS);
        });
        touch.release();
      },
      isOpen: tree =>
        queryByTestID(tree.root, 'cm-menu-surface') !== null ||
        queryByTestID(tree.root, 'cm-menu') !== null,
    },
  ],
  [
    'HoverCard (tap-opened)',
    {
      render: () => (
        <HoverCard
          id="h"
          content={<Text>Details</Text>}
          onOpenChange={onOpenChange}>
          Edited today
        </HoverCard>
      ),
      open: tree => touchEnds(findByTestID(tree.root, 'h')),
      isOpen: () => reported === true,
    },
  ],
  [
    'Tooltip (tap-opened)',
    {
      render: () => (
        <Tooltip
          id="tip"
          content="Saved two minutes ago"
          touchTrigger="always"
          onOpenChange={onOpenChange}>
          <Text>Saved</Text>
        </Tooltip>
      ),
      open: tree => touchEnds(findByTestID(tree.root, 'tip')),
      isOpen: () => reported === true,
    },
  ],
  [
    'Selector option list (combobox)',
    {
      render: () => (
        <Selector
          id="f"
          label="Fruit"
          options={[
            {value: 'apple', label: 'Apple'},
            {value: 'orange', label: 'Orange'},
          ]}
          value="apple"
          onChange={() => undefined}
        />
      ),
      open: tree => press(findByTestID(tree.root, 'f')),
      isOpen: tree =>
        findByTestID(tree.root, 'f').props.accessibilityState?.expanded ===
        true,
    },
  ],
];

describe.each(OVERLAYS)(
  '%s: the tap that dismisses it is consumed',
  (_name, overlay) => {
    it('while open, a shield fills the layer host above the app, takes touches and claims the start', () => {
      const under = jest.fn();
      const tree = mount(overlay.render(), under);
      expect(queryByTestID(tree.root, SHIELD)).toBeNull();
      overlay.open(tree);
      expect(overlay.isOpen(tree)).toBe(true);
      const shield = findByTestID(tree.root, SHIELD);
      expect(flattenedStyle(shield)).toMatchObject({
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
      });
      expect(shield.props.pointerEvents).toBeUndefined();
      expect(
        shield.parent?.props.testID ?? shield.parent?.parent?.props.testID,
      ).toBeDefined();
      expect(
        drawnAbove(shield, pressHostOf(findByTestID(tree.root, 'under'))),
      ).toBe(true);
      expect(shield.props.onStartShouldSetResponder()).toBe(true);
      expect(shield.props.onResponderTerminationRequest()).toBe(false);
    });

    it('the dismissing tap closes it, reaches nothing underneath, and the shield goes', () => {
      const under = jest.fn();
      const tree = mount(overlay.render(), under);
      overlay.open(tree);
      const shield = findByTestID(tree.root, SHIELD);
      const touch = finger(shield, 200, 300);
      expect(touch.responder()).toBe(shield);
      // Closed at the touch start; the shield stays for the rest of that touch, so its moves and release go nowhere.
      expect(overlay.isOpen(tree)).toBe(false);
      expect(findByTestID(tree.root, SHIELD)).toBe(shield);
      touch.move(205, 300).release();
      expect(queryByTestID(tree.root, SHIELD)).toBeNull();
      expect(under).not.toHaveBeenCalled();
    });

    it('after it closed, the next tap reaches the button underneath again', () => {
      const under = jest.fn();
      const tree = mount(overlay.render(), under);
      overlay.open(tree);
      finger(findByTestID(tree.root, SHIELD), 200, 300).release();
      act(() => {
        jest.advanceTimersByTime(300);
      });
      finger(pressHostOf(findByTestID(tree.root, 'under')), 10, 10).release();
      expect(under).toHaveBeenCalledTimes(1);
    });
  },
);

describe('no shield where nothing closes on an outside tap', () => {
  it('a Popover with hasLightDismiss={false} lays no shield', () => {
    const tree = mount(
      <Popover
        id="p"
        label="Recent files"
        content={<Text>Inside</Text>}
        hasLightDismiss={false}>
        <Button label="Recent" variant="secondary" />
      </Popover>,
      jest.fn(),
    );
    touchEnds(findByTestID(tree.root, 'p'));
    expect(queryByTestID(tree.root, SHIELD)).toBeNull();
  });

  it('nothing open: no shield', () => {
    const tree = mount(<Text>Plain</Text>, jest.fn());
    expect(queryByTestID(tree.root, SHIELD)).toBeNull();
  });
});
