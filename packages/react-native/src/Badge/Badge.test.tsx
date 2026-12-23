// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Badge. These tests check what the view tree sets (fills, words, accessibility properties), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, iconTint, isIconGlyph} from '../../test/tree';
import {fontWeights} from '../Text/Text.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Badge} from './Badge';
import {BADGE_CONTRACT} from './Badge.contract';
import {examples} from './Badge.examples';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderBadge(node: React.ReactElement, words: string) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {
    tree,
    root: findByTestID(tree.root, 'b'),
    text: findByText(tree.root, words),
    a: a as Astryx,
  };
}

describe('Badge', () => {
  it('web parity: core Badge base metrics (a space.s5 pill, space.s2 inline padding, medium words)', () => {
    const {root, text, a} = renderBadge(
      <Badge id="b" label="New" variant="info" />,
      'New',
    );
    expect(flattenedStyle(root)).toMatchObject({
      borderRadius: a.tokens.radius.full,
      paddingHorizontal: a.tokens.space.s2,
      minHeight: a.scaled(a.tokens.space.s5),
    });
    expect(flattenedStyle(root).paddingVertical).toBeUndefined();
    expect(flattenedStyle(text).fontWeight).toBe(
      fontWeights(a).body.medium.fontWeight,
    );
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: neutral by default; semantic variants are solid fills with their on-colour', () => {
    expect(BADGE_CONTRACT.core.variant?.default).toBe('neutral');
    const {root, text, a} = renderBadge(<Badge id="b" label="New" />, 'New');
    // Neutral's theme component override (DECISIONS I13): the neutral badge is the gray tint.
    expect(flattenedStyle(root).backgroundColor).toBe(
      a.tokens.color.backgroundGray,
    );
    expect(flattenedStyle(text).color).toBe(a.tokens.color.textGray);
    const c = a.tokens.color;
    const solid = {
      info: [c.info, c.onInfo],
      success: [c.success, c.onSuccess],
      warning: [c.warning, c.onWarning],
      error: [c.error, c.onError],
    } as const;
    for (const [variant, [fill, words]] of Object.entries(solid)) {
      const rendered = renderBadge(
        <Badge id="b" label="x" variant={variant as keyof typeof solid} />,
        'x',
      );
      expect(flattenedStyle(rendered.root).backgroundColor).toBe(fill);
      expect(flattenedStyle(rendered.text).color).toBe(words);
    }
  });

  it('contract: colour variants are tinted backgrounds with coloured words', () => {
    const {a} = renderBadge(<Badge id="b" label="x" />, 'x');
    const tints = [
      'blue',
      'cyan',
      'green',
      'orange',
      'pink',
      'purple',
      'red',
      'teal',
      'yellow',
    ] as const;
    for (const variant of tints) {
      const name = `${variant[0]!.toUpperCase()}${variant.slice(1)}` as 'Blue';
      const rendered = renderBadge(
        <Badge id="b" label="x" variant={variant} />,
        'x',
      );
      expect(flattenedStyle(rendered.root).backgroundColor).toBe(
        a.tokens.color[`background${name}`],
      );
      expect(flattenedStyle(rendered.text).color).toBe(
        a.tokens.color[`text${name}`],
      );
    }
  });

  it('contract: one line, cut with an ellipsis; the icon leads in the word colour', () => {
    const {tree, text, a} = renderBadge(
      <Badge id="b" label="Passed" variant="success" icon="success" />,
      'Passed',
    );
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.ellipsizeMode).toBe('tail');
    const icon = tree.root.findAll(node => isIconGlyph(node), {deep: true});
    expect(icon).toHaveLength(1);
    expect(iconTint(icon[0]!)).toBe(wireColor(a.tokens.color.onSuccess));
    expect(icon[0]!.props.accessibilityElementsHidden).toBe(true);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderBadge(<Badge id="b" label="x" />, 'x').root.props.nativeID,
    ).toBe('b');
    const hidden = renderBadge(<Badge id="b" label="x" isHidden />, 'x').root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one element named by the full label; the icon is decorative', () => {
    const {tree, root} = renderBadge(
      <Badge id="b" label="Needs review" icon="warning" />,
      'Needs review',
    );
    expectAccessible(root, {
      role: 'text',
      label: 'Needs review',
      accessible: true,
    });
    expectSingleFocusable(tree.root);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Badge label="Pending" />);
    act(() =>
      tree.update(themedElement(<Badge label="Failed" variant="error" />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // `radius.full` (the pill, core Badge) is the same large number in every theme.
    expectTwoThemes(
      <Badge id="b" label="Design" variant="purple" />,
      root => [findByTestID(root, 'b'), findByText(root, 'Design')],
      {allowEqual: ['borderRadius']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Badge id="b" label="x" />);
    });
    expect(findByTestID(tree!.root, 'b')).toBeTruthy();
  });

  describe('appearance="outline" (library addition)', () => {
    const tints = [
      'blue',
      'cyan',
      'green',
      'orange',
      'pink',
      'purple',
      'red',
      'teal',
      'yellow',
    ] as const;
    const cap = (name: string) =>
      `${name[0]!.toUpperCase()}${name.slice(1)}` as 'Blue';

    it('contract: filled by default, outline offered for every variant, recorded as diverging from upstream', () => {
      expect(BADGE_CONTRACT.core.appearance).toEqual({
        kind: 'enum',
        required: false,
        values: ['filled', 'outline'],
        default: 'filled',
      });
      expect(BADGE_CONTRACT.divergesFromUpstream).toContain('appearance');
    });

    it("neutral outline is the muted tag: no fill, a 1-point emphasized-border stroke, secondary words (the theme's neutral fill override does not apply)", () => {
      const {root, text, a} = renderBadge(
        <Badge id="b" label="Beta" appearance="outline" />,
        'Beta',
      );
      expect(flattenedStyle(root)).toMatchObject({
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: a.tokens.color.borderEmphasized,
        borderRadius: a.tokens.radius.full,
        paddingHorizontal: a.tokens.space.s2,
        minHeight: a.scaled(a.tokens.space.s5),
      });
      expect(flattenedStyle(text).color).toBe(a.tokens.color.textSecondary);
      expect(text.props.numberOfLines).toBe(1);
    });

    it('every colour: the stroke is its border token and the words its text token; semantic colours use the tint their tokens share', () => {
      const {a} = renderBadge(<Badge id="b" label="x" />, 'x');
      const c = a.tokens.color;
      const semantic = {
        info: [c.borderInfo, c.textBlue],
        success: [c.borderSuccess, c.textGreen],
        warning: [c.borderWarning, c.textYellow],
        error: [c.borderError, c.textRed],
      } as const;
      for (const [variant, [border, words]] of Object.entries(semantic)) {
        const rendered = renderBadge(
          <Badge
            id="b"
            label="x"
            variant={variant as keyof typeof semantic}
            appearance="outline"
          />,
          'x',
        );
        expect([
          variant,
          flattenedStyle(rendered.root).borderColor,
          flattenedStyle(rendered.root).backgroundColor,
        ]).toEqual([variant, border, 'transparent']);
        expect([variant, flattenedStyle(rendered.text).color]).toEqual([
          variant,
          words,
        ]);
      }
      for (const variant of tints) {
        const rendered = renderBadge(
          <Badge id="b" label="x" variant={variant} appearance="outline" />,
          'x',
        );
        expect([variant, flattenedStyle(rendered.root).borderColor]).toEqual([
          variant,
          c[`border${cap(variant)}`],
        ]);
        expect([variant, flattenedStyle(rendered.text).color]).toEqual([
          variant,
          c[`text${cap(variant)}`],
        ]);
      }
    });

    it("the icon takes the outline's word colour; still one element named by its label", () => {
      const {tree, root, a} = renderBadge(
        <Badge
          id="b"
          label="Passed"
          variant="success"
          icon="success"
          appearance="outline"
        />,
        'Passed',
      );
      const icon = tree.root.findAll(node => isIconGlyph(node), {deep: true});
      expect(iconTint(icon[0]!)).toBe(wireColor(a.tokens.color.textGreen));
      expectAccessible(root, {role: 'text', label: 'Passed', accessible: true});
      expectSingleFocusable(tree.root);
    });

    it('filled stays filled when appearance is filled', () => {
      const {root, a} = renderBadge(
        <Badge id="b" label="x" variant="info" appearance="filled" />,
        'x',
      );
      expect(flattenedStyle(root).backgroundColor).toBe(a.tokens.color.info);
      expect(flattenedStyle(root).borderWidth).toBeUndefined();
    });

    it('reads the theme: neutral and y2k differ', () => {
      expectTwoThemes(
        <Badge id="b" label="Beta" appearance="outline" variant="purple" />,
        root => [findByTestID(root, 'b'), findByText(root, 'Beta')],
        {
          allowEqual: [
            'borderRadius',
            'borderWidth',
            'borderStyle',
            'backgroundColor',
          ],
        },
      );
    });
  });

  it('Android: from API 28 a badge is screenReaderFocusable, not keyboard-focusable, and kept whole (collapsable false); up to API 27 it stays accessible', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get');
    try {
      version.mockReturnValue(28);
      const modern = renderBadge(<Badge id="b" label="3:34" />, '3:34').root;
      expect(modern.props.accessible).toBe(false);
      expect(modern.props.screenReaderFocusable).toBe(true);
      expect(modern.props.collapsable).toBe(false);
      expectAccessible(modern, {role: 'text', label: '3:34'});
      version.mockReturnValue(27);
      const older = renderBadge(<Badge id="b" label="3:34" />, '3:34').root;
      expect(older.props.accessible).toBe(true);
      expect(older.props.screenReaderFocusable).toBeUndefined();
      expect(older.props.collapsable).toBeUndefined();
    } finally {
      version.mockRestore();
      os.restore();
    }
  });
});
