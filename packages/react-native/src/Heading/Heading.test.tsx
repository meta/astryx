// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Heading. These tests check what the view tree sets (styles, role, props), not what VoiceOver or TalkBack read or
 * what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {SurroundingText} from '../internal/surroundingText';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Heading} from './Heading';
import {HEADING_CONTRACT} from './Heading.contract';
import {examples} from './Heading.examples';
import {
  HEADING_DEFAULT_LEVEL,
  resetHeadingWarningsForTesting,
} from './internal/level';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderHeading(node: React.ReactElement, words = 'Title') {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, text: findByText(tree.root, words), a: a as Astryx};
}

describe('Heading', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: each level reads its heading type; type swaps in the display style', () => {
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      const {text, a} = renderHeading(<Heading level={level}>Title</Heading>);
      const expected = textStyle(a, {heading: level});
      expect(flattenedStyle(text)).toMatchObject({
        fontSize: expected.fontSize,
        lineHeight: expected.lineHeight,
        fontWeight: expected.fontWeight,
      });
    }
    const display = renderHeading(
      <Heading level={1} type="display-2">
        Title
      </Heading>,
    );
    expect(flattenedStyle(display.text).fontSize).toBe(
      textStyle(display.a, 'display-2').fontSize,
    );
  });

  it('contract: colour defaults to primary; each closed value; inherit takes the owner colour', () => {
    expect(HEADING_CONTRACT.core.color?.default).toBe('primary');
    const {text, a} = renderHeading(<Heading level={2}>Title</Heading>);
    expect(flattenedStyle(text).color).toBe(a.tokens.color.textPrimary);
    const c = a.tokens.color;
    const expected = {
      primary: c.textPrimary,
      secondary: c.textSecondary,
      disabled: c.textDisabled,
      placeholder: c.textSecondary,
      accent: c.textAccent,
    };
    for (const [color, value] of Object.entries(expected)) {
      expect(
        flattenedStyle(
          renderHeading(
            <Heading level={2} color={color as keyof typeof expected}>
              Title
            </Heading>,
          ).text,
        ).color,
      ).toBe(value);
    }
    const inherited = renderHeading(
      <SurroundingText color="#00aa00ff">
        <Heading level={2} color="inherit">
          Title
        </Heading>
      </SurroundingText>,
    );
    expect(flattenedStyle(inherited.text).color).toBe('#00aa00ff');
    expect(
      flattenedStyle(
        renderHeading(
          <Heading level={2} color="inherit">
            Title
          </Heading>,
        ).text,
      ).color,
    ).toBe(c.textPrimary);
  });

  it('contract: weight wins over the level weight; maxLines, justify, strikethrough', () => {
    const {text, a} = renderHeading(
      <Heading
        level={1}
        weight="normal"
        maxLines={1}
        justify="center"
        hasStrikethrough>
        Title
      </Heading>,
    );
    expect(flattenedStyle(text)).toMatchObject({
      fontWeight: String(a.tokens.font.weight.normal),
      textAlign: 'center',
      textDecorationLine: 'line-through',
    });
    expect(text.props.numberOfLines).toBe(1);
    expect(
      renderHeading(<Heading level={1}>Title</Heading>).text.props
        .numberOfLines,
    ).toBeUndefined();
    expect(
      flattenedStyle(
        renderHeading(
          <Heading level={1} justify="end">
            Title
          </Heading>,
        ).text,
      ).alignSelf,
    ).toBe('flex-end');
  });

  it('base props: id → testID + nativeID; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <Heading level={2} id="h">
            Title
          </Heading>,
        ).root,
        'h',
      ).props.nativeID,
    ).toBe('h');
    const hidden = findByTestID(
      renderWithTheme(
        <Heading level={2} id="h" isHidden>
          Title
        </Heading>,
      ).root,
      'h',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: header role with the words as its text, at every level and with accessibilityLevel', () => {
    for (const node of [
      <Heading level={3}>Title</Heading>,
      <Heading level={4} accessibilityLevel={2}>
        Title
      </Heading>,
    ]) {
      const {tree} = renderHeading(node);
      const [header] = findAllByRole(tree.root, 'header');
      expectAccessible(header!, {role: 'header'});
      expect(header!.props.accessibilityLabel).toBeUndefined();
      expect(focusableNodes(tree.root)).toHaveLength(0);
    }
  });

  it('announces nothing at mount or on change', () => {
    const tree = renderWithTheme(<Heading level={2}>One</Heading>);
    act(() => tree.update(themedElement(<Heading level={2}>Two</Heading>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Heading level={2}>Title</Heading>, root => [
      findByText(root, 'Title'),
    ]);
    expectTwoThemes(
      <Heading level={1} type="display-1" color="secondary">
        Title
      </Heading>,
      root => [findByText(root, 'Title')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Heading level={1}>Title</Heading>);
    });
    expect(findByText(tree!.root, 'Title')).toBeTruthy();
  });
});

describe('Heading without a level', () => {
  afterEach(() => resetHeadingWarningsForTesting());

  it('draws and announces as level 2 instead of crashing, with one development error', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    // An untyped caller (or a level read from data) leaves `level` out.
    const Untyped = Heading as unknown as React.ComponentType<{
      children: string;
      level?: unknown;
    }>;
    const missing = renderHeading(<Untyped>Title</Untyped>);
    const two = renderHeading(<Heading level={2}>Title</Heading>);
    expect(HEADING_DEFAULT_LEVEL).toBe(2);
    expect(flattenedStyle(missing.text)).toEqual(flattenedStyle(two.text));
    expect(missing.text.props.accessibilityRole).toBe('header');
    // A second one, and an out-of-range level, do not warn again.
    renderHeading(<Untyped level={9}>Title</Untyped>);
    renderHeading(<Untyped level={BigInt(2)}>Title</Untyped>);
    const headingErrors = error.mock.calls.filter(call =>
      String(call[0]).startsWith('Heading needs a `level`'),
    );
    expect(headingErrors).toHaveLength(1);
    expect(String(headingErrors[0]![0])).toContain('draws as level 2');
    error.mockRestore();
  });

  it('a level given as text ("1"–"6") is that level, without an error', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const Untyped = Heading as unknown as React.ComponentType<{
      children: string;
      level?: unknown;
    }>;
    const text = renderHeading(<Untyped level="3">Title</Untyped>);
    const three = renderHeading(<Heading level={3}>Title</Heading>);
    expect(flattenedStyle(text.text)).toEqual(flattenedStyle(three.text));
    expect(
      error.mock.calls.filter(call =>
        String(call[0]).startsWith('Heading needs'),
      ),
    ).toEqual([]);
    error.mockRestore();
  });

  it('the message never throws, whatever the level is', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const circular: {self?: unknown} = {};
    circular.self = circular;
    const hostile = {
      toString() {
        throw new Error('no');
      },
    };
    const Untyped = Heading as unknown as React.ComponentType<{
      children: string;
      level?: unknown;
    }>;
    for (const level of [BigInt(7), circular, hostile, Symbol('level')]) {
      resetHeadingWarningsForTesting();
      expect(() =>
        renderHeading(<Untyped level={level}>Title</Untyped>),
      ).not.toThrow();
    }
    expect(
      error.mock.calls.filter(call =>
        String(call[0]).startsWith('Heading needs'),
      ),
    ).toHaveLength(4);
    error.mockRestore();
  });

  it('a valid level never warns', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      renderHeading(<Heading level={level}>Title</Heading>);
    }
    expect(
      error.mock.calls.filter(call =>
        String(call[0]).startsWith('Heading needs'),
      ),
    ).toEqual([]);
    error.mockRestore();
  });
});
