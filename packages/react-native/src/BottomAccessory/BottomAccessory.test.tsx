// Copyright (c) Meta Platforms, Inc. and affiliates.

/** BottomAccessory: its placement (expanded or inline) and its press. Render-model facts. */
import React from 'react';
import {Text} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {
  BottomAccessory,
  BottomAccessoryPlacementContext,
  useBottomAccessoryPlacement,
} from './BottomAccessory';
import {examples as accessoryExamples} from './BottomAccessory.examples';

describe('BottomAccessory', () => {
  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(accessoryExamples).length).toBe(
      4 * storyCount(accessoryExamples),
    );
  });

  it('reads its placement (expanded by default, inline inside the minimized bar); presses as a button named by label', () => {
    const seen: string[] = [];
    function Content() {
      seen.push(useBottomAccessoryPlacement());
      return <Text>Morning Mix</Text>;
    }
    const onPress = jest.fn();
    const tree = renderWithTheme(
      <>
        <BottomAccessory
          id="a"
          label="Now playing, Morning Mix"
          onClick={onPress}>
          <Content />
        </BottomAccessory>
        <BottomAccessoryPlacementContext.Provider value="inline">
          <BottomAccessory id="b">
            <Content />
          </BottomAccessory>
        </BottomAccessoryPlacementContext.Provider>
      </>,
    );
    expect(seen.slice(0, 2)).toEqual(['expanded', 'inline']);
    const button = findByTestID(tree.root, 'a-press');
    expect(button.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Now playing, Morning Mix',
    });
    press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'b-press')).toBeNull();
  });

  it('a press without a label warns once in development (an unnamed button)', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <BottomAccessory id="c" onClick={() => undefined}>
        <Text>Morning Mix</Text>
      </BottomAccessory>,
    );
    expect(
      warn.mock.calls.some(call => String(call[0]).includes('no `label`')),
    ).toBe(true);
    warn.mockRestore();
  });
});
