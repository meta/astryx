// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Link. These tests check what the view tree sets (words, colours, underline, press semantics, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device does with a URL.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {SurroundingText} from '../internal/surroundingText';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Link} from './Link';
import {LINK_CONTRACT} from './Link.contract';
import {examples} from './Link.examples';
import {wireColor} from '../Vector/internal/encode';

/** A script destination, built so no script URL literal appears in source. */
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL}}>
      {node}
      <Probe onValue={value => (a = value)} />
    </LinkContext.Provider>,
  );
  const root = findByTestID(tree.root, 'l');
  return {tree, root, a: a as Astryx};
}

const words = (root: ReactTestInstance, text: string) =>
  flattenedStyle(findByText(root, text));
const images = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});

describe('Link', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; web link attributes absent', () => {
    const core = LINK_CONTRACT.core;
    expect([
      core.color?.default,
      core.display?.default,
      core.hasUnderline?.default,
      core.isDisabled?.default,
      core.isExternalLink?.default,
      core.isStandalone?.default,
      core.maxLines?.default,
    ]).toEqual(['accent', 'inline', false, false, false, false, 0]);
    expect(core.newTabLabel?.default).toBe('(opens in new tab)');
    expect(LINK_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'as',
        'target',
        'rel',
        'download',
        'referrerPolicy',
      ]),
    );
    const {root, a} = render(
      <Link id="l" href="/a">
        Learn more
      </Link>,
    );
    expect(words(root, 'Learn more')).toMatchObject({
      color: a.tokens.color.textAccent,
      fontSize: textStyle(a, 'body').fontSize,
    });
    expect(words(root, 'Learn more').textDecorationLine).toBeUndefined();
    expect(flattenedStyle(root).alignSelf).toBe('flex-start');
  });

  it('press: onClick first, then the href through the opener; disabled does neither', () => {
    const calls: string[] = [];
    const openURL = jest.fn((href: string) => {
      calls.push(`open ${href}`);
    });
    const {root} = render(
      <Link id="l" href="/docs" onClick={() => calls.push('click')}>
        Docs
      </Link>,
      openURL,
    );
    press(root);
    expect(calls).toEqual(['click', 'open /docs']);
    const disabled = render(
      <Link id="l" href="/docs" onClick={() => calls.push('x')} isDisabled>
        Docs
      </Link>,
      openURL,
    );
    calls.length = 0;
    press(disabled.root);
    expect(calls).toEqual([]);
    expect(words(disabled.root, 'Docs').color).toBe(
      disabled.a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(disabled.root).opacity).toBeUndefined();
  });

  it('a rejected destination is inert: no open, role text unless onClick', () => {
    const openURL = jest.fn();
    const {root} = render(
      <Link id="l" href={SCRIPT_URL}>
        Bad
      </Link>,
      openURL,
    );
    press(root);
    expect(openURL).not.toHaveBeenCalled();
    expectAccessible(root, {role: 'text'});
    const onClick = jest.fn();
    const withClick = render(
      <Link id="l" href={SCRIPT_URL} onClick={onClick}>
        Bad
      </Link>,
      openURL,
    );
    press(withClick.root);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(openURL).not.toHaveBeenCalled();
    expectAccessible(withClick.root, {role: 'link'});
  });

  it('underline: always with hasUnderline; otherwise only while pressed', () => {
    expect(
      words(
        render(
          <Link id="l" href="/a" hasUnderline>
            A
          </Link>,
        ).root,
        'A',
      ).textDecorationLine,
    ).toBe('underline');
    // The Pressable's render function: underlined in the pressed (or hovered) state only.
    const {tree} = render(
      <Link id="l" href="/a">
        A
      </Link>,
    );
    const draw = tree.root.findAll(
      node => typeof node.props.children === 'function',
    )[0]!.props.children as (state: {
      pressed: boolean;
      hovered?: boolean;
    }) => React.ReactElement<{children: React.ReactNode}>;
    const wordsIn = (state: {pressed: boolean; hovered?: boolean}) =>
      StyleSheet.flatten(
        (
          React.Children.toArray(
            draw(state).props.children,
          )[0] as React.ReactElement<{style: never}>
        ).props.style,
      ) as {textDecorationLine?: string};
    expect(wordsIn({pressed: false}).textDecorationLine).toBeUndefined();
    expect(wordsIn({pressed: true}).textDecorationLine).toBe('underline');
    expect(wordsIn({pressed: false, hovered: true}).textDecorationLine).toBe(
      'underline',
    );
  });

  it('size, weight, colour, display and maxLines', () => {
    const {root, a} = render(
      <Link
        id="l"
        href="/a"
        size="lg"
        weight="bold"
        color="secondary"
        display="block"
        maxLines={1}>
        Long
      </Link>,
    );
    const style = words(root, 'Long');
    expect(style).toMatchObject({
      fontSize: a.tokens.font.size.lg,
      color: a.tokens.color.textSecondary,
    });
    expect(style.fontWeight).toBe(String(a.tokens.font.weight.bold));
    expect(findByText(root, 'Long').props.numberOfLines).toBe(1);
    expect(flattenedStyle(root).alignSelf).toBe('stretch');
  });

  it('not standalone, the words take the owner text style and colour="inherit" the owner colour', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <SurroundingText
        color="#123456ff"
        textStyle={{fontSize: 30, lineHeight: 36}}>
        <Link id="l" href="/a" color="inherit">
          Inside
        </Link>
        <Link id="m" href="/a" isStandalone>
          Standalone
        </Link>
        <Probe onValue={value => (a = value)} />
      </SurroundingText>,
    );
    expect(words(tree.root, 'Inside')).toMatchObject({
      fontSize: 30,
      color: '#123456ff',
    });
    expect(words(tree.root, 'Standalone').fontSize).toBe(
      textStyle(a!, 'body').fontSize,
    );
  });

  it('isExternalLink: a trailing decorative icon and the new-tab words in the name', () => {
    const {root, a} = render(
      <Link id="l" href="https://example.com" isExternalLink>
        Guide
      </Link>,
    );
    const icon = images(root);
    expect(icon).toHaveLength(1);
    expect(iconTint(icon[0]!)).toBe(wireColor(a.tokens.color.textAccent));
    expect(icon[0]!.props.accessibilityElementsHidden).toBe(true);
    expectAccessible(root, {label: 'Guide, (opens in new tab)'});
    expectAccessible(
      render(
        <Link
          id="l"
          href="https://example.com"
          isExternalLink
          newTabLabel="(opens in browser)">
          Guide
        </Link>,
      ).root,
      {label: 'Guide, (opens in browser)'},
    );
  });

  it('tooltip: long press anchor and the hint, unless it repeats the name', () => {
    const {root} = render(
      <Link id="l" href="/a" tooltip="Opens the release notes">
        Notes
      </Link>,
    );
    expectAccessible(root, {hint: 'Opens the release notes'});
    expect(
      render(
        <Link id="l" href="/a" tooltip="Notes">
          Notes
        </Link>,
      ).root.props.accessibilityHint,
    ).toBeUndefined();
  });

  it('hit floor and audit: registers a press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(
      <Link id="l" href="/a">
        A
      </Link>,
    );
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the Pressable; isHidden hides it', () => {
    expect(
      render(
        <Link id="l" href="/a">
          A
        </Link>,
      ).root.props.nativeID,
    ).toBe('l');
    const hidden = render(
      <Link id="l" href="/a" isHidden>
        A
      </Link>,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one link element named by its words, or by label; disabled state', () => {
    const {tree, root} = render(
      <Link id="l" href="/a">
        Read the guide
      </Link>,
    );
    expectAccessible(root, {
      role: 'link',
      label: 'Read the guide',
      state: {disabled: false},
    });
    expectSingleFocusable(tree.root);
    expectAccessible(
      render(
        <Link id="l" href="/a" label="Settings">
          ⚙
        </Link>,
      ).root,
      {label: 'Settings'},
    );
    expectAccessible(
      render(
        <Link id="l" href="/a" isDisabled>
          A
        </Link>,
      ).root,
      {role: 'link', state: {disabled: true}},
    );
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Link href="/a">A</Link>);
    act(() =>
      tree.update(
        themedElement(
          <Link href="/b" isDisabled>
            B
          </Link>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Link id="l" href="/a" isStandalone>
        Theme
      </Link>,
      root => [findByText(root, 'Theme')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Link id="l" href="/a">
          A
        </Link>,
      );
    });
    expect(findByTestID(tree!.root, 'l')).toBeTruthy();
  });
});
