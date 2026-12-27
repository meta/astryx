// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Lightbox — a full-screen viewer for images (and video items) with gallery navigation (core Lightbox).
 * @input isOpen, onOpenChange, media (an array; one item is a single view), index, onIndexChange, defaultIndex,
 *   hasZoom, hasAutoPlay; id/isHidden
 * @output An RN `Modal` (full screen, under the system bars) with a top bar (counter, Close), the active media, the
 *   caption and, for two or more items, Previous/Next
 * @position Opened from a thumbnail or a media tile
 * RN/system control: RN `Modal` (native-first full-screen window; Android back as onRequestClose) and RN `Image`
 *   (`resizeMode="contain"`). Zoom (`hasZoom`): on iOS, UIScrollView's pinch zoom (RN ScrollView); on Android, the
 *   platform's native zoom pager (controls capability: pinch, double tap, pan while zoomed, swipe between items at 1×,
 *   a pan past a zoomed image's edge turns the page). RN ships no video
 *   view, so a video item shows a play mark and its alt text in a frame and `hasAutoPlay` has nothing to start
 *   (examples' gaps). The backdrop is opaque black.
 * media: core takes one object or an array; the generated contract takes the array (typeOverrides, upstream gap).
 * Index: controlled by `index` + `onIndexChange`, or uncontrolled from `defaultIndex`; Previous/Next stop at the ends.
 * Dismissal: Close, Android back, the VoiceOver escape gesture.
 */
import React from 'react';
import {Image, Modal, ScrollView, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {baseTargetProps} from '../internal/base';
import {useWindowInsetsSnapshot, WindowInsetsRestore} from '../platform/insets';
import {Text} from '../Text/Text';
import {MediaTheme} from '../theme/MediaTheme';
import type {LightboxCoreProps, LightboxMedia} from './Lightbox.contract';
import {LIGHTBOX_MAX_ZOOM, useLightboxStyles} from './Lightbox.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {OverMaterialContext} from '../internal/overMaterial';
import {isAndroid, isIOS} from '../platform/constants';
import {ModalWindow} from '../internal/modalWindow';
import {AnnounceWindow} from '../Layer/internal/context';
import {useNativeZoomPager} from '../platform/gestures/zoomPager';
import {LightboxZoomPager} from './internal/LightboxZoomPager';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type LightboxProps = LightboxCoreProps & RNBaseProps;

function clampIndex(value: number, count: number): number {
  return Math.min(Math.max(0, Math.trunc(value)), Math.max(0, count - 1));
}

function MediaView({
  item,
  hasZoom,
  hasAutoPlay,
  testID,
}: {
  item: LightboxMedia;
  hasZoom: boolean;
  hasAutoPlay: boolean;
  testID?: string | undefined;
}): React.JSX.Element {
  const styles = useLightboxStyles();
  if (item.type === 'video') {
    // No RN video view: the frame draws a play mark and names the video, and hasAutoPlay has no player to start (a
    // listed gap).
    // eslint-disable-next-line no-void -- read on purpose so the gap stays visible to the contract usage check
    void hasAutoPlay;
    return (
      <View
        style={styles.media.video}
        {...screenReaderElementProps()}
        accessibilityRole="image"
        accessibilityLabel={item.alt}
        {...(testID !== undefined ? {testID} : null)}>
        <Icon icon="play" size="lg" />
        <Text>{item.alt}</Text>
      </View>
    );
  }
  const image = (
    <Image
      source={{uri: item.src}}
      resizeMode="contain"
      style={styles.media.image}
      {...screenReaderElementProps()}
      accessibilityRole="image"
      accessibilityLabel={item.alt}
      {...(testID !== undefined ? {testID} : null)}
    />
  );
  if (!hasZoom) {
    return image;
  }
  return (
    <ScrollView
      contentContainerStyle={styles.media.zoom}
      maximumZoomScale={LIGHTBOX_MAX_ZOOM}
      minimumZoomScale={1}
      centerContent
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}>
      {image}
    </ScrollView>
  );
}

export function Lightbox({
  isOpen,
  onOpenChange,
  media,
  index,
  onIndexChange,
  hasZoom = false,
  defaultIndex = 0,
  hasAutoPlay = false,
  id,
  isHidden,
}: LightboxProps): React.JSX.Element | null {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Lightbox', inspectBase);
  const styles = useLightboxStyles();
  const strings = useStrings();
  // The window's insets: the viewer's Modal spans the window even inside a natively padded screen.
  const windowInsets = useWindowInsetsSnapshot();
  const insets = windowInsets.insets;
  const count = media.length;
  const [own, setOwn] = React.useState(() => clampIndex(defaultIndex, count));
  const current = clampIndex(index ?? own, count);
  const item = media[current];
  const go = (next: number) => {
    const target = clampIndex(next, count);
    if (target === current) {
      return;
    }
    if (index === undefined) {
      setOwn(target);
    }
    onIndexChange?.(target);
  };
  const close = () => onOpenChange(false);
  const isGallery = count > 1;
  const counter = `${formatNumber(strings, current + 1)} / ${formatNumber(strings, count)}`;
  const idFor = (part: string) =>
    id !== undefined ? {id: `${id}-${part}`} : null;
  const base = baseTargetProps(inspectBase);
  // Android zooms through the native zoom pager (React Native's ScrollView zoom is iOS-only); without it, no zoom.
  const ZoomPagerHost = useNativeZoomPager();
  const androidZoom =
    hasZoom && isAndroid() && ZoomPagerHost !== null ? ZoomPagerHost : null;
  const mediaTestID = id !== undefined ? `${id}-media` : undefined;

  // Physical on purpose: the insets are the screen's physical edges (the app's adapter).
  const inset = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  };
  const viewer = (
    <View
      {...base}
      accessibilityViewIsModal
      onAccessibilityEscape={close}
      style={[styles.root.box, inset, base.style]}>
      <MediaTheme mode="dark">
        <View style={styles.bar.top}>
          <View style={styles.counter.box}>
            {isGallery ? <Text>{counter}</Text> : null}
          </View>
          <IconButton
            label={strings.close}
            icon="close"
            variant="ghost"
            onClick={close}
            {...idFor('close')}
          />
        </View>
        <View style={styles.media.area}>
          {androidZoom !== null ? (
            <LightboxZoomPager
              Host={androidZoom}
              media={media}
              index={current}
              onIndexChange={go}
              renderItem={(page, isCurrent) => (
                <MediaView
                  item={page}
                  hasZoom={false}
                  hasAutoPlay={hasAutoPlay}
                  testID={isCurrent ? mediaTestID : undefined}
                />
              )}
              testID={id !== undefined ? `${id}-zoom` : undefined}
            />
          ) : item ? (
            // Keyed by item: each item opens at 1× (a zoom never carries over to the next item, as in Photos).
            <MediaView
              key={current}
              item={item}
              hasZoom={hasZoom && !isAndroid()}
              hasAutoPlay={hasAutoPlay}
              testID={mediaTestID}
            />
          ) : null}
        </View>
        {item?.caption !== undefined && item.caption !== null ? (
          <View style={styles.caption.box}>
            {typeof item.caption === 'string' ? (
              <Text type="large">{item.caption}</Text>
            ) : (
              item.caption
            )}
          </View>
        ) : null}
        {isGallery ? (
          <View style={styles.bar.nav}>
            <IconButton
              label={strings.previous}
              icon="chevronLeft"
              variant="ghost"
              isDisabled={current === 0}
              onClick={() => go(current - 1)}
              {...idFor('previous')}
            />
            <IconButton
              label={strings.next}
              icon="chevronRight"
              variant="ghost"
              isDisabled={current === count - 1}
              onClick={() => go(current + 1)}
              {...idFor('next')}
            />
          </View>
        ) : null}
      </MediaTheme>
    </View>
  );

  if (isHidden === true) {
    return isOpen ? viewer : null;
  }
  // A full-screen surface of its own: what it holds is not over a sheet's material (the context crosses portals).
  const windowContent = (
    <OverMaterialContext.Provider value={false}>
      <WindowInsetsRestore value={windowInsets}>{viewer}</WindowInsetsRestore>
    </OverMaterialContext.Provider>
  );
  // iOS: the library's window (the presentation host's over-full-screen presentation, internal/modalWindow), never React
  // Native's Modal, whose window can outlive its owner. Android: React Native's Modal, with the window's own assertive
  // announcement region.
  if (isIOS()) {
    return (
      <ModalWindow isPresented={isOpen} animation="fade" onRequestClose={close}>
        {windowContent}
      </ModalWindow>
    );
  }
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}>
      <AnnounceWindow>{windowContent}</AnnounceWindow>
    </Modal>
  );
}
