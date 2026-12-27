// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Lightbox's zoom on Android: the platform's native zoom pager (`AstryxZoomPager`, controls capability) around a strip of
 * the current item and its neighbours. Pinch zooms about the fingers, a double tap zooms to the tapped point (and back
 * out), one finger pans a zoomed image with a rubber band at its edges, and at 1× a horizontal swipe turns the page; a
 * pan carried well past a zoomed image's edge turns the page too. Every frame runs on the UI thread: the native view
 * drives the strip offset and the current page's scale and offset through Animated's native driver, and JavaScript hears
 * only the settled page. Vertical drags do nothing (the viewer closes from Close and Android back, as on iOS).
 *
 * The page an image fills is its contain-fit frame in the media area (from the image's own size once it is known, the
 * whole area before that), so a zoomed image pans to its own edges and never into the letterbox. Video items page but
 * do not zoom. Lightbox renders this only where `useNativeZoomPager()` returns the view; elsewhere Android shows the
 * image unzoomed.
 */
import React from 'react';
import {Animated, Image, StyleSheet, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {
  NativeZoomPagerProps,
  ZoomPagerMetrics,
  ZoomSize,
} from '../../../platform/src/index';
import {useMotion} from '../../platform/useMotion';
import {useAstryx} from '../../theme/useAstryx';
import type {LightboxMedia} from '../Lightbox.contract';
import {LIGHTBOX_DOUBLE_TAP_ZOOM, LIGHTBOX_MAX_ZOOM} from '../Lightbox.styles';

/** The gesture's fixed numbers (dp, dp/ms, ms); the motion durations come from the theme. */
const METRICS: Omit<ZoomPagerMetrics, 'slop' | 'pageMs' | 'zoomMs'> = {
  zoomMax: LIGHTBOX_MAX_ZOOM,
  doubleTapZoom: LIGHTBOX_DOUBLE_TAP_ZOOM,
  pinchSlack: 0.6,
  rubber: 0.35,
  pageShare: 0.18,
  pageFling: 0.45,
  // No drag-to-dismiss: a release line and fling no drag reaches.
  dismissDistance: 1e6,
  dismissFling: 1e6,
  panPageShare: 0.22,
  dragMinScale: 1,
  doubleTapMs: 260,
};
/** A page that must not zoom (a video item): the scale stays at 1×. */
const NO_ZOOM = {zoomMax: 1, doubleTapZoom: 1, pinchSlack: 0} as const;

/** `content` scaled to fit inside `box`, keeping its aspect ratio. */
export function containFit(
  content: ZoomSize | undefined,
  box: ZoomSize,
): ZoomSize {
  if (
    !content ||
    content.width <= 0 ||
    content.height <= 0 ||
    box.width <= 0 ||
    box.height <= 0
  ) {
    return box;
  }
  const k = Math.min(box.width / content.width, box.height / content.height);
  return {width: content.width * k, height: content.height * k};
}

export interface LightboxZoomPagerProps {
  readonly Host: React.ComponentType<NativeZoomPagerProps>;
  readonly media: ReadonlyArray<LightboxMedia>;
  readonly index: number;
  readonly onIndexChange: (index: number) => void;
  readonly renderItem: (
    item: LightboxMedia,
    isCurrent: boolean,
  ) => React.ReactNode;
  readonly testID?: string | undefined;
}

export function LightboxZoomPager({
  Host,
  media,
  index,
  onIndexChange,
  renderItem,
  testID,
}: LightboxZoomPagerProps): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const dir: 1 | -1 = a.isRTL ? -1 : 1;
  const [viewport, setViewport] = React.useState<ZoomSize>({
    width: 0,
    height: 0,
  });
  const [sizes, setSizes] = React.useState<Readonly<Record<string, ZoomSize>>>(
    {},
  );
  const [strip] = React.useState(() => new Animated.Value(0));
  const [zoomScale] = React.useState(() => new Animated.Value(1));
  const [zoomX] = React.useState(() => new Animated.Value(0));
  const [zoomY] = React.useState(() => new Animated.Value(0));
  const [dragX] = React.useState(() => new Animated.Value(0));
  const [dragY] = React.useState(() => new Animated.Value(0));
  const live = React.useRef({index, onIndexChange});
  live.current = {index, onIndexChange};

  // Each image's own size, once, for its contain-fit page.
  React.useEffect(() => {
    let isMounted = true;
    for (const item of media) {
      if (item.type === 'video' || sizes[item.src] !== undefined) {
        continue;
      }
      try {
        Image.getSize(
          item.src,
          (width, height) => {
            if (isMounted) {
              setSizes(known =>
                known[item.src]
                  ? known
                  : {...known, [item.src]: {width, height}},
              );
            }
          },
          () => undefined,
        );
      } catch {
        // No size: the page stays the whole area.
      }
    }
    return () => {
      isMounted = false;
    };
  }, [media, sizes]);

  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setViewport(old =>
      old.width === width && old.height === height ? old : {width, height},
    );
  };
  const onNativeIndex = React.useCallback(({index: next}: {index: number}) => {
    if (next !== live.current.index) {
      live.current.onIndexChange(next);
    }
  }, []);
  const noop = React.useCallback(() => undefined, []);

  const current = media[index];
  const isVideo = current?.type === 'video';
  const contentOf = (item: LightboxMedia | undefined) =>
    item && item.type !== 'video'
      ? containFit(sizes[item.src], viewport)
      : viewport;
  const metrics = React.useMemo<ZoomPagerMetrics>(
    () => ({
      ...METRICS,
      ...(isVideo ? NO_ZOOM : null),
      slop: a.tokens.space.s2,
      pageMs: a.tokens.motion.fast * 1.5,
      zoomMs: a.tokens.motion.medium,
    }),
    [isVideo, a.tokens.space.s2, a.tokens.motion.fast, a.tokens.motion.medium],
  );

  const pages: React.JSX.Element[] = [];
  if (viewport.width > 0) {
    for (
      let i = Math.max(0, index - 1);
      i <= Math.min(media.length - 1, index + 1);
      i++
    ) {
      const item = media[i]!;
      const page = contentOf(item);
      const isCurrent = i === index;
      pages.push(
        <View
          key={`${i}:${item.src}`}
          pointerEvents="none"
          style={[
            styles.page,
            {
              width: viewport.width,
              height: viewport.height,
              transform: [{translateX: i * viewport.width * dir}],
            },
          ]}>
          {/* Keyed by role: a view the native driver moved keeps its last transform after its style drops the values, so
              a page that stops being the current one gets a fresh view. */}
          <Animated.View
            key={isCurrent ? 'current' : 'neighbour'}
            style={[
              {width: page.width, height: page.height},
              isCurrent
                ? {
                    transform: [
                      {translateX: zoomX},
                      {translateY: zoomY},
                      {scale: zoomScale},
                    ],
                  }
                : null,
            ]}>
            {renderItem(item, isCurrent)}
          </Animated.View>
        </View>,
      );
    }
  }

  return (
    <View
      style={styles.fill}
      onLayout={onLayout}
      {...(testID !== undefined ? {testID: `${testID}-area`} : null)}>
      {viewport.width > 0 ? (
        <Host
          count={media.length}
          index={index}
          viewport={viewport}
          contentSize={contentOf(current)}
          isRTL={a.isRTL}
          isReduceMotion={motion.reduced}
          isEnabled
          metrics={metrics}
          strip={strip}
          zoomScale={zoomScale}
          zoomX={zoomX}
          zoomY={zoomY}
          dragX={dragX}
          dragY={dragY}
          onIndexChange={onNativeIndex}
          onDismiss={noop}
          style={StyleSheet.absoluteFill}
          {...(testID !== undefined ? {testID} : null)}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {transform: [{translateX: strip}]},
            ]}>
            {pages}
          </Animated.View>
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1, overflow: 'hidden'},
  page: {
    position: 'absolute',
    top: 0,
    start: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
