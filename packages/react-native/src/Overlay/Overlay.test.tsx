// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Overlay. These tests check what the views set (styles, visibility, accessibility props), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {accessibilityOf} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, queryByTestID} from '../../test/tree';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {CaptionSample, MediaSample} from './internal/samples';
import {Overlay, type OverlayProps} from './Overlay';
import {OVERLAY_CONTRACT} from './Overlay.contract';
import {examples} from './Overlay.examples';

const light = neutralTheme.light.color;

function mount(
  props: Partial<OverlayProps> = {},
  options: Parameters<typeof renderWithTheme>[1] = {},
): ReactTestRenderer {
  return renderWithTheme(
    <Overlay
      id="ov"
      content={<CaptionSample>Caption</CaptionSample>}
      {...props}>
      <MediaSample />
    </Overlay>,
    options,
  );
}

const root = (tree: ReactTestRenderer) => findByTestID(tree.root, 'ov');
const scrim = (tree: ReactTestRenderer) => findByTestID(tree.root, 'ov-scrim');
const shown = (tree: ReactTestRenderer) =>
  flattenedStyle(scrim(tree)).display !== 'none';

function pointer(
  node: ReactTestInstance,
  handler: 'onPointerEnter' | 'onPointerLeave',
  pointerType: string,
): void {
  act(() => node.props[handler]({nativeEvent: {pointerType}}));
}

describe('Overlay', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults and the scrim projection (`none` is the web’s false)', () => {
    const core = OVERLAY_CONTRACT.core;
    expect(core.content?.required).toBe(true);
    expect([
      core.showOn?.default,
      core.scrim?.default,
      core.position?.default,
      core.align?.default,
    ]).toEqual(['always', 'dark', 'fill', 'end']);
    expect(OVERLAY_CONTRACT.projections.scrim).toEqual({
      dark: 'dark',
      light: 'light',
      none: 'false',
    });
    expect(OVERLAY_CONTRACT.webOnly).toEqual([
      'xstyle',
      'className',
      'style',
      'ref',
    ]);
  });

  it('defaults: always shown, dark scrim filling the base, content at the end', () => {
    const tree = mount();
    expect(shown(tree)).toBe(true);
    expect(flattenedStyle(scrim(tree))).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      backgroundColor: light.overlay,
      justifyContent: 'flex-end',
      alignItems: 'flex-end',
    });
    expect(flattenedStyle(root(tree)).overflow).toBe('hidden');
  });

  it('the base comes first and the scrim is drawn above it', () => {
    const tree = mount();
    const json = tree.toJSON() as renderer.ReactTestRendererJSON;
    expect(
      (json.children ?? []).map(child =>
        typeof child === 'string' ? child : child.props.testID,
      ),
    ).toEqual(['overlay-media', 'ov-scrim']);
  });

  it('scrim: dark is color.overlay, light is onDark at the overlay alpha, none paints nothing; content takes the on-colours', () => {
    const caption = (tree: ReactTestRenderer) =>
      flattenedStyle(findByTestID(tree.root, 'overlay-caption')).color;
    const dark = mount({scrim: 'dark'});
    expect(flattenedStyle(scrim(dark)).backgroundColor).toBe(light.overlay);
    expect(caption(dark)).toBe(light.onDark);
    const lightScrim = mount({scrim: 'light'});
    expect(flattenedStyle(scrim(lightScrim)).backgroundColor).toBe(
      `${light.onDark.slice(0, 7)}${light.overlay.slice(7, 9)}`,
    );
    expect(caption(lightScrim)).toBe(light.onLight);
    const none = mount({scrim: 'none'});
    expect(flattenedStyle(scrim(none)).backgroundColor).toBeUndefined();
    expect(caption(none)).toBe(light.textPrimary);
  });

  it.each([
    ['fill', {top: 0, bottom: 0, start: 0, end: 0}],
    ['bottom', {bottom: 0, start: 0, end: 0}],
    ['top', {top: 0, start: 0, end: 0}],
  ] as const)('position=%s places the scrim', (position, edges) => {
    const style = flattenedStyle(scrim(mount({position})));
    expect(style).toMatchObject(edges);
    if (position === 'bottom') {
      expect(style.top).toBeUndefined();
    }
    if (position === 'top') {
      expect(style.bottom).toBeUndefined();
    }
  });

  it.each([
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
  ] as const)('align=%s aligns the content', (align, value) => {
    expect(flattenedStyle(scrim(mount({align})))).toMatchObject({
      justifyContent: value,
      alignItems: value,
    });
  });

  it('isOpen overrides showOn both ways, and turns the touch toggle off', () => {
    const closed = mount({isOpen: false});
    expect(shown(closed)).toBe(false);
    expect(queryByTestID(closed.root, 'overlay-caption')).not.toBeNull();
    const open = mount({showOn: 'hover', isOpen: true});
    expect(shown(open)).toBe(true);
    expect(root(open).props.onStartShouldSetResponder).toBeUndefined();
  });

  it.each(['hover', 'hover-or-focus'] as const)(
    'showOn=%s: a mouse or pen pointer reveals it, a touch pointer does not',
    showOn => {
      const tree = mount({showOn});
      expect(shown(tree)).toBe(false);
      pointer(root(tree), 'onPointerEnter', 'touch');
      expect(shown(tree)).toBe(false);
      pointer(root(tree), 'onPointerEnter', 'mouse');
      expect(shown(tree)).toBe(true);
      pointer(root(tree), 'onPointerLeave', 'mouse');
      expect(shown(tree)).toBe(false);
      pointer(root(tree), 'onPointerEnter', 'pen');
      expect(shown(tree)).toBe(true);
    },
  );

  it('showOn=hover: a tap on the base toggles it (core touch toggle); press targets inside win the touch', () => {
    const tree = mount({showOn: 'hover'});
    expect(root(tree).props.onStartShouldSetResponder()).toBe(true);
    act(() => root(tree).props.onResponderRelease());
    expect(shown(tree)).toBe(true);
    act(() => root(tree).props.onResponderRelease());
    expect(shown(tree)).toBe(false);
  });

  it('showOn=hover also reveals while focus is inside', () => {
    const tree = mount({showOn: 'hover'});
    act(() => root(tree).props.onFocus());
    expect(shown(tree)).toBe(true);
    act(() => root(tree).props.onBlur());
    expect(shown(tree)).toBe(false);
  });

  it('showOn=focus: only focus reveals it (no pointer reveal, no touch toggle)', () => {
    const tree = mount({showOn: 'focus'});
    expect(shown(tree)).toBe(false);
    expect(root(tree).props.onPointerEnter).toBeUndefined();
    expect(root(tree).props.onStartShouldSetResponder).toBeUndefined();
    act(() => root(tree).props.onFocus());
    expect(shown(tree)).toBe(true);
  });

  it.each(['hover', 'hover-or-focus', 'focus'] as const)(
    'showOn=%s: shown while a screen reader runs, with no touch toggle to hide it',
    showOn => {
      const tree = mount({showOn});
      expect(shown(tree)).toBe(false);
      fakeAccessibilityInfo.set('screenReader', true);
      expect(shown(tree)).toBe(true);
      expect(root(tree).props.onStartShouldSetResponder).toBeUndefined();
      expect(fakeAccessibilityInfo.announcements).toEqual([]);
      fakeAccessibilityInfo.set('screenReader', false);
      expect(shown(tree)).toBe(false);
    },
  );

  it('a screen reader does not override isOpen={false}', () => {
    const tree = mount({showOn: 'hover', isOpen: false});
    fakeAccessibilityInfo.set('screenReader', true);
    expect(shown(tree)).toBe(false);
  });

  it('showOn=always: no reveal handlers', () => {
    const tree = mount();
    expect(root(tree).props.onPointerEnter).toBeUndefined();
    expect(root(tree).props.onFocus).toBeUndefined();
    expect(root(tree).props.onStartShouldSetResponder).toBeUndefined();
  });

  it('accessibility: the root is not an element and has no label; base and content stay separate elements', () => {
    const tree = renderWithTheme(
      <Overlay
        id="ov"
        content={
          <Text accessible testID="action">
            Quick view
          </Text>
        }>
        <Text accessible testID="base">
          Photo
        </Text>
      </Overlay>,
    );
    expect(accessibilityOf(root(tree))).toMatchObject({accessible: false});
    expect(accessibilityOf(root(tree)).label).toBeUndefined();
    expect(findByTestID(tree.root, 'action').props.accessible).toBe(true);
    expect(findByTestID(tree.root, 'base').props.accessible).toBe(true);
  });

  it('hidden content is out of the accessibility tree (display: none) and stays mounted', () => {
    const tree = mount({showOn: 'hover'});
    expect(flattenedStyle(scrim(tree)).display).toBe('none');
    expect(queryByTestID(tree.root, 'overlay-caption')).not.toBeNull();
  });

  it('id → testID + nativeID on the root; isHidden hides the root', () => {
    const tree = mount({isHidden: true});
    expect(root(tree).props.nativeID).toBe('ov');
    expect(flattenedStyle(root(tree)).display).toBe('none');
    expect(root(tree).props.accessibilityElementsHidden).toBe(true);
    expect(root(tree).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
  });

  it('announces nothing when revealed', () => {
    const tree = mount({showOn: 'hover'});
    act(() => root(tree).props.onResponderRelease());
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: scrim and content read the theme; renders with no provider', () => {
    expectTwoThemes(
      // The dark scrim is a token; the light scrim is derived from tokens (asserted above), not a token path.
      <Overlay id="ov" content={<CaptionSample>Caption</CaptionSample>}>
        <MediaSample />
      </Overlay>,
      r => [
        findByTestID(r, 'ov-scrim'),
        findByTestID(r, 'overlay-caption'),
        findByTestID(r, 'overlay-media'),
      ],
      // The media stand-in is six `space.s12` steps wide; both themes share that spacing scale.
      {allowEqual: ['width']},
    );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Overlay id="ov" content={<CaptionSample>bare</CaptionSample>}>
          <MediaSample />
        </Overlay>,
      );
    });
    expect(
      flattenedStyle(findByTestID(tree!.root, 'ov-scrim')).display,
    ).toBeUndefined();
  });
});
