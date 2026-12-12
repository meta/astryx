// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MediaTheme. These tests check the tokens the subtree receives and the view tree, not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {neutralTheme} from './generated/neutralTheme';
import {MediaSample} from './internal/MediaSample';
import {MediaTheme, resolveMediaSide} from './MediaTheme';
import {MEDIA_THEME_CONTRACT} from './MediaTheme.contract';
import {examples} from './MediaTheme.examples';
import {useAstryx, type Astryx} from './useAstryx';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return <Text>probe</Text>;
}

function under(
  node: (probe: React.ReactElement) => React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
): Astryx {
  let value: Astryx | undefined;
  renderWithTheme(node(<Probe onValue={a => (value = a)} />), options);
  return value as Astryx;
}

describe('MediaTheme', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: each mode resolves to a side; fallback defaults to dark and applies to auto only', () => {
    expect(MEDIA_THEME_CONTRACT.core.fallback?.default).toBe('dark');
    expect(resolveMediaSide('dark')).toBe('dark');
    expect(resolveMediaSide('light', 'dark')).toBe('light');
    expect(resolveMediaSide('auto')).toBe('dark');
    expect(resolveMediaSide('auto', 'light')).toBe('light');
    expect(resolveMediaSide('off', 'light')).toBeNull();
  });

  it('dark: the theme’s dark tokens with core onDark (text, icon and accent become the on-colour)', () => {
    const a = under(p => <MediaTheme mode="dark">{p}</MediaTheme>, {
      mode: 'light',
    });
    expect(a.mode).toBe('dark');
    expect(a.tokens.color.textPrimary).toBe(neutralTheme.dark.color.onDark);
    expect(a.tokens.color.accent).toBe(neutralTheme.dark.color.onDark);
    expect(a.tokens.color.backgroundSurface).toBe(
      neutralTheme.dark.color.backgroundSurface,
    );
    // Type is the phone's (iOS Body 17 under Jest's default platform), whatever the side.
    expect(a.tokens.font.body.size).toBe(17);
  });

  it('light: the light tokens with onLight, even inside a dark app', () => {
    const a = under(p => <MediaTheme mode="light">{p}</MediaTheme>, {
      mode: 'dark',
    });
    expect(a.mode).toBe('light');
    expect(a.tokens.color.textPrimary).toBe(neutralTheme.light.color.onLight);
  });

  it('off keeps the ambient context (including an outer media side)', () => {
    expect(
      under(p => <MediaTheme mode="off">{p}</MediaTheme>, {mode: 'light'})
        .tokens.color.textPrimary,
    ).toBe(neutralTheme.light.color.textPrimary);
    expect(
      under(p => (
        <MediaTheme mode="dark">
          <MediaTheme mode="off">{p}</MediaTheme>
        </MediaTheme>
      )).tokens.color.textPrimary,
    ).toBe(neutralTheme.dark.color.onDark);
  });

  it('switching mode keeps the children mounted', () => {
    let mounts = 0;
    function Counter() {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <Text>c</Text>;
    }
    const tree = renderWithTheme(
      <MediaTheme mode="off">
        <Counter />
      </MediaTheme>,
    );
    act(() =>
      tree.update(
        themedElement(
          <MediaTheme mode="dark">
            <Counter />
          </MediaTheme>,
        ),
      ),
    );
    expect(mounts).toBe(1);
  });

  it('id → testID + nativeID on the boundary; isHidden hides it from layout and accessibility', () => {
    const tree = renderWithTheme(
      <MediaTheme mode="dark" id="m" isHidden>
        <Text>a</Text>
      </MediaTheme>,
    );
    const base = findByTestID(tree.root, 'm');
    expect(base.props.nativeID).toBe('m');
    expect(flattenedStyle(base).display).toBe('none');
    expect(base.props.accessibilityElementsHidden).toBe(true);
    expect(findByText(tree.root, 'a')).toBeDefined();
  });

  it('accessibility: adds no focusable element and announces nothing', () => {
    const tree = renderWithTheme(
      <MediaTheme mode="dark" id="m">
        <Text accessible>a</Text>
      </MediaTheme>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: content inside reads the current theme; renders with no provider', () => {
    expectTwoThemes(
      <MediaTheme mode="dark">
        <MediaSample title="T" body="B" action="A" />
      </MediaTheme>,
      root =>
        root.findAll(
          node =>
            (node.type as unknown) === 'View' ||
            (node.type as unknown) === 'Text',
        ),
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <View>
          <MediaTheme mode="auto">
            <MediaSample title="T" body="B" action="A" />
          </MediaTheme>
        </View>,
      );
    });
    expect(tree!.toJSON()).not.toBeNull();
  });
});
