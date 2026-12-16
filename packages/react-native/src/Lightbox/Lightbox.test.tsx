// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Lightbox. These tests check what the view tree sets (Modal props, media, controls, accessibility properties,
 * callbacks), not what VoiceOver or TalkBack read, what a device draws, or how pinch zoom behaves on a device.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Lightbox, type LightboxProps} from './Lightbox';
import {LIGHTBOX_CONTRACT, type LightboxMedia} from './Lightbox.contract';
import {LIGHTBOX_MAX_ZOOM} from './Lightbox.styles';
import {examples} from './Lightbox.examples';

const light = neutralTheme.light.color;
const GALLERY: LightboxMedia[] = [
  {src: 'one.png', alt: 'First', caption: 'One'},
  {src: 'two.png', alt: 'Second'},
  {src: 'three.png', alt: 'Third', caption: 'Three'},
];
function mount(props: Partial<LightboxProps> = {}) {
  const onOpenChange = jest.fn();
  const tree = renderWithTheme(
    <Lightbox
      id="l"
      isOpen
      onOpenChange={onOpenChange}
      media={GALLERY}
      {...props}
    />,
  );
  return {tree, onOpenChange};
}
const modal = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'Modal');
const media = (tree: ReactTestRenderer) => findByTestID(tree.root, 'l-media');

describe('Lightbox', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: zoom and autoplay off, index 0; media is an array of portable records (typeOverrides); xstyle web-only', () => {
    const core = LIGHTBOX_CONTRACT.core;
    expect([
      core.hasZoom?.default,
      core.defaultIndex?.default,
      core.hasAutoPlay?.default,
    ]).toEqual([false, 0, false]);
    expect([core.media?.kind, core.media?.required]).toEqual(['array', true]);
    expect(LIGHTBOX_CONTRACT.typeOverrides).toEqual(['media']);
    expect(LIGHTBOX_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('open: a full-screen fading Modal on an opaque backdrop (color.onLight; core blurs a translucent overlay, G63); closed: no window', () => {
    const {tree} = mount();
    expect(modal(tree)[0]?.props).toMatchObject({
      visible: true,
      animationType: 'fade',
      statusBarTranslucent: true,
    });
    expect(flattenedStyle(findByTestID(tree.root, 'l'))).toMatchObject({
      flex: 1,
      backgroundColor: light.onLight,
    });
    expect(findByTestID(tree.root, 'l').props.accessibilityViewIsModal).toBe(
      true,
    );
    expect(modal(mount({isOpen: false}).tree)).toHaveLength(0);
  });

  it('the active image: contain, named by its alt; caption in on-dark words; counter for a gallery', () => {
    const {tree} = mount();
    expect(media(tree).props).toMatchObject({
      resizeMode: 'contain',
      source: {uri: 'one.png'},
    });
    expectAccessible(media(tree), {
      role: 'image',
      label: 'First',
      accessible: true,
    });
    expect(flattenedStyle(findByText(tree.root, 'One')).color).toBe(
      light.onDark,
    );
    expect(findByText(tree.root, '1 / 3')).toBeTruthy();
  });

  it('caption: large text, space.s2 above and space.s3 inline (core Lightbox caption)', () => {
    const {tree} = mount();
    const caption = findByText(tree.root, 'One');
    // Large type (core `caption`), above the counter's body type.
    expect(flattenedStyle(caption).fontSize as number).toBeGreaterThan(
      flattenedStyle(findByText(tree.root, '1 / 3')).fontSize as number,
    );
    // The caption's box: the nearest host View above the words.
    let box = caption.parent;
    while (box && (box.type as unknown) !== 'View') {
      box = box.parent;
    }
    expect(box).toBeTruthy();
    const boxStyle = flattenedStyle(box!);
    expect(boxStyle).toMatchObject({
      paddingTop: neutralTheme.light.space.s2,
      paddingHorizontal: neutralTheme.light.space.s3,
    });
    expect(boxStyle.paddingVertical).toBeUndefined();
  });

  it('uncontrolled: Previous/Next move through the gallery, stop at the ends, and report onIndexChange', () => {
    const onIndexChange = jest.fn();
    const {tree} = mount({onIndexChange});
    expectAccessible(findByTestID(tree.root, 'l-previous'), {
      state: {disabled: true},
    });
    press(findByTestID(tree.root, 'l-next'));
    press(findByTestID(tree.root, 'l-next'));
    expect(media(tree).props.source).toEqual({uri: 'three.png'});
    expectAccessible(findByTestID(tree.root, 'l-next'), {
      state: {disabled: true},
    });
    press(findByTestID(tree.root, 'l-previous'));
    expect(onIndexChange.mock.calls).toEqual([[1], [2], [1]]);
  });

  it('controlled index wins; defaultIndex starts an uncontrolled gallery (clamped)', () => {
    const onIndexChange = jest.fn();
    const controlled = mount({index: 2, onIndexChange});
    press(findByTestID(controlled.tree.root, 'l-previous'));
    expect(onIndexChange).toHaveBeenCalledWith(1);
    expect(media(controlled.tree).props.source).toEqual({uri: 'three.png'});
    expect(media(mount({defaultIndex: 9}).tree).props.source).toEqual({
      uri: 'three.png',
    });
  });

  it('a single item: no counter and no Previous/Next', () => {
    const {tree} = mount({media: [GALLERY[0] as LightboxMedia]});
    expect(queryByTestID(tree.root, 'l-next')).toBeNull();
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.children.includes('1 / 1'),
      ),
    ).toHaveLength(0);
  });

  it('Close, Android back and the escape gesture close it; Close is the localized close word', () => {
    const {tree, onOpenChange} = mount();
    expectAccessible(findByTestID(tree.root, 'l-close'), {
      role: 'button',
      label: EN_US_STRINGS.close,
    });
    press(findByTestID(tree.root, 'l-close'));
    act(() => modal(tree)[0]?.props.onRequestClose());
    act(() => findByTestID(tree.root, 'l').props.onAccessibilityEscape());
    expect(onOpenChange.mock.calls).toEqual([[false], [false], [false]]);
  });

  it('hasZoom: images sit in a zooming ScrollView (up to 3×); video items show their alt text, not a player', () => {
    const zoom = mount({hasZoom: true});
    const scroll = zoom.tree.root.find(
      node => (node.type as unknown) === 'RCTScrollView',
    );
    expect(scroll.props).toMatchObject({
      maximumZoomScale: LIGHTBOX_MAX_ZOOM,
      minimumZoomScale: 1,
    });
    const video = mount({
      media: [{src: 'v', alt: 'Walkthrough', type: 'video'}],
      hasAutoPlay: true,
    });
    expectAccessible(media(video.tree), {role: 'image', label: 'Walkthrough'});
    expect(findByText(video.tree.root, 'Walkthrough')).toBeTruthy();
  });

  it('hasZoom (iOS): each item gets its own zooming ScrollView, so a zoom resets to 1× on Previous and Next', () => {
    const {tree} = mount({hasZoom: true});
    const scroll = () =>
      tree.root.find(node => (node.type as unknown) === 'RCTScrollView');
    const first = scroll();
    press(findByTestID(tree.root, 'l-next'));
    const second = scroll();
    expect(second).not.toBe(first);
    expect(second.props).toMatchObject({
      maximumZoomScale: LIGHTBOX_MAX_ZOOM,
      minimumZoomScale: 1,
    });
    press(findByTestID(tree.root, 'l-previous'));
    expect(scroll()).not.toBe(second);
  });

  it('base props on the container; isHidden keeps it mounted, hidden, with no window; announces nothing', () => {
    const {tree} = mount({isHidden: true});
    expect(modal(tree)).toHaveLength(0);
    expect(findByTestID(tree.root, 'l').props.nativeID).toBe('l');
    expect(flattenedStyle(findByTestID(tree.root, 'l')).display).toBe('none');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    // The counter's words (body text); the caption's large line height is the same 28 dp in both themes.
    expectTwoThemes(
      <Lightbox id="l" isOpen onOpenChange={() => undefined} media={GALLERY} />,
      root => [findByTestID(root, 'l'), findByText(root, '1 / 3')],
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(
        <Lightbox
          id="l"
          isOpen
          onOpenChange={() => undefined}
          media={GALLERY}
        />,
      );
    });
    expect(findByTestID(bare.root, 'l')).toBeTruthy();
  });
});
