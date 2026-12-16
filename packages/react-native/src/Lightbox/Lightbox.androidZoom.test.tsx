// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Lightbox `hasZoom` wiring per platform: on Android the media sits in the native zoom pager (a stand-in host here) with
 * the gallery's count and index, and the pager's settled page drives `onIndexChange`; iOS keeps ScrollView zoom. These
 * tests check the props the view tree passes, not how pinch, double tap, pan or swipe behave on a device.
 */
import React from 'react';
import {Image, Platform, View} from 'react-native';
import type {ReactTestRenderer} from 'react-test-renderer';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, findByText, press} from '../../test/tree';
import type {NativeZoomPagerProps} from '../../platform/src/index';
import {Lightbox, type LightboxProps} from './Lightbox';
import type {LightboxMedia} from './Lightbox.contract';
import {LIGHTBOX_DOUBLE_TAP_ZOOM, LIGHTBOX_MAX_ZOOM} from './Lightbox.styles';
import {containFit} from './internal/LightboxZoomPager';

function ZoomPagerHost(props: NativeZoomPagerProps): React.JSX.Element {
  return <View testID={props.testID}>{props.children}</View>;
}
let mockHost: React.ComponentType<NativeZoomPagerProps> | null = ZoomPagerHost;
jest.mock('../platform/gestures/zoomPager', () => ({
  ...jest.requireActual('../platform/gestures/zoomPager'),
  useNativeZoomPager: () => mockHost,
}));

const GALLERY: LightboxMedia[] = [
  {src: 'one.png', alt: 'First'},
  {src: 'two.png', alt: 'Second'},
  {src: 'clip', alt: 'Clip', type: 'video'},
];
const original = Platform.OS;
const setOS = (os: typeof Platform.OS) =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
afterEach(() => {
  setOS(original);
  mockHost = ZoomPagerHost;
});

function mount(props: Partial<LightboxProps> = {}) {
  const tree = renderWithTheme(
    <Lightbox
      id="l"
      isOpen
      onOpenChange={() => undefined}
      media={GALLERY}
      hasZoom
      {...props}
    />,
  );
  // The pager mounts once the media area has a size.
  act(() =>
    findByTestID(tree.root, 'l-zoom-area').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 600}},
    }),
  );
  return tree;
}
const pager = (tree: ReactTestRenderer) => tree.root.findByType(ZoomPagerHost);
const scrolls = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'RCTScrollView');

describe('Lightbox hasZoom on Android', () => {
  beforeEach(() => {
    setOS('android');
    // The images' own sizes answer at once (inside the render's act), as 64 × 36 pictures.
    jest
      .spyOn(Image, 'getSize')
      .mockImplementation((_uri, success) => success(64, 36));
  });
  afterEach(() => jest.restoreAllMocks());

  it('the native zoom pager holds the gallery: count, index, the media area as viewport, 3× max, double tap to 2×, no dismiss drag', () => {
    const tree = mount({defaultIndex: 1});
    const props = pager(tree).props as NativeZoomPagerProps;
    expect([props.count, props.index, props.viewport]).toEqual([
      3,
      1,
      {width: 360, height: 600},
    ]);
    expect([props.metrics.zoomMax, props.metrics.doubleTapZoom]).toEqual([
      LIGHTBOX_MAX_ZOOM,
      LIGHTBOX_DOUBLE_TAP_ZOOM,
    ]);
    expect(props.metrics.dismissDistance).toBeGreaterThan(10000);
    // The current image's page is its contain-fit frame, so a zoomed image pans to its own edges.
    expect(props.contentSize).toEqual({width: 360, height: 202.5});
    expect(scrolls(tree)).toHaveLength(0);
    // The current page's image keeps its id and name; the neighbours are mounted for the swipe.
    expect(findByTestID(tree.root, 'l-media').props).toMatchObject({
      accessibilityLabel: 'Second',
      source: {uri: 'two.png'},
    });
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'Image'),
    ).toHaveLength(2);
  });

  it('a swipe the pager settles turns the gallery (counter, onIndexChange); Previous and Next move the pager', () => {
    const onIndexChange = jest.fn();
    const tree = mount({onIndexChange});
    act(() =>
      (pager(tree).props as NativeZoomPagerProps).onIndexChange({index: 1}),
    );
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    expect(findByText(tree.root, '2 / 3')).toBeTruthy();
    expect((pager(tree).props as NativeZoomPagerProps).index).toBe(1);
    press(findByTestID(tree.root, 'l-next'));
    expect((pager(tree).props as NativeZoomPagerProps).index).toBe(2);
  });

  it('a video page pages but does not zoom', () => {
    const tree = mount({defaultIndex: 2});
    const {metrics} = pager(tree).props as NativeZoomPagerProps;
    expect([
      metrics.zoomMax,
      metrics.doubleTapZoom,
      metrics.pinchSlack,
    ]).toEqual([1, 1, 0]);
  });

  it('without the native pager (no controls capability) or without hasZoom: the plain image, no pager', () => {
    mockHost = null;
    const bare = renderWithTheme(
      <Lightbox
        id="l"
        isOpen
        onOpenChange={() => undefined}
        media={GALLERY}
        hasZoom
      />,
    );
    expect(bare.root.findAllByType(ZoomPagerHost)).toHaveLength(0);
    expect(scrolls(bare)).toHaveLength(0);
    mockHost = ZoomPagerHost;
    const off = renderWithTheme(
      <Lightbox id="l" isOpen onOpenChange={() => undefined} media={GALLERY} />,
    );
    expect(off.root.findAllByType(ZoomPagerHost)).toHaveLength(0);
  });
});

describe('Lightbox hasZoom on iOS', () => {
  beforeEach(() => setOS('ios'));

  it('stays ScrollView zoom, with no pager', () => {
    const tree = renderWithTheme(
      <Lightbox
        id="l"
        isOpen
        onOpenChange={() => undefined}
        media={GALLERY}
        hasZoom
      />,
    );
    expect(tree.root.findAllByType(ZoomPagerHost)).toHaveLength(0);
    expect(scrolls(tree)[0]?.props).toMatchObject({
      maximumZoomScale: LIGHTBOX_MAX_ZOOM,
      minimumZoomScale: 1,
    });
  });
});

describe('containFit', () => {
  it('fits an image inside the area keeping its shape; the whole area until the size is known', () => {
    expect(
      containFit({width: 64, height: 36}, {width: 360, height: 600}),
    ).toEqual({width: 360, height: 202.5});
    expect(
      containFit({width: 100, height: 400}, {width: 360, height: 600}),
    ).toEqual({width: 150, height: 600});
    expect(containFit(undefined, {width: 360, height: 600})).toEqual({
      width: 360,
      height: 600,
    });
  });
});
