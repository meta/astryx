// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Image. These tests check what the view tree sets (frame, layers, load/error wiring, accessibility properties), not
 * what VoiceOver or TalkBack read, what a device draws, or how React Native's loader behaves on a network.
 */
import React from 'react';
import {Image as RNImage, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {
  IMAGE_VIEW_NAME,
  mockPlatform,
  resetPlatformForTesting,
} from '../../platform/src/testing/index';
import {Image} from './Image';
import {IMAGE_CONTRACT} from './Image.contract';
import {examples} from './Image.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderImage(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'img'), a: a as Astryx};
}

const picture = (root: ReactTestInstance) => root.findAllByType(RNImage)[0];
const layers = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      flattenedStyle(node).position === 'absolute',
  );

describe('Image', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: cover by default; contain; fill stretches; none centres; scale-down fits; radius none by default', () => {
    expect(IMAGE_CONTRACT.core.fit?.default).toBe('cover');
    expect(IMAGE_CONTRACT.core.radius?.default).toBe('none');
    expect(
      picture(
        renderImage(<Image id="img" src="https://example.com/a.jpg" alt="A" />)
          .root,
      )?.props.resizeMode,
    ).toBe('cover');
    expect(
      picture(
        renderImage(
          <Image
            id="img"
            src="https://example.com/a.jpg"
            alt="A"
            fit="contain"
          />,
        ).root,
      )?.props.resizeMode,
    ).toBe('contain');
    expect(
      picture(
        renderImage(
          <Image id="img" src="https://example.com/a.jpg" alt="A" fit="fill" />,
        ).root,
      )?.props.resizeMode,
    ).toBe('stretch');
    expect(
      picture(
        renderImage(
          <Image id="img" src="https://example.com/a.jpg" alt="A" fit="none" />,
        ).root,
      )?.props.resizeMode,
    ).toBe('center');
    expect(
      picture(
        renderImage(
          <Image
            id="img"
            src="https://example.com/a.jpg"
            alt="A"
            fit="scale-down"
          />,
        ).root,
      )?.props.resizeMode,
    ).toBe('contain');
    expect(
      picture(
        renderImage(<Image id="img" src="https://example.com/a.jpg" alt="A" />)
          .root,
      )?.props.source,
    ).toEqual({uri: 'https://example.com/a.jpg'});
  });

  it('frame: ratio sets the aspect ratio; unset fills the parent; radius from tokens', () => {
    const {root, a} = renderImage(
      <Image id="img" src="x" alt="" ratio={0.8} radius="container" />,
    );
    expect(flattenedStyle(root).aspectRatio).toBe(0.8);
    expect(flattenedStyle(root).borderRadius).toBe(a.tokens.radius.container);
    expect(flattenedStyle(root).overflow).toBe('hidden');
    const fill = renderImage(<Image id="img" src="x" alt="" />).root;
    expect(flattenedStyle(fill)).toMatchObject({
      width: '100%',
      height: '100%',
      borderRadius: a.tokens.radius.none,
    });
    for (const radius of ['inner', 'element', 'full'] as const) {
      expect(
        flattenedStyle(
          renderImage(<Image id="img" src="x" alt="" radius={radius} />).root,
        ).borderRadius,
      ).toBe(a.tokens.radius[radius]);
    }
  });

  it('loading: the skeleton fill covers the frame until onLoad; then it goes and onLoad is called once', () => {
    const onLoad = jest.fn();
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        onLoad={onLoad}
      />,
    );
    expect(
      layers(root).map(node => flattenedStyle(node).backgroundColor),
    ).toEqual([a.tokens.color.skeleton]);
    expectAccessible(root, {role: 'image', label: 'A', state: {busy: true}});
    act(() => picture(root)?.props.onLoad({nativeEvent: {}}));
    expect(layers(root)).toEqual([]);
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoad.mock.calls[0]).toEqual([
      {width: 0, height: 0, isAnimated: false, cacheType: 'unknown'},
    ]);
    expectAccessible(root, {role: 'image', label: 'A', state: {busy: false}});
  });

  it('React Native Image path: a hash placeholder shows the skeleton', () => {
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        placeholder={{thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI'}}
      />,
    );
    expect(
      layers(root).map(node => flattenedStyle(node).backgroundColor),
    ).toEqual([a.tokens.color.skeleton]);
  });

  it('custom placeholder replaces the skeleton', () => {
    const {root} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        placeholder={<Text>wait</Text>}
      />,
    );
    expect(findByText(root, 'wait')).toBeTruthy();
  });

  it('failure: the default fallback (muted frame + glyph) replaces the picture; onError called; hint says unavailable', () => {
    const onError = jest.fn();
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="Harbour"
        onError={onError}
      />,
    );
    act(() => picture(root)?.props.onError({nativeEvent: {error: 'x'}}));
    expect(picture(root)).toBeUndefined();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]).toEqual([{reason: 'network', message: 'x'}]);
    const fallback = layers(root)[0] as ReactTestInstance;
    expect(flattenedStyle(fallback).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    expect(
      fallback.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).borderColor === a.tokens.color.iconSecondary,
      ),
    ).toHaveLength(1);
    expectAccessible(root, {
      role: 'image',
      label: 'Harbour',
      hint: 'Image not available',
    });
  });

  it('an empty source draws the fallback at once (no picture, no onError); a custom fallback is used', () => {
    const onError = jest.fn();
    const {root} = renderImage(
      <Image
        id="img"
        src="  "
        alt="A"
        onError={onError}
        fallback={<Text>art</Text>}
      />,
    );
    expect(picture(root)).toBeUndefined();
    expect(findByText(root, 'art')).toBeTruthy();
    expect(onError).not.toHaveBeenCalled();
  });

  it('a new source starts loading again after a failure', () => {
    const tree = renderWithTheme(
      <Image id="img" src="https://example.com/a.jpg" alt="A" />,
    );
    act(() => tree.root.findByType(RNImage).props.onError({nativeEvent: {}}));
    expect(tree.root.findAllByType(RNImage)).toHaveLength(0);
    act(() =>
      tree.update(
        themedElement(
          <Image id="img" src="https://example.com/b.jpg" alt="A" />,
        ),
      ),
    );
    expect(tree.root.findAllByType(RNImage)).toHaveLength(1);
    expectAccessible(findByTestID(tree.root, 'img'), {
      role: 'image',
      label: 'A',
      state: {busy: true},
    });
    act(() => tree.unmount());
  });

  it('decorative: an empty alt hides the frame from screen readers', () => {
    const {root} = renderImage(<Image id="img" src="x" alt="" />);
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(picture(root)?.props.accessible).toBe(false);
  });

  it('base props: id → testID/nativeID on the frame; isHidden hides it', () => {
    const {root} = renderImage(<Image id="img" src="x" alt="A" />);
    expect(root.props.nativeID).toBe('img');
    const hidden = renderImage(
      <Image id="img" src="x" alt="A" isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('two themes: the placeholder and the fallback read the theme; renders with no provider', () => {
    expectTwoThemes(<Image id="img" src="x" alt="A" />, root =>
      layers(findByTestID(root, 'img')),
    );
    expectTwoThemes(<Image id="img" src="" alt="A" />, root =>
      layers(findByTestID(root, 'img')),
    );
    let bare: renderer.ReactTestRenderer | undefined;
    act(() => {
      bare = renderer.create(<Image src="" alt="A" />);
    });
    expect(bare?.toJSON()).not.toBeNull();
    act(() => bare?.unmount());
  });
});

describe('Image on the platform image view', () => {
  const host = (root: ReactTestInstance) =>
    root.findAll(node => String(node.type) === IMAGE_VIEW_NAME)[0];
  const loaded = (cacheType: string) => ({
    nativeEvent: {width: 40, height: 30, isAnimated: false, cacheType},
  });
  beforeEach(() => mockPlatform({views: {NativeImageView: true}}));
  afterEach(() => {
    resetPlatformForTesting();
    jest.useRealTimers();
  });

  it('draws through the native view with the props mapped; no React Native Image', () => {
    const {root} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        fit="scale-down"
        position="top right"
        cachePolicy="disk"
        priority="high"
        autoplay={false}
        transition={120}
      />,
    );
    expect(picture(root)).toBeUndefined();
    expect(host(root)?.props).toMatchObject({
      uri: 'https://example.com/a.jpg',
      fit: 'scaleDown',
      positionX: 1,
      positionY: 0,
      transitionDuration: 120,
      priority: 'high',
      cachePolicy: 'disk',
      autoplay: false,
      accessible: false,
    });
    const defaults = host(
      renderImage(
        <Image
          id="img"
          src="https://example.com/a.jpg"
          alt="A"
          position={{x: 0.25, y: 2}}
        />,
      ).root,
    );
    expect(defaults?.props).toMatchObject({
      fit: 'cover',
      positionX: 0.25,
      positionY: 1,
      transitionDuration: 200,
      priority: 'normal',
      cachePolicy: 'memoryDisk',
      autoplay: true,
    });
  });

  it('the placeholder stays under the picture for its fade, then goes; onLoad gets the picture info', () => {
    jest.useFakeTimers();
    const onLoad = jest.fn();
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        onLoad={onLoad}
      />,
    );
    expect(
      layers(root).map(node => flattenedStyle(node).backgroundColor),
    ).toEqual([a.tokens.color.skeleton]);
    act(() => host(root)?.props.onImageLoad(loaded('network')));
    expect(onLoad).toHaveBeenCalledWith({
      width: 40,
      height: 30,
      isAnimated: false,
      cacheType: 'network',
    });
    expectAccessible(root, {role: 'image', label: 'A', state: {busy: false}});
    expect(layers(root)).toHaveLength(1);
    act(() => jest.advanceTimersByTime(200));
    expect(layers(root)).toEqual([]);
  });

  it('a picture from memory (or transition 0) drops the placeholder at once', () => {
    const memory = renderImage(
      <Image id="img" src="https://example.com/a.jpg" alt="A" />,
    ).root;
    act(() => host(memory)?.props.onImageLoad(loaded('memory')));
    expect(layers(memory)).toEqual([]);
    const instant = renderImage(
      <Image id="img" src="https://example.com/a.jpg" alt="A" transition={0} />,
    ).root;
    act(() => host(instant)?.props.onImageLoad(loaded('disk')));
    expect(layers(instant)).toEqual([]);
  });

  it('failure: the fallback and onError with the reason', () => {
    const onError = jest.fn();
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        onError={onError}
      />,
    );
    act(() =>
      host(root)?.props.onImageError({
        nativeEvent: {reason: 'unreadable', message: 'bad'},
      }),
    );
    expect(onError).toHaveBeenCalledWith({
      reason: 'unreadable',
      message: 'bad',
    });
    expect(host(root)).toBeUndefined();
    expect(
      flattenedStyle(layers(root)[0] as ReactTestInstance).backgroundColor,
    ).toBe(a.tokens.color.backgroundMuted);
  });

  it("a namespaced runtime's not-allowed moves the picture to React Native's Image, silently, and later Images skip the view", () => {
    const onError = jest.fn();
    const {root} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        onError={onError}
      />,
    );
    act(() =>
      host(root)?.props.onImageError({
        nativeEvent: {reason: 'not-allowed', message: ''},
      }),
    );
    expect(onError).not.toHaveBeenCalled();
    expect(picture(root)?.props.source).toEqual({
      uri: 'https://example.com/a.jpg',
    });
    expect(
      host(
        renderImage(<Image id="img" src="https://example.com/b.jpg" alt="B" />)
          .root,
      ),
    ).toBeUndefined();
  });

  it('a blurhash or thumbhash placeholder goes to the native view, which draws it (no skeleton layer)', () => {
    const blur = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        placeholder={{blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj'}}
      />,
    ).root;
    expect(host(blur)?.props).toMatchObject({
      blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
    });
    expect(host(blur)?.props.thumbhash).toBeUndefined();
    expect(layers(blur)).toEqual([]);
    const thumb = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        placeholder={{thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI'}}
      />,
    ).root;
    expect(host(thumb)?.props).toMatchObject({
      thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI',
    });
  });

  it('a hash placeholder on a binary without the feature shows the skeleton', () => {
    mockPlatform({views: {NativeImageView: true}, contractFeatures: []});
    const {root, a} = renderImage(
      <Image
        id="img"
        src="https://example.com/a.jpg"
        alt="A"
        placeholder={{blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj'}}
      />,
    );
    expect(host(root)?.props.blurhash).toBeUndefined();
    expect(
      layers(root).map(node => flattenedStyle(node).backgroundColor),
    ).toEqual([a.tokens.color.skeleton]);
  });

  it("a source the view does not load renders React Native's Image", () => {
    const {root} = renderImage(
      <Image id="img" src="asset-library://x" alt="A" />,
    );
    expect(host(root)).toBeUndefined();
    expect(picture(root)?.props.source).toEqual({uri: 'asset-library://x'});
  });
});
