// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme. These tests check what the view tree and context hold, not what VoiceOver or TalkBack read or what a
 * device draws.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act, type ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, findByText, isHost, queryByTestID} from '../../test/tree';
import {neutralTheme} from './generated/neutralTheme';
import {y2kTheme} from './generated/y2kTheme';
import {ThemeSample} from './internal/ThemeSample';
import {Theme, type ThemeProps} from './Theme';
import {THEME_CONTRACT} from './Theme.contract';
import {examples} from './Theme.examples';
import {useAstryx, type Astryx} from './useAstryx';

const useColorSchemeMock = jest.requireMock(
  'react-native/Libraries/Utilities/useColorScheme',
).default as jest.Mock;
afterEach(() =>
  useColorSchemeMock.mockReset().mockImplementation(() => 'light'),
);

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return <Text>probe</Text>;
}

function astryxUnder(
  node: (probe: React.ReactElement) => React.ReactElement,
): Astryx {
  let value: Astryx | undefined;
  renderWithTheme(node(<Probe onValue={a => (value = a)} />));
  return value as Astryx;
}

const sample = <ThemeSample title="Title" body="Body" action="Action" />;

describe('Theme', () => {
  it('renders every example and state under both modes and themes', () => {
    // No core-defaults example: the core token defaults are not a theme choice.
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('Custom theme example: the sheet title keeps its words and the action wraps below it at large text', () => {
    // AX5: the title sat in a flex: 1 (basis 0) box beside a shrinkable Button, so a wide label took the whole
    // row: the title drew at width 0 and "Directions" broke inside the word. The row now wraps by intrinsic widths.
    const example = examples.examples.find(entry => entry.id === 'custom')!;
    const tree = renderWithTheme(
      example.render(example.props as never, {} as never),
    );
    const title = findByText(tree.root, 'Saved places');
    expect(title.props.numberOfLines).toBeUndefined();
    let row = title.parent;
    while (row && !(isHost(row) && flattenedStyle(row).flexWrap === 'wrap')) {
      row = row.parent;
    }
    expect(row).toBeTruthy();
    expect(flattenedStyle(row!)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(() => findByText(row!, 'Directions')).not.toThrow();
    const titleBox = row!.children.find(
      (child): child is ReactTestInstance =>
        typeof child !== 'string' &&
        child.findAll(node => node === title).length > 0,
    );
    const box = flattenedStyle(titleBox!);
    expect(box.flex).toBeUndefined();
    expect(box.flexBasis).toBeUndefined();
  });

  it('Custom theme example: at large text the sheet title takes the whole row and the action stacks below it', () => {
    // Android, font scale 2.0: a wrapping row keeps the title and "Directions" on one line and squeezes the
    // title narrower than one word ("Save / d pl / aces"). With the library's two-column rule (useStackAtLargeText) the
    // header stacks: the title box stretches across the row (wraps only between words), the action sits below it.
    const example = examples.examples.find(entry => entry.id === 'custom')!;
    const titleRowAt = (textScale: number) => {
      const tree = renderWithTheme(
        example.render(example.props as never, {} as never),
        {textScale},
      );
      const title = findByText(tree.root, 'Saved places');
      let row = title.parent;
      while (
        row &&
        !(
          isHost(row) &&
          row.findAll(node => node.props.children === 'Directions').length > 0
        )
      ) {
        row = row.parent;
      }
      const titleBox = row!.children.find(
        (child): child is ReactTestInstance =>
          typeof child !== 'string' &&
          child.findAll(node => node === title).length > 0,
      )!;
      return {
        row: flattenedStyle(row!),
        titleBox: flattenedStyle(titleBox),
        title,
      };
    };
    for (const textScale of [1.6, 2, 3.1]) {
      const {row, titleBox, title} = titleRowAt(textScale);
      expect(row).toMatchObject({
        flexDirection: 'column',
        alignItems: 'flex-start',
      });
      expect(row.flexWrap).toBeUndefined();
      expect(titleBox.alignSelf).toBe('stretch');
      expect(title.props.numberOfLines).toBeUndefined();
    }
    // Default and moderately larger sizes keep the shared line (unchanged).
    for (const textScale of [1, 1.3]) {
      const {row, titleBox} = titleRowAt(textScale);
      expect(row).toMatchObject({flexDirection: 'row', flexWrap: 'wrap'});
      expect(titleBox).toMatchObject({flexGrow: 1, flexShrink: 1});
    }
  });

  it('contract: theme is applied; mode defaults to system and takes each closed value', () => {
    expect(THEME_CONTRACT.core.mode?.default).toBe('system');
    const modes = (THEME_CONTRACT.core.mode?.values ?? []) as ReadonlyArray<
      NonNullable<ThemeProps['mode']>
    >;
    expect(modes).toEqual(['light', 'dark', 'system']);
    expect(
      astryxUnder(p => <Theme theme={y2kTheme}>{p}</Theme>).themeName,
    ).toBe('y2k');
    useColorSchemeMock.mockImplementation(() => 'dark');
    expect(astryxUnder(p => <Theme theme={y2kTheme}>{p}</Theme>).mode).toBe(
      'dark',
    );
    for (const mode of modes) {
      const a = astryxUnder(p => (
        <Theme theme={neutralTheme} mode={mode}>
          {p}
        </Theme>
      ));
      expect(a.mode).toBe(mode === 'system' ? 'dark' : mode);
      expect(a.tokens.color.textPrimary).toBe(
        neutralTheme[a.mode].color.textPrimary,
      );
    }
  });

  it('re-themes only its subtree and resets an outer media side', () => {
    let outer: Astryx | undefined;
    let inner: Astryx | undefined;
    renderWithTheme(
      <View>
        <Probe onValue={a => (outer = a)} />
        <Theme theme={y2kTheme} mode="light">
          <Probe onValue={a => (inner = a)} />
        </Theme>
      </View>,
      {theme: 'neutral', mode: 'dark'},
    );
    expect(outer?.themeName).toBe('neutral');
    expect(inner?.themeName).toBe('y2k');
    expect(inner?.mode).toBe('light');
  });

  it('renders no view without base props; id → testID + nativeID; isHidden hides without unmounting', () => {
    expect(
      renderWithTheme(
        <Theme theme={neutralTheme}>
          <Text>a</Text>
        </Theme>,
      ).toJSON(),
    ).toMatchObject({type: 'Text'});
    const shown = renderWithTheme(
      <Theme theme={neutralTheme} id="t">
        <Text>a</Text>
      </Theme>,
    );
    const base = findByTestID(shown.root, 't');
    expect(base.props.nativeID).toBe('t');
    expect(flattenedStyle(base).display).toBe('contents');
    const hidden = renderWithTheme(
      <Theme theme={neutralTheme} id="t" isHidden>
        <Text>a</Text>
      </Theme>,
    );
    const hiddenBase = findByTestID(hidden.root, 't');
    expect(flattenedStyle(hiddenBase).display).toBe('none');
    expect(hiddenBase.props.accessibilityElementsHidden).toBe(true);
    expect(hiddenBase.props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    expect(findByText(hidden.root, 'a')).toBeDefined();
  });

  it('accessibility: adds no focusable element and announces nothing', () => {
    const tree = renderWithTheme(
      <Theme theme={neutralTheme} id="t">
        <Text accessible>a</Text>
      </Theme>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    expect(queryByTestID(tree.root, 't')?.props.accessible).toBeUndefined();
    act(() =>
      tree.update(
        themedElement(
          <Theme theme={y2kTheme} id="t">
            <Text accessible>a</Text>
          </Theme>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: the same subtree paints differently under neutral and y2k; renders with no provider', () => {
    const paint = (theme: typeof neutralTheme) => {
      const tree = renderWithTheme(
        <Theme theme={theme} mode="light">
          {sample}
        </Theme>,
      );
      const card = tree.root.findAll(
        node => (node.type as unknown) === 'View',
      )[0];
      return flattenedStyle(card!);
    };
    const n = paint(neutralTheme);
    const y = paint(y2kTheme);
    expect(n.borderRadius).toBe(neutralTheme.light.radius.container);
    expect(y.borderRadius).toBe(y2kTheme.light.radius.container);
    expect(n.borderRadius).not.toBe(y.borderRadius);
    expect(n.padding).not.toBe(y.padding);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Theme theme={neutralTheme}>{sample}</Theme>);
    });
    expect(tree!.toJSON()).not.toBeNull();
  });
});
