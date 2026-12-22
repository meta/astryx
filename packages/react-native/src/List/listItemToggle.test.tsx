// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ListItem `toggle` (library addition): a switch row. One switch element to screen readers on both platforms; iOS flips
 * only from the switch (Settings: the row body is inert), Android from the whole row (Material).
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {Item} from '../Item/Item';
import {Switch} from '../Switch/Switch';
import {List} from './List';
import {ListItem} from './ListItem';
import {useAstryx, type Astryx} from '../theme/useAstryx';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function onPlatform<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function row(
  isOn: boolean,
  onChange: (next: boolean) => void,
  extra: Partial<React.ComponentProps<typeof ListItem>> = {},
) {
  return renderWithTheme(
    <List variant="insetGrouped" hasDividers density="table">
      <ListItem
        id="wifi"
        label="Wi-Fi"
        description="Joins known networks"
        toggle={{isOn, onChange}}
        {...extra}
      />
    </List>,
  );
}

/** The one accessible element: the host View with role switch. */
const hiddenInside = (node: ReactTestInstance): boolean => {
  for (let at = node.parent; at; at = at.parent) {
    if (at.props.importantForAccessibility === 'no-hide-descendants') {
      return true;
    }
  }
  return false;
};
/** The switch elements a screen reader reaches (the inner Switch is hidden inside the row's element). */
const switchElement = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      isHost(node) &&
      node.props.accessible === true &&
      node.props.accessibilityRole === 'switch' &&
      !hiddenInside(node),
  );

describe('ListItem toggle (library addition)', () => {
  for (const os of ['ios', 'android'] as const) {
    it(`${os}: one switch element (role switch, checked, named by the label, hinted by the description); activating it flips it; the Switch and the row's own text are hidden inside it`, () => {
      onPlatform(os, () => {
        const onChange = jest.fn();
        const tree = row(true, onChange);
        const elements = switchElement(findByTestID(tree.root, 'wifi'));
        expect(elements).toHaveLength(1);
        const element = elements[0]!;
        expect(element.props).toMatchObject({
          accessibilityLabel: 'Wi-Fi',
          accessibilityHint: 'Joins known networks',
          accessibilityState: {checked: true, disabled: false},
        });
        const inner = element.findAll(
          node =>
            isHost(node) &&
            node.props.importantForAccessibility === 'no-hide-descendants',
        )[0]!;
        expect(inner.props.accessibilityElementsHidden).toBe(true);
        act(() =>
          element.props.onAccessibilityAction({
            nativeEvent: {actionName: 'activate'},
          }),
        );
        expect(onChange).toHaveBeenCalledWith(false);
        // VoiceOver's double-tap (iOS's accessibilityActivate reaches only onAccessibilityTap) flips it the same way.
        onChange.mockClear();
        act(() => element.props.onAccessibilityTap());
        expect(onChange).toHaveBeenCalledWith(false);
        // The switch itself flips it on both platforms.
        onChange.mockClear();
        act(() => element.findByType(Switch).props.onChange(false));
        expect(onChange).toHaveBeenCalledWith(false);
      });
    });
  }

  it('iOS: the row body is inert (only the switch flips it, as Settings)', () => {
    onPlatform('ios', () => {
      const tree = row(false, jest.fn());
      expect(
        findByTestID(tree.root, 'wifi').findByType(Item).props.onClick,
      ).toBeUndefined();
    });
  });

  it('Android: the whole row flips it (Material)', () => {
    onPlatform('android', () => {
      const onChange = jest.fn();
      const tree = row(false, onChange);
      const item = findByTestID(tree.root, 'wifi').findByType(Item);
      act(() => item.props.onClick());
      expect(onChange).toHaveBeenCalledWith(true);
    });
  });

  it('disabled: nothing flips it (activate, row, switch disabled) and the element says so', () => {
    for (const os of ['ios', 'android'] as const) {
      onPlatform(os, () => {
        const onChange = jest.fn();
        const tree = row(false, onChange, {isDisabled: true});
        const element = switchElement(findByTestID(tree.root, 'wifi'))[0]!;
        expect(element.props.accessibilityState).toMatchObject({
          disabled: true,
        });
        act(() =>
          element.props.onAccessibilityAction({
            nativeEvent: {actionName: 'activate'},
          }),
        );
        act(() => element.props.onAccessibilityTap());
        expect(
          findByTestID(tree.root, 'wifi').findByType(Item).props.onClick,
        ).toBeUndefined();
        expect(element.findByType(Switch).props.isDisabled).toBe(true);
        expect(onChange).not.toHaveBeenCalled();
      });
    }
  });

  it('keeps the List divider and the table density (an insetGrouped Settings row)', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <List variant="insetGrouped" hasDividers density="table">
          <ListItem
            id="a"
            label="Wi-Fi"
            toggle={{isOn: true, onChange: () => undefined}}
          />
          <ListItem
            id="b"
            label="Bluetooth"
            toggle={{isOn: false, onChange: () => undefined}}
          />
        </List>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    for (const id of ['a', 'b']) {
      expect(findByTestID(tree.root, id).findByType(Item).props.density).toBe(
        'table',
      );
    }
    // auto (insetGrouped's default): the first row draws its own bottom line, the last none.
    const hairlines = (id: string) =>
      findByTestID(tree.root, id).findAll(
        node =>
          isHost(node) &&
          (node.type as unknown) === 'View' &&
          (StyleSheet.flatten(node.props.style) ?? {}).height ===
            a!.tokens.size.borderWidth,
      );
    expect(hairlines('a')).toHaveLength(1);
    expect(hairlines('b')).toHaveLength(0);
  });
  it('passes labelWeight and isSelected to the row; warns once in development about props a toggle row ignores', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      // A prop set no other test uses: the once-per-set memory is module-level (per Jest worker).
      const tree = row(true, jest.fn(), {
        labelWeight: 'semibold',
        isSelected: true,
        endContent: 'x',
        onClick: () => undefined,
        onLongPress: () => undefined,
      });
      const item = findByTestID(tree.root, 'wifi').findByType(Item);
      expect(item.props).toMatchObject({
        labelWeight: 'semibold',
        isSelected: true,
      });
      expect(item.props.endContent).not.toBe('x');
      row(true, jest.fn(), {
        endContent: 'x',
        onClick: () => undefined,
        onLongPress: () => undefined,
      });
      const messages = warn.mock.calls
        .map(call => String(call[0]))
        .filter(text => text.includes('toggle row ignores'));
      expect(messages).toEqual([
        'ListItem: a toggle row ignores endContent, onClick, onLongPress (the switch is its end content and its only action).',
      ]);
    } finally {
      warn.mockRestore();
    }
  });
});
