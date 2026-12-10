// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu `preview` (iOS, library addition): handed to the system menu host with the theme's mode as
 * `previewColorScheme` (the platform package renders it off screen for UIKit's preview controller on a revision-2
 * binary); without `preview`, or in a Preview project's runtime, nothing is handed; the drawn menu has no preview.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {Text} from '../Text/Text';
import {ContextMenu} from './ContextMenu';

const host = {
  props: null as
    | (SystemMenuProps & {
        preview?: React.ReactNode;
        previewColorScheme?: string;
      })
    | null,
};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  host.props = props;
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};
const ITEMS = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive' as const},
];

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  host.props = null;
});
function render(
  node: React.ReactElement,
  mode: 'light' | 'dark' = 'light',
): ReactTestRenderer {
  const tree = renderWithTheme(
    <SystemMenuProvider host={FAKE}>{node}</SystemMenuProvider>,
    {mode},
  );
  mounted.push(tree);
  return tree;
}

describe('ContextMenu preview', () => {
  it('hands the preview card and the theme mode to the system menu host', () => {
    const card = <RNText testID="card">Message preview</RNText>;
    render(
      <ContextMenu id="c" items={ITEMS} preview={card}>
        <Text>hold me</Text>
      </ContextMenu>,
      'dark',
    );
    expect(host.props?.trigger).toBe('longPress');
    expect(host.props?.preview).toBe(card);
    expect(host.props?.previewColorScheme).toBe('dark');
  });

  it('without a preview the host gets none', () => {
    render(
      <ContextMenu id="c" items={ITEMS}>
        <Text>hold me</Text>
      </ContextMenu>,
    );
    expect(host.props).not.toBeNull();
    expect(host.props && 'preview' in host.props).toBe(false);
    expect(host.props && 'previewColorScheme' in host.props).toBe(false);
  });
  it("in a Preview project runtime the host gets no preview (the card is the app runtime's only)", () => {
    const scope = globalThis as Record<string, unknown>;
    scope.__astryxPreviewPrelude = {version: 1};
    try {
      render(
        <ContextMenu id="c" items={ITEMS} preview={<RNText>card</RNText>}>
          <Text>hold me</Text>
        </ContextMenu>,
        'dark',
      );
      expect(host.props).not.toBeNull();
      expect(host.props && 'preview' in host.props).toBe(false);
      expect(host.props && 'previewColorScheme' in host.props).toBe(false);
    } finally {
      delete scope.__astryxPreviewPrelude;
    }
  });
});
