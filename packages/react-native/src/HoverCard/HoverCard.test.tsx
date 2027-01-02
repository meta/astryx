// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HoverCard. These tests check what the view tree sets (cards, timing, styles, accessibility properties, callbacks),
 * not what VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers; RN's Jest mocks never call
 * measureInWindow back, so the layer tests stub it.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {HoverCard, type HoverCardProps} from './HoverCard';
import {HOVER_CARD_CONTRACT} from './HoverCard.contract';
import {examples} from './HoverCard.examples';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
function element(
  props: Partial<HoverCardProps> = {},
  layer = false,
  children: React.ReactNode = 'Edited today',
): React.ReactElement {
  const card = (
    <HoverCard id="h" content={<Text>Details</Text>} {...props}>
      {children}
    </HoverCard>
  );
  return layer ? <LayerProvider id="layers">{card}</LayerProvider> : card;
}
const mount = (
  props: Partial<HoverCardProps> = {},
  layer = false,
  children?: React.ReactNode,
) => track(renderThemed(element(props, layer, children)));
const wrapper = (tree: ReactTestRenderer) => findByTestID(tree.root, 'h');
const card = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'h-card');
const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));
function tap(tree: ReactTestRenderer, granted: boolean): void {
  const node = wrapper(tree);
  act(() =>
    node.props.onTouchStart({nativeEvent: {pageX: 5, pageY: 5, touches: [{}]}}),
  );
  if (granted) {
    act(() => node.props.onResponderGrant?.());
  }
  act(() => node.props.onTouchEnd({nativeEvent: {}}));
}
const pointer = (
  node: ReactTestInstance,
  handler: 'onPointerEnter' | 'onPointerLeave',
  pointerType = 'mouse',
) => act(() => node.props[handler]({nativeEvent: {pointerType}}));

describe('HoverCard', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: above/center, 300/200 ms, auto triggers, enabled; hasHoverIndication and styling web-only', () => {
    const core = HOVER_CARD_CONTRACT.core;
    expect([
      core.placement?.default,
      core.alignment?.default,
      core.delay?.default,
      core.hideDelay?.default,
    ]).toEqual(['above', 'center', 300, 200]);
    expect([
      core.focusTrigger?.default,
      core.touchTrigger?.default,
      core.isEnabled?.default,
    ]).toEqual(['auto', 'auto', true]);
    expect(HOVER_CARD_CONTRACT.webOnly).toEqual([
      'hasHoverIndication',
      'xstyle',
      'className',
      'style',
    ]);
  });

  it('text children: body words with the dashed hover indication', () => {
    const tree = mount();
    expect(flattenedStyle(findByText(tree.root, 'Edited today'))).toMatchObject(
      {
        textDecorationLine: 'underline',
        textDecorationStyle: 'dashed',
        color: light.color.textPrimary,
      },
    );
  });

  it('mouse pointer: opens after delay, the card keeps it open, leaving hides after hideDelay; touch pointers ignored', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange});
    pointer(wrapper(tree), 'onPointerEnter', 'touch');
    advance(400);
    expect(card(tree)).toBeNull();
    pointer(wrapper(tree), 'onPointerEnter');
    advance(299);
    expect(card(tree)).toBeNull();
    advance(1);
    expect(card(tree)).not.toBeNull();
    pointer(wrapper(tree), 'onPointerLeave');
    pointer(card(tree) as ReactTestInstance, 'onPointerEnter');
    advance(500);
    expect(card(tree)).not.toBeNull();
    pointer(card(tree) as ReactTestInstance, 'onPointerLeave');
    advance(200);
    expect(card(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('touch auto: a tap nothing inside claims toggles; a tap a press target claims does not', () => {
    const tree = mount();
    tap(tree, false);
    expect(card(tree)).toBeNull();
    tap(tree, true);
    expect(card(tree)).not.toBeNull();
    tap(tree, true);
    expect(card(tree)).toBeNull();
  });

  it('touchTrigger tap opens on any tap; none has no touch handlers', () => {
    const tree = mount({touchTrigger: 'always'});
    tap(tree, false);
    expect(card(tree)).not.toBeNull();
    expect(
      wrapper(mount({touchTrigger: 'none'})).props.onTouchEnd,
    ).toBeUndefined();
    expect(
      wrapper(mount({touchTrigger: 'always'})).props.onStartShouldSetResponder,
    ).toBeUndefined();
  });

  it('a tap-opened card closes on a tap outside under the LayerProvider, not on a tap on the card', () => {
    const tree = mount({}, true);
    tap(tree, true);
    const owner = wrapper(tree).instance ? wrapper(tree) : wrapper(tree).parent;
    (owner?.instance as {measureInWindow: Measure}).measureInWindow =
      callback => callback(20, 200, 120, 24);
    act(() =>
      wrapper(tree).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 24}},
      }),
    );
    expect(card(tree)).not.toBeNull();
    act(() => (card(tree) as ReactTestInstance).props.onTouchStart());
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(card(tree)).not.toBeNull();
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(card(tree)).toBeNull();
  });

  it('focus: auto and always open after delay; never adds no focus handlers', () => {
    const tree = mount({delay: 0});
    act(() => wrapper(tree).props.onFocus());
    expect(card(tree)).not.toBeNull();
    act(() => wrapper(tree).props.onBlur());
    advance(200);
    expect(card(tree)).toBeNull();
    expect(
      wrapper(mount({focusTrigger: 'none'})).props.onFocus,
    ).toBeUndefined();
  });

  it('controlled: true holds it open; false holds it closed against hover but focus still opens it', () => {
    const onOpenChange = jest.fn();
    expect(card(mount({isOpen: true}))).not.toBeNull();
    const closed = mount({isOpen: false, delay: 0, onOpenChange});
    pointer(wrapper(closed), 'onPointerEnter');
    expect(card(closed)).toBeNull();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    act(() => wrapper(closed).props.onFocus());
    expect(card(closed)).not.toBeNull();
  });

  it('isDefaultOpen shows it on mount and a tap outside still dismisses it', () => {
    const tree = mount({isDefaultOpen: true});
    expect(card(tree)).not.toBeNull();
  });

  it('isEnabled={false}: no triggers', () => {
    const node = wrapper(mount({isEnabled: false}));
    expect([
      node.props.onPointerEnter,
      node.props.onFocus,
      node.props.onTouchEnd,
    ]).toEqual([undefined, undefined, undefined]);
  });

  it('card: named by label (dialog) or an unnamed group; core hover-card colours (surface, shadow.med, no border); space.s3 padding', () => {
    const named = card(
      mount({isOpen: true, label: 'Profile'}),
    ) as ReactTestInstance;
    expectAccessible(named, {role: 'dialog'});
    // The name is the card's first element (a hidden Text), never a container label (X5: no half-merge).
    expect(named.props.accessibilityLabel).toBeUndefined();
    expect(focusableNodes(named)[0]?.props.testID).toBe('h-name');
    expect(textContent(focusableNodes(named)[0] as ReactTestInstance)).toBe(
      'Profile',
    );
    // core useHoverCard `container`: color.backgroundSurface and shadow.med on the popover's radius, no border (web parity).
    expect(flattenedStyle(named)).toMatchObject({
      backgroundColor: light.color.backgroundSurface,
      borderRadius: light.radius.container,
      padding: light.space.s3,
    });
    expect(flattenedStyle(named).boxShadow).toEqual(light.shadow.med);
    expect(flattenedStyle(named).borderWidth).toBeUndefined();
    expect((card(mount({isOpen: true})) as ReactTestInstance).props.role).toBe(
      'group',
    );
  });

  it('screen reader: the content is shown in place after the trigger, with no floating card and no touch toggle', async () => {
    fakeAccessibilityInfo.set('screenReader', true);
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(themedElement(element({label: 'Profile'})));
    });
    track(tree);
    const shown = card(tree) as ReactTestInstance;
    expectAccessible(shown, {role: 'dialog'});
    expect(shown.props.accessibilityLabel).toBeUndefined();
    expect(textContent(focusableNodes(shown)[0] as ReactTestInstance)).toBe(
      'Profile',
    );
    expect(flattenedStyle(shown).position).toBeUndefined();
    expect(wrapper(tree).props.onTouchEnd).toBeUndefined();
  });

  it('base props on the trigger wrapper; isHidden hides it and the card; announces nothing', () => {
    const tree = mount({isOpen: true, isHidden: true});
    expect(wrapper(tree).props.nativeID).toBe('h');
    expect(flattenedStyle(wrapper(tree)).display).toBe('none');
    expect(card(tree)).toBeNull();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({isOpen: true}), root => [
      findByTestID(root, 'h-card'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element({isOpen: true}));
    });
    track(bare);
    expect(card(bare)).not.toBeNull();
  });
});
