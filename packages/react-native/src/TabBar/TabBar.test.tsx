// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabBar with its children: each TabBarItem draws its label, a press on another tab reports its value through
 * `onChange`, and a press on the selected tab reports `onReselect`.
 */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {findByText, press} from '../../test/tree';
import {InsetsProvider} from '../platform/insets';
import {TabBar, TabBarItem} from './TabBar';

const INSETS = {top: 59, right: 0, bottom: 34, left: 0};

function pressable(tree: ReturnType<typeof renderWithTheme>, label: string) {
  let node = findByText(tree.root, label);
  while (node.parent && typeof node.props.onPress !== 'function') {
    node = node.parent;
  }
  return node;
}

describe('TabBar', () => {
  it('draws each tab, reports a change, and reports a press on the selected tab as a reselect', () => {
    const onChange = jest.fn();
    const onReselect = jest.fn();
    const tree = renderWithTheme(
      <InsetsProvider insets={INSETS}>
        <TabBar
          id="bar"
          label="Tabs"
          value="home"
          onChange={onChange}
          onReselect={onReselect}>
          <TabBarItem value="home" label="Home" icon="home" />
          <TabBarItem value="library" label="Library" icon="grid" />
        </TabBar>
      </InsetsProvider>,
    );
    expect(findByText(tree.root, 'Home')).toBeTruthy();
    press(pressable(tree, 'Library'));
    expect(onChange).toHaveBeenCalledWith('library');
    press(pressable(tree, 'Home'));
    expect(onReselect).toHaveBeenCalledWith('home');
  });
});
