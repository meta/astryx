// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ClickableCard. These tests check what the view tree sets (surface, press semantics, accessibility properties), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render as renderLayout,
} from '../Layout/__tests__/layoutTestUtils';
import {
  AccessibilityFocusTargetContext,
  targetAuditRegistry,
} from '../internal/a11y';
import {renderWithTheme} from '../../test/render';
import {useContainerInset} from '../internal/containerInset';
import {LinkContext} from '../internal/link';
import {useSurroundingText} from '../internal/surroundingText';
import {ClickableCard} from './ClickableCard';
import {CLICKABLE_CARD_CONTRACT} from './ClickableCard.contract';
import {examples} from './ClickableCard.examples';

/** A script destination, built so no script URL literal appears in source. */
const SCRIPT_URL = ['javascript', 'void(0)'].join(':');

function render(
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
) {
  return renderLayout(
    <LinkContext.Provider value={{openURL}}>{node}</LinkContext.Provider>,
  );
}

function Ink() {
  return <RNText testID="ink">{String(useSurroundingText().color)}</RNText>;
}

describe('ClickableCard', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; target and size props web-only; base props on the press target', () => {
    const core = CLICKABLE_CARD_CONTRACT.core;
    expect([
      core.isDisabled?.default,
      core.padding?.default,
      core.variant?.default,
      core.elevation?.default,
    ]).toEqual([false, 4, 'default', 'none']);
    expect(CLICKABLE_CARD_CONTRACT.webOnly).toEqual([
      'target',
      'width',
      'height',
      'maxWidth',
      'xstyle',
    ]);
    const {style, a, host} = render(
      <ClickableCard id="x" label="Open" onClick={jest.fn()} />,
    );
    expect(host().props.accessibilityRole).toBe('button');
    // Neutral's theme component override (DECISIONS I13): card padding is spacing step 3 (core: the theme's card padding).
    expect(style()).toMatchObject({
      backgroundColor: a.tokens.color.backgroundCard,
      borderRadius: a.tokens.radius.container,
      padding: a.tokens.space.s3,
    });
  });

  it('draws the Card surface: variants, elevation and padding', () => {
    const {style, a} = render(
      <ClickableCard
        id="x"
        label="Open"
        variant="green"
        elevation="med"
        padding={2}
      />,
    );
    expect(style()).toMatchObject({
      backgroundColor: a.tokens.color.backgroundGreen,
      boxShadow: a.tokens.shadow.med,
      padding: a.tokens.space.s2,
    });
    let inset: unknown;
    function Probe() {
      inset = useContainerInset();
      return null;
    }
    render(
      <ClickableCard label="Open" padding={6}>
        <Probe />
      </ClickableCard>,
    );
    expect(inset).toBe(6);
  });

  it('press: onClick then the href through the opener; disabled does neither; a rejected href opens nothing', () => {
    const calls: string[] = [];
    const openURL = jest.fn((href: string) => {
      calls.push(`open ${href}`);
    });
    press(
      render(
        <ClickableCard
          id="x"
          label="Open"
          href="/next"
          onClick={() => calls.push('click')}
        />,
        openURL,
      ).host(),
    );
    expect(calls).toEqual(['click', 'open /next']);
    calls.length = 0;
    press(
      render(
        <ClickableCard
          id="x"
          label="Open"
          href="/next"
          onClick={() => calls.push('click')}
          isDisabled
        />,
        openURL,
      ).host(),
    );
    expect(calls).toEqual([]);
    const inert = render(
      <ClickableCard
        id="x"
        label="Open"
        href={SCRIPT_URL}
        onClick={() => calls.push('click')}
      />,
      openURL,
    );
    expect(inert.host().props.accessibilityRole).toBe('button');
    press(inert.host());
    expect(calls).toEqual(['click']);
    expect(openURL).toHaveBeenCalledTimes(1);
  });

  it('accessibility: one element named by label; link with an accepted href; disabled stays focusable and says so', () => {
    const {tree, host} = render(
      <ClickableCard id="x" label="View product details" href="/p">
        <RNText>Wireless Headphones</RNText>
      </ClickableCard>,
    );
    expectAccessible(host(), {
      role: 'link',
      label: 'View product details',
      state: {disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    const disabled = render(
      <ClickableCard id="x" label="View" href="/p" isDisabled />,
    );
    expectAccessible(disabled.host(), {
      role: 'button',
      state: {disabled: true},
      accessible: true,
    });
  });

  it('disabled content reads the disabled ink through SurroundingText; enabled content is left alone', () => {
    const {tree, a} = render(
      <ClickableCard id="x" label="Open" isDisabled>
        <Ink />
      </ClickableCard>,
    );
    expect(findByText(tree.root, a.tokens.color.textDisabled)).toBeTruthy();
    expect(
      findByTestID(
        render(
          <ClickableCard id="x" label="Open">
            <Ink />
          </ClickableCard>,
        ).tree.root,
        'ink',
      ).props.children,
    ).toBe('undefined');
  });

  it('hit floor and audit: registers one press target (padded by useHitSlop after layout)', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<ClickableCard id="x" label="Open" />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the press target; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <ClickableCard label="Open" {...base}>
        {child}
      </ClickableCard>
    ));
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <ClickableCard label="Open" />,
      <ClickableCard label="Open" isDisabled />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ClickableCard id="x" label="Open" elevation="low" />,
      root => [findByTestID(root, 'x')],
    );
    expectRendersWithoutProvider(<ClickableCard id="x" label="Open" />);
  });
});

describe('ClickableCard (accessibility fixes)', () => {
  it('reports its press view through AccessibilityFocusTargetContext (focus return and push/pop can target it)', () => {
    const report = jest.fn();
    const tree = renderWithTheme(
      <AccessibilityFocusTargetContext.Provider value={report}>
        <ClickableCard id="c" label="Open report" onClick={() => undefined}>
          <RNText>Report</RNText>
        </ClickableCard>
      </AccessibilityFocusTargetContext.Provider>,
    );
    const node = report.mock.calls[0]?.[0] as {
      props?: {testID?: string};
    } | null;
    expect(node?.props?.testID).toBe('c');
    act(() => tree.unmount());
    expect(report).toHaveBeenLastCalledWith(null);
  });
});
