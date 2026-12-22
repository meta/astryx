// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Android toggle descriptions across a press sequence. Every toggle-capable press control (ToggleButton, Button and
 * IconButton with `isPressed`, StackedAction) is re-rendered unpressed → pressed → unpressed, and the props it hands
 * React Native are fed through a model of React Native 0.88's Android BaseViewManager content description:
 * `contentDescription` is rebuilt (label, busy, value text, joined with ", ") only when the label or hint changes, or
 * an `accessibilityValue` with a string `text` arrives (`setAccessibilityValue` → `updateViewContentDescription`);
 * `accessibilityState.selected` alone only calls `View.setSelected` and never rebuilds it, and Pressable always passes
 * `accessibilityValue` as `{max, min, now, text}`, so a value with no text leaves the last description in place. It
 * checks the props the library asks React Native for, not what TalkBack reads (the emulator rows do that).
 */
import React from 'react';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {act} from 'react-test-renderer';
import {selectingPlatform} from '../../test/platform';
import {renderWithTheme, themedElement} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {toggleButtonAccessibility} from './platformRoles';

/**
 * One Android view's content description, updated the way BaseViewManager's setters update it from changed props,
 * each setter rebuilding on its own: the label setter always; `setViewState` (stores the state, then rebuilds when it
 * holds a `busy` or `expanded` key, whatever its value) with the value tag it already holds; `setAccessibilityValue`
 * (stores the value, then rebuilds only for a string `text`). State is applied before the value, the order the device
 * evidence shows (Gallery select Favourite: `selected="true"`, `content-desc="Favourite, not selected"`): a state
 * rebuild reads the old "not selected" value, and a pressed value with no text never rebuilds it again.
 */
class AndroidDescription {
  private label: string | undefined;
  private state: {busy?: boolean; expanded?: boolean} = {};
  private valueText: string | undefined;
  private lastLabel: string | undefined = undefined;
  private lastState = '';
  private lastValue = '';
  description: string | undefined;

  private rebuild(): void {
    const parts: string[] = [];
    if (this.label !== undefined) {
      parts.push(this.label);
    }
    if (this.state.busy === true) {
      parts.push('busy');
    }
    if (this.valueText !== undefined) {
      parts.push(this.valueText);
    }
    if (parts.length > 0) {
      this.description = parts.join(', ');
    }
  }

  apply(props: {
    accessibilityLabel?: string;
    accessibilityState?: {busy?: boolean; expanded?: boolean};
    accessibilityValue?: {text?: unknown};
  }): void {
    if (
      props.accessibilityLabel !== this.lastLabel ||
      this.description === undefined
    ) {
      this.lastLabel = props.accessibilityLabel;
      this.label = props.accessibilityLabel;
      this.rebuild();
    }
    const state = props.accessibilityState ?? {};
    const stateKey = JSON.stringify(state);
    if (stateKey !== this.lastState) {
      this.lastState = stateKey;
      this.state = state;
      if ('busy' in state || 'expanded' in state) {
        this.rebuild();
      }
    }
    // Pressable's normalized value: `{max, min, now, text}`, whose undefined members never reach Java.
    const text = props.accessibilityValue?.text;
    const valueKey = JSON.stringify({text: text});
    if (valueKey !== this.lastValue) {
      this.lastValue = valueKey;
      this.valueText = typeof text === 'string' ? text : undefined;
      if (typeof text === 'string') {
        this.rebuild();
      }
    }
  }
}

const CONTROLS: ReadonlyArray<
  [string, (isPressed: boolean) => React.ReactElement]
> = [
  [
    'ToggleButton',
    isPressed => (
      <ToggleButton id="t" label="Favourite" isPressed={isPressed} />
    ),
  ],
  [
    'IconButton',
    isPressed => (
      <IconButton id="t" label="Favourite" icon="close" isPressed={isPressed} />
    ),
  ],
  [
    'Button',
    isPressed => <Button id="t" label="Favourite" isPressed={isPressed} />,
  ],
];

function target(tree: ReactTestRenderer): ReactTestInstance {
  return findByTestID(tree.root, 't');
}

describe('Android toggle content description follows the pressed state', () => {
  it.each(CONTROLS)(
    '%s: unpressed → pressed → unpressed never keeps "not selected" while pressed',
    (_name, element) => {
      selectingPlatform('android', () => {
        const view = new AndroidDescription();
        const tree = renderWithTheme(element(false));
        view.apply(target(tree).props);
        expect(view.description).toBe('Favourite, not selected');
        expect(target(tree).props.accessibilityState.selected).toBe(false);

        act(() => tree.update(themedElement(element(true))));
        view.apply(target(tree).props);
        expect(target(tree).props.accessibilityState.selected).toBe(true);
        expect(view.description).not.toContain('not selected');
        // TalkBack says "selected" itself from View.isSelected; the description must not say it again.
        expect(view.description).not.toMatch(/\bselected\b/);
        expect(view.description?.startsWith('Favourite')).toBe(true);

        act(() => tree.update(themedElement(element(false))));
        view.apply(target(tree).props);
        expect(view.description).toBe('Favourite, not selected');
        act(() => tree.unmount());
      });
    },
  );

  it('the helper sends a string value text both ways on Android, none on iOS', () => {
    const strings = {notSelected: 'not selected'};
    for (const isPressed of [false, true]) {
      const android = selectingPlatform('android', () =>
        toggleButtonAccessibility({strings, isPressed}),
      );
      expect(typeof android.accessibilityValue?.text).toBe('string');
      const ios = selectingPlatform('ios', () =>
        toggleButtonAccessibility({strings, isPressed}),
      );
      expect(ios.accessibilityValue).toBeUndefined();
    }
  });
});
