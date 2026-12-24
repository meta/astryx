// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Citation. These tests check what the view tree sets (variants, link wiring, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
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
import {findByTestID, findByText, press} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Citation} from './Citation';
import {CITATION_CONTRACT} from './Citation.contract';
import {examples} from './Citation.examples';
import {isAcceptedURL} from './internal/url';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderCitation(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'c'), a: a as Astryx};
}

const SOURCE = {title: 'Astryx Design', url: 'https://example.com'};

describe('Citation', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('VA-18: the numbers example keeps the badges on the sentence’s row, at the end of its last line', () => {
    const example = examples.examples.find(item => item.id === 'numbers')!;
    const tree = renderWithTheme(
      <>{example.render(example.props as never, {} as never)}</>,
    );
    const badges = tree.root.findAll(node => node.type === Citation);
    expect(badges).toHaveLength(2);
    // The badges share one host row with the sentence (no wrap), in an item aligned to the row's end.
    let item = badges[0]!.parent;
    while (
      item &&
      (typeof item.type !== 'string' ||
        flattenedStyle(item).alignSelf !== 'flex-end')
    ) {
      item = item.parent;
    }
    expect(item).toBeTruthy();
    let row = item!.parent;
    while (row && typeof row.type !== 'string') {
      row = row.parent;
    }
    expect(flattenedStyle(row!).flexDirection).toBe('row');
    expect(flattenedStyle(row!).flexWrap).not.toBe('wrap');
    expect(
      row!.findAll(
        node =>
          node.props.children === 'Screen readers read each control by name.',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('contract: label by default; source and number required', () => {
    expect(CITATION_CONTRACT.core.variant?.default).toBe('label');
    expect(CITATION_CONTRACT.core.source?.required).toBe(true);
    expect(CITATION_CONTRACT.core.number?.required).toBe(true);
    const {root, a} = renderCitation(
      <Citation id="c" source={SOURCE} number={1} />,
    );
    const words = findByText(root, 'Astryx Design');
    expect(words.props.numberOfLines).toBe(1);
    // Core Citation `styles.label`: an outlined chip with no fill, `radius.element`, `space.s2` inline padding (web-parity fix).
    expect(flattenedStyle(root)).toMatchObject({
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
      borderRadius: a.tokens.radius.element,
      paddingHorizontal: a.tokens.space.s2,
    });
    expect(flattenedStyle(root).backgroundColor).toBeUndefined();
    const number = renderCitation(
      <Citation id="c" source={SOURCE} number={2} variant="number" />,
    );
    expect(flattenedStyle(number.root)).toMatchObject({
      backgroundColor: a.tokens.color.accentMuted,
      borderRadius: a.tokens.radius.full,
    });
  });

  it('variants: the label chip shows the title and favicon; the number badge shows the localized number', () => {
    const label = renderCitation(
      <Citation
        id="c"
        source={{...SOURCE, src: 'https://example.com/fav.png'}}
        number={3}
      />,
    );
    const icon = label.root.findAll(node => (node.type as unknown) === 'Image');
    expect(icon).toHaveLength(1);
    expect(icon[0]!.props.source).toEqual({
      uri: 'https://example.com/fav.png',
      headers: {'X-Astryx-No-Identity': '1'},
    });
    expect(icon[0]!.props.accessible).toBe(false);
    // Core Citation `iconWrap`: the favicon sits in a space.s4 bordered circle on backgroundSurface (web-parity fix).
    let wrap = icon[0]!.parent!;
    while ((wrap.type as unknown) !== 'View') {
      wrap = wrap.parent!;
    }
    expect(flattenedStyle(wrap)).toMatchObject({
      borderRadius: label.a.tokens.radius.full,
      backgroundColor: label.a.tokens.color.backgroundSurface,
      borderWidth: label.a.tokens.size.borderWidth,
      width: label.a.scaled(label.a.tokens.space.s4),
    });
    const number = renderCitation(
      <Citation id="c" source={SOURCE} number={1200} variant="number" />,
    );
    expect(findByText(number.root, '1,200')).toBeTruthy();
    expect(
      number.root.findAll(node => node.props.children === 'Astryx Design'),
    ).toHaveLength(0);
    // The number variant shows no favicon.
    expect(
      renderCitation(
        <Citation
          id="c"
          source={{...SOURCE, src: 'x'}}
          number={1}
          variant="number"
        />,
      ).root.findAll(node => (node.type as unknown) === 'Image'),
    ).toHaveLength(0);
  });

  it('link: an accepted url opens through the app opener; a rejected or missing one is inert and still visible', () => {
    const openURL = jest.fn();
    const {root} = renderCitation(
      <LinkContext.Provider value={{openURL}}>
        <Citation id="c" source={SOURCE} number={1} />
      </LinkContext.Provider>,
    );
    expectAccessible(root, {role: 'link', label: 'Astryx Design'});
    press(root);
    expect(openURL).toHaveBeenCalledWith('https://example.com');
    const script = 'javascript';
    for (const url of [
      `${script}:alert(1)`,
      ` JaVaScRiPt:x`,
      'data:text/html,x',
      'vbscript:x',
      '',
      undefined,
    ]) {
      const inert = renderCitation(
        <Citation
          id="c"
          source={{title: 'T', ...(url !== undefined ? {url} : null)}}
          number={1}
        />,
      );
      expectAccessible(inert.root, {role: 'text', label: 'T'});
      expect(inert.root.props.onClick).toBeUndefined();
      expect(findByText(inert.root, 'T')).toBeTruthy();
    }
    expect(
      [
        'https://a.b',
        'http://a',
        'mailto:x@y',
        'tel:1',
        '/docs',
        '#ref',
        'myapp://x',
      ].every(isAcceptedURL),
    ).toBe(true);
  });

  it('accessibility: one element; the number badge is named by number and title', () => {
    const number = renderCitation(
      <Citation id="c" source={SOURCE} number={2} variant="number" />,
    );
    expectAccessible(number.root, {role: 'link', label: '2, Astryx Design'});
    expectSingleFocusable(number.tree.root);
  });

  it('registers a link with the audit; an inert citation is not measured', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(<Citation source={SOURCE} number={1} />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderCitation(<Citation id="c" source={SOURCE} number={1} />).root.props
        .nativeID,
    ).toBe('c');
    const hidden = renderCitation(
      <Citation id="c" source={SOURCE} number={1} isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Citation source={SOURCE} number={1} />);
    act(() =>
      tree.update(
        themedElement(<Citation source={SOURCE} number={2} variant="number" />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // The chip's max width is space.s12 × 4: s12 is 48 in both themes, so the product is equal too.
    expectTwoThemes(
      <Citation id="c" source={SOURCE} number={1} />,
      root => [findByTestID(root, 'c'), findByText(root, 'Astryx Design')],
      {allowEqual: ['maxWidth']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Citation id="c" source={SOURCE} number={1} />);
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });

  it("example audit A1: the label chip's cap grows with the text size (a fixed 192 dp cut an ordinary title at AX1)", () => {
    const cap = (textScale: number) => {
      const tree = renderWithTheme(
        <Citation id="c" source={SOURCE} number={1} variant="label" />,
        {textScale},
      );
      return Number(flattenedStyle(findByTestID(tree.root, 'c')).maxWidth);
    };
    expect(cap(1)).toBe(48 * 4);
    expect(cap(28 / 17)).toBeGreaterThan(48 * 4 * 1.5);
  });
});
