// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Text. These tests check what the view tree sets (styles, props, accessibility properties), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {PixelRatio, Platform} from 'react-native';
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
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {SurroundingText} from '../internal/surroundingText';
import {Text} from './Text';
import {TEXT_CONTRACT} from './Text.contract';
import {examples} from './Text.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** Renders `node` under neutral/light with a probe beside it; returns the Text host and the theme it read. */
function renderText(node: React.ReactElement, words = 'Words') {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, text: findByText(tree.root, words), a: a as Astryx};
}

describe('Text', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: type defaults to body and each type reads its theme type style', () => {
    expect(TEXT_CONTRACT.core.type?.default).toBe('body');
    const {text, a} = renderText(<Text>Words</Text>);
    expect(flattenedStyle(text)).toMatchObject({
      fontSize: a.tokens.font.body.size,
      lineHeight: textStyle(a, 'body').lineHeight,
      color: a.tokens.color.textPrimary,
    });
    for (const type of [
      'body',
      'large',
      'label',
      'supporting',
      'code',
      'display-1',
      'display-2',
      'display-3',
    ] as const) {
      const rendered = renderText(<Text type={type}>Words</Text>);
      const expected = textStyle(rendered.a, type);
      expect(flattenedStyle(rendered.text)).toMatchObject({
        fontSize: expected.fontSize,
        lineHeight: expected.lineHeight,
        fontWeight: expected.fontWeight,
      });
    }
  });

  it('contract: colour defaults to secondary for supporting, primary otherwise, and maps each closed value', () => {
    const supporting = renderText(<Text type="supporting">Words</Text>);
    expect(flattenedStyle(supporting.text).color).toBe(
      supporting.a.tokens.color.textSecondary,
    );
    const tokens = supporting.a.tokens.color;
    const expected = {
      primary: tokens.textPrimary,
      secondary: tokens.textSecondary,
      disabled: tokens.textDisabled,
      placeholder: tokens.textSecondary,
      accent: tokens.textAccent,
    };
    for (const [color, value] of Object.entries(expected)) {
      expect(
        flattenedStyle(
          renderText(<Text color={color as keyof typeof expected}>Words</Text>)
            .text,
        ).color,
      ).toBe(value);
    }
  });

  it('contract: size keeps the type line-height ratio; weight resolves a face', () => {
    const {text, a} = renderText(
      <Text type="body" size="2xl" weight="bold">
        Words
      </Text>,
    );
    const style = flattenedStyle(text);
    const body = textStyle(a, 'body');
    expect(style.fontSize).toBe(a.tokens.font.size.s2xl);
    expect(style.lineHeight).toBeCloseTo(
      (a.tokens.font.size.s2xl * (body.lineHeight as number)) /
        (body.fontSize as number),
      1,
    );
    expect(style.fontWeight).toBe(String(a.tokens.font.weight.bold));
    expect(
      flattenedStyle(renderText(<Text size="xsm">Words</Text>).text).fontSize,
    ).toBe(a.tokens.font.size.xs);
  });

  it('the provider override grows type, size overrides included (the doc site\u2019s largest-text setting); no cap', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Text>Words</Text>
        <Text size="xsm">Small</Text>
        <Probe onValue={value => (a = value)} />
      </>,
      {textScale: 3},
    );
    expect(flattenedStyle(findByText(tree.root, 'Words')).fontSize).toBe(
      a!.tokens.font.body.size * 3,
    );
    expect(flattenedStyle(findByText(tree.root, 'Small')).fontSize).toBe(
      a!.tokens.font.size.xs * 3,
    );
    expect(flattenedStyle(findByText(tree.root, 'Words'))).not.toHaveProperty(
      'maxFontSizeMultiplier',
    );
  });

  it('contract: maxLines truncates with an ellipsis; 0 (default) does not', () => {
    expect(TEXT_CONTRACT.core.maxLines?.default).toBe(0);
    expect(
      renderText(<Text>Words</Text>).text.props.numberOfLines,
    ).toBeUndefined();
    const {text} = renderText(<Text maxLines={2}>Words</Text>);
    expect(text.props.numberOfLines).toBe(2);
    expect(text.props.ellipsizeMode).toBe('tail');
  });

  it('contract: justify, strikethrough and tabular numbers', () => {
    expect(
      flattenedStyle(renderText(<Text>Words</Text>).text).textAlign,
    ).toBeUndefined();
    expect(
      flattenedStyle(renderText(<Text justify="center">Words</Text>).text)
        .textAlign,
    ).toBe('center');
    expect(
      flattenedStyle(renderText(<Text justify="end">Words</Text>).text)
        .alignSelf,
    ).toBe('flex-end');
    expect(
      flattenedStyle(renderText(<Text hasStrikethrough>Words</Text>).text)
        .textDecorationLine,
    ).toBe('line-through');
    expect(
      flattenedStyle(renderText(<Text hasTabularNumbers>Words</Text>).text)
        .fontVariant,
    ).toEqual(['tabular-nums']);
  });

  it('inherit: takes the owner text colour and style; outside an owner reads as body text in textPrimary', () => {
    const owner = {
      color: '#123456ff' as const,
      textStyle: {fontSize: 21, lineHeight: 30},
    };
    const inside = renderText(
      <SurroundingText {...owner}>
        <Text type="inherit" color="inherit">
          Words
        </Text>
      </SurroundingText>,
    );
    expect(flattenedStyle(inside.text)).toMatchObject({
      fontSize: 21,
      lineHeight: 30,
      color: '#123456ff',
    });
    const outside = renderText(
      <Text type="inherit" color="inherit">
        Words
      </Text>,
    );
    expect(flattenedStyle(outside.text)).toMatchObject({
      fontSize: outside.a.tokens.font.body.size,
      color: outside.a.tokens.color.textPrimary,
    });
  });

  it('base props: id → testID + nativeID on the Text; isHidden hides it from layout and accessibility', () => {
    const shown = findByTestID(
      renderWithTheme(<Text id="t">Words</Text>).root,
      't',
    );
    expect(shown.props.nativeID).toBe('t');
    const hidden = findByTestID(
      renderWithTheme(
        <Text id="t" isHidden>
          Words
        </Text>,
      ).root,
      't',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(hidden.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('accessibility: the words are the text; no role, no label override, no focusable wrapper', () => {
    const {tree, text} = renderText(<Text>Words</Text>);
    expect(text.props.accessibilityRole).toBeUndefined();
    expect(text.props.accessibilityLabel).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(0);
  });

  it('announces nothing at mount or on change', () => {
    const tree = renderWithTheme(<Text>One</Text>);
    act(() => tree.update(themedElement(<Text>Two</Text>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Text>Words</Text>, root => [findByText(root, 'Words')]);
    expectTwoThemes(
      <Text type="supporting" color="accent" weight="semibold">
        Words
      </Text>,
      root => [findByText(root, 'Words')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Text>Words</Text>);
    });
    expect(findByText(tree!.root, 'Words')).toBeTruthy();
  });
  describe('maxFontSizeMultiplier: the line box grows with the capped font (React Native 0.88 Android caps only fontSize)', () => {
    const originalOS = Platform.OS;
    const setOS = (os: 'ios' | 'android') =>
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    beforeEach(() => jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2));
    afterEach(() => {
      jest.restoreAllMocks();
      setOS(originalOS as 'ios' | 'android');
    });

    it('Android, font scale 2.0, explicit 1.3: lineHeight × 1.3 ÷ 2.0 so React Native grows it by 1.3, not 2.0; fontSize left to React Native', () => {
      setOS('android');
      const {text, a} = renderText(
        <Text type="label" maxFontSizeMultiplier={1.3}>
          Words
        </Text>,
      );
      const label = textStyle(a, 'label');
      expect(text.props.maxFontSizeMultiplier).toBe(1.3);
      expect(flattenedStyle(text).fontSize).toBe(label.fontSize);
      expect(flattenedStyle(text).lineHeight).toBeCloseTo(
        ((label.lineHeight as number) * 1.3) / 2,
        5,
      );
    });

    it('Android, inherited from SurroundingText (also through a nested colour owner): the same capped line box', () => {
      setOS('android');
      const {text, a} = renderText(
        <SurroundingText maxFontSizeMultiplier={1.3}>
          <SurroundingText color="#123456ff">
            <Text type="supporting" color="inherit">
              Words
            </Text>
          </SurroundingText>
        </SurroundingText>,
      );
      const supporting = textStyle(a, 'supporting');
      expect(text.props.maxFontSizeMultiplier).toBe(1.3);
      expect(flattenedStyle(text).lineHeight).toBeCloseTo(
        ((supporting.lineHeight as number) * 1.3) / 2,
        5,
      );
      expect(flattenedStyle(text).color).toBe('#123456ff');
    });

    it('Android: the explicit multiplier beats the inherited one; size overrides and an owner line height are capped too', () => {
      setOS('android');
      const own = renderText(
        <SurroundingText maxFontSizeMultiplier={1.8}>
          <Text maxFontSizeMultiplier={1}>Words</Text>
        </SurroundingText>,
      );
      expect(own.text.props.maxFontSizeMultiplier).toBe(1);
      expect(flattenedStyle(own.text).lineHeight).toBeCloseTo(
        (textStyle(own.a, 'body').lineHeight as number) / 2,
        5,
      );
      const sized = renderText(
        <Text size="2xl" maxFontSizeMultiplier={1.3}>
          Words
        </Text>,
      );
      const uncapped = flattenedStyle(
        renderText(<Text size="2xl">Words</Text>).text,
      ).lineHeight as number;
      expect(flattenedStyle(sized.text).lineHeight).toBeCloseTo(
        (uncapped * 1.3) / 2,
        5,
      );
      const owner = renderText(
        <SurroundingText
          textStyle={{fontSize: 21, lineHeight: 30}}
          maxFontSizeMultiplier={1.5}>
          <Text type="inherit">Words</Text>
        </SurroundingText>,
      );
      expect(flattenedStyle(owner.text)).toMatchObject({
        fontSize: 21,
        lineHeight: 22.5,
      });
    });

    it('Android: unchanged with no multiplier, one React Native ignores (below 1), or a font scale within it', () => {
      setOS('android');
      const none = renderText(<Text type="label">Words</Text>);
      expect(none.text.props).not.toHaveProperty('maxFontSizeMultiplier');
      expect(flattenedStyle(none.text).lineHeight).toBe(
        textStyle(none.a, 'label').lineHeight,
      );
      const ignored = renderText(
        <Text type="label" maxFontSizeMultiplier={0}>
          Words
        </Text>,
      );
      expect(flattenedStyle(ignored.text).lineHeight).toBe(
        textStyle(ignored.a, 'label').lineHeight,
      );
      jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.2);
      const within = renderText(
        <Text type="label" maxFontSizeMultiplier={1.3}>
          Words
        </Text>,
      );
      expect(flattenedStyle(within.text).lineHeight).toBe(
        textStyle(within.a, 'label').lineHeight,
      );
    });

    it('iOS: the multiplier is passed on and the line height left alone (React Native iOS caps both alike)', () => {
      setOS('ios');
      const {text, a} = renderText(
        <Text type="label" maxFontSizeMultiplier={1.3}>
          Words
        </Text>,
      );
      expect(text.props.maxFontSizeMultiplier).toBe(1.3);
      expect(flattenedStyle(text).lineHeight).toBe(
        textStyle(a, 'label').lineHeight,
      );
      const inherited = renderText(
        <SurroundingText maxFontSizeMultiplier={1.3}>
          <Text type="label">Words</Text>
        </SurroundingText>,
      );
      expect(flattenedStyle(inherited.text).lineHeight).toBe(
        textStyle(inherited.a, 'label').lineHeight,
      );
    });
  });
});
