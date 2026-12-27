// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Animated, StyleSheet, View, useWindowDimensions} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  NativeTouchEvent,
} from 'react-native';
import {useAstryx, touchKey} from '@astryxdesign/react-native';
import {
  doubleTapZoom,
  dismissDragY,
  ownsFrom,
  pagerDrag,
  pagerRelease,
  pagerStripAt,
  panPageTurn,
  pinchAnchor,
  pinchZoom,
  useDragOwner,
  useMotion,
  useNativeZoomPager,
  verticalRelease,
  zoomPagerMode,
  zoomBounds,
  zoomGlideStart,
  zoomGlideStep,
  zoomPan,
  zoomSettle,
  ZOOM_DECELERATION_RATES,
} from '@astryxdesign/react-native';
import type {
  NativeZoomPagerHandle,
  ZoomPagerMetrics,
} from '@astryxdesign/react-native';
import {createVelocityTracker} from '@astryxdesign/react-native';
import type {WindowRect} from '../store';

/** The viewer owns a drag in every direction: nothing under it (the back swipe, the nub's layer) may take one. */
const VIEWER_OWNS = ownsFrom(() => true);
export const ZOOM_MAX = 4;
export const DOUBLE_TAP_ZOOM = 2.5;
/** While pinching the scale may go a little past its limits (it springs back on release). */
const PINCH_SLACK = 0.6;
/** Rubber band: the share of the finger's travel past a limit that the content follows. */
const RUBBER = 0.35;
export const DOUBLE_TAP_MS = 260;
/** A page turns past this share of the width, or with a fling faster than this (dp per ms). */
const PAGE_SHARE = 0.18;
const PAGE_FLING = 0.45;
const DISMISS_FLING = 0.6;
/** Panning a zoomed page this share of the width past its edge turns the page. */
const PAN_PAGE_SHARE = 0.22;
/** The dragged page shrinks to this at a full window's height of travel. */
const DRAG_MIN_SCALE = 0.55;
/** The fixed numbers of the shared rules (the viewport-dependent ones are filled in per render). */
const ZOOM_METRICS: ZoomPagerMetrics = {
  zoomMax: ZOOM_MAX,
  doubleTapZoom: DOUBLE_TAP_ZOOM,
  pinchSlack: PINCH_SLACK,
  rubber: RUBBER,
  pageShare: PAGE_SHARE,
  pageFling: PAGE_FLING,
  dismissDistance: 0,
  dismissFling: DISMISS_FLING,
  panPageShare: PAN_PAGE_SHARE,
  dragMinScale: DRAG_MIN_SCALE,
  slop: 0,
  doubleTapMs: DOUBLE_TAP_MS,
  pageMs: 0,
  zoomMs: 0,
};

export interface ZoomPagerHandle {
  close: () => void;
  toggleZoom: () => void;
}

export interface ZoomPagerProps {
  count: number;
  index: number;
  onIndexChange: (index: number) => void;
  /** Page `index`'s content size at 1× (its contain-fit frame in the window). */
  contentSize: (index: number) => {width: number; height: number};
  renderPage: (index: number) => React.ReactNode;
  pageKey: (index: number) => string;
  from: WindowRect | null;
  closeTarget: () => Promise<WindowRect | null>;
  onOpened: () => void;
  onClosed: () => void;
  onTap: () => void;
  onSwipeUp: () => void;
  /** The zoom a gesture or action settles to (the animation's target, as native-driven values never report back to JS). */
  onZoomChange?: (scale: number) => void;
  /** Drawn above the pages; fades with the dismiss drag and with `overlayVisible`. */
  overlay?: React.ReactNode;
  overlayVisible: boolean;
  backdropColor: string;
  label: string;
  hint: string;
  actionLabels: {
    next: string;
    previous: string;
    zoomIn: string;
    zoomOut: string;
  };
  testID?: string;
}

type Mode = 'idle' | 'undecided' | 'page' | 'dismiss' | 'pan' | 'pinch' | 'up';

export const ZoomPager = React.forwardRef<ZoomPagerHandle, ZoomPagerProps>(
  function ZoomPagerView(props, ref): React.JSX.Element {
    const {
      count,
      index,
      onIndexChange,
      contentSize,
      renderPage,
      pageKey,
      from,
      onOpened,
      overlay,
      overlayVisible,
      backdropColor,
      label,
      hint,
      actionLabels,
      testID,
    } = props;
    const a = useAstryx();
    const motion = useMotion();
    const {width: W, height: H} = useWindowDimensions();
    const dir: 1 | -1 = a.isRTL ? -1 : 1;
    const NativePager = useNativeZoomPager();
    const isNative = NativePager !== null;
    const nativePager = useRef<NativeZoomPagerHandle>(null);
    // One declaration (useDragOwner): every direction (not the screen-edge back swipe: the viewer is a modal layer).
    const owner = useDragOwner({owns: VIEWER_OWNS});
    const OwnerFrame = owner.Frame;

    const [strip] = useState(() => new Animated.Value(-index * W * dir));
    const [zs] = useState(() => new Animated.Value(1));
    const [zx] = useState(() => new Animated.Value(0));
    const [zy] = useState(() => new Animated.Value(0));
    const [dragX] = useState(() => new Animated.Value(0));
    const [dragY] = useState(() => new Animated.Value(0));
    const [hero] = useState(() => new Animated.Value(from ? 0 : 1));
    const [overlayFade] = useState(() => new Animated.Value(1));
    const [heroRect, setHeroRect] = useState<WindowRect | null>(from);
    const zoom = useRef({s: 1, x: 0, y: 0});
    const live = useRef(props);
    live.current = props;
    const indexRef = useRef(index);
    indexRef.current = index;
    const settling = useRef(false);
    const closing = useRef(false);
    const pendingClose = useRef(false);
    const [tracker] = useState(() => createVelocityTracker());
    const g = useRef({
      mode: 'idle' as Mode,
      key: 0,
      x0: 0,
      y0: 0,
      panX: 0,
      panY: 0,
      dist0: 1,
      s0: 1,
      cx: 0,
      cy: 0,
      dx: 0,
      dy: 0,
    });
    const lastTap = useRef<{t: number; x: number; y: number} | null>(null);
    const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(
      () => () => {
        if (tapTimer.current) {
          clearTimeout(tapTimer.current);
        }
      },
      [],
    );

    const timing = useCallback(
      (
        value: Animated.Value,
        toValue: number,
        duration = a.tokens.motion.medium,
      ) =>
        Animated.timing(value, {
          toValue,
          duration: motion.reduced ? 0 : duration,
          easing: motion.easing,
          useNativeDriver: true,
          isInteraction: false,
        }),
      [a.tokens.motion.medium, motion.reduced, motion.easing],
    );

    // Open: grow from the thumbnail (a fade under Reduce Motion).
    useEffect(() => {
      if (!from) {
        onOpened();
        return;
      }
      const animation = Animated.timing(hero, {
        toValue: 1,
        duration: a.tokens.motion.medium,
        easing: motion.easing,
        useNativeDriver: true,
        isInteraction: false,
      });
      animation.start(() => live.current.onOpened());
      return () => animation.stop();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on mount
    }, []);

    // An outside page change (an accessibility action, a delete) or a new window width re-seats the strip. The native
    // pager re-seats itself (and resets the zoom) when its index or size changes.
    useEffect(() => {
      zoom.current = {s: 1, x: 0, y: 0};
      if (isNative) {
        return;
      }
      if (!settling.current) {
        strip.setValue(pagerStripAt(index, W, dir));
      }
      zs.setValue(1);
      zx.setValue(0);
      zy.setValue(0);
    }, [index, W, dir, strip, zs, zx, zy, isNative]);

    useEffect(() => {
      timing(overlayFade, overlayVisible ? 1 : 0, a.tokens.motion.fast).start();
    }, [overlayVisible, overlayFade, timing, a.tokens.motion.fast]);

    const size = contentSize(index);
    const viewport = useMemo(() => ({width: W, height: H}), [W, H]);
    const currentContent = () => live.current.contentSize(indexRef.current);

    const setZoom = (s: number, x: number, y: number, animate: boolean) => {
      zoom.current = {s, x, y};
      live.current.onZoomChange?.(s);
      if (!animate || motion.reduced) {
        zs.setValue(s);
        zx.setValue(x);
        zy.setValue(y);
        return;
      }
      Animated.parallel([timing(zs, s), timing(zx, x), timing(zy, y)]).start();
    };
    const settleZoom = () => {
      const next = zoomSettle(
        zoom.current,
        currentContent(),
        viewport,
        ZOOM_METRICS,
      );
      setZoom(next.s, next.x, next.y, true);
    };
    // A zoomed pan's release glides on with the finger's velocity (zoomGlideStep: UIScrollView's decay, a spring back past
    // an edge), a frame at a time; a touch-down stops it where it is.
    const glideFrame = useRef<number | null>(null);
    const stopGlide = () => {
      if (glideFrame.current !== null) {
        cancelAnimationFrame(glideFrame.current);
      }
      glideFrame.current = null;
    };
    const glideZoom = (vx: number, vy: number) => {
      stopGlide();
      const {s} = zoom.current;
      const b = zoomBounds(currentContent(), viewport, s);
      let gx = zoomGlideStart(zoom.current.x, vx, b.x, ZOOM_METRICS.rubber);
      let gy = zoomGlideStart(zoom.current.y, vy, b.y, ZOOM_METRICS.rubber);
      let last: number | null = null;
      live.current.onZoomChange?.(s);
      const frame = (now: number) => {
        const dt = last === null ? 16 : Math.min(50, now - last);
        last = now;
        gx = zoomGlideStep(gx, b.x, ZOOM_DECELERATION_RATES.fast, dt);
        gy = zoomGlideStep(gy, b.y, ZOOM_DECELERATION_RATES.fast, dt);
        zoom.current = {s, x: gx.x, y: gy.x};
        zx.setValue(gx.x);
        zy.setValue(gy.x);
        glideFrame.current =
          gx.done && gy.done ? null : requestAnimationFrame(frame);
      };
      glideFrame.current = requestAnimationFrame(frame);
    };
    useEffect(() => stopGlide, []);
    const toggleZoomAt = (x: number, y: number) => {
      if (nativePager.current) {
        nativePager.current.toggleZoom({x, y});
        return;
      }
      const next = doubleTapZoom(
        zoom.current,
        {x, y},
        currentContent(),
        viewport,
        ZOOM_METRICS,
      );
      setZoom(next.s, next.x, next.y, true);
    };

    const goTo = (target: number) => {
      const next = Math.min(Math.max(target, 0), count - 1);
      settling.current = true;
      const finish = () => {
        settling.current = false;
        if (next !== indexRef.current) {
          live.current.onIndexChange(next);
        } else {
          strip.setValue(pagerStripAt(next, W, dir));
        }
      };
      if (motion.reduced) {
        strip.setValue(pagerStripAt(next, W, dir));
        finish();
        return;
      }
      timing(
        strip,
        pagerStripAt(next, W, dir),
        a.tokens.motion.fast * 1.5,
      ).start(finish);
    };

    const springBack = (value: Animated.Value) => {
      if (motion.reduced) {
        value.setValue(0);
      } else {
        Animated.spring(value, {
          toValue: 0,
          useNativeDriver: true,
          overshootClamping: true,
          isInteraction: false,
        }).start();
      }
    };

    // Close: shrink into the thumbnail the viewer resolves (after the grid revealed it), or slide down and fade.
    const startClose = useCallback(() => {
      if (closing.current) {
        return;
      }
      closing.current = true;
      live.current
        .closeTarget()
        .catch(() => null)
        .then(rect => {
          pendingClose.current = true;
          if (rect) {
            setHeroRect(rect);
          } else {
            setHeroRect(null);
          }
          // The new rect re-renders the interpolations; the animation starts after that commit (effect below).
          setCloseTick(tick => tick + 1);
        });
    }, []);
    const [closeTick, setCloseTick] = useState(0);
    useEffect(() => {
      if (!pendingClose.current) {
        return;
      }
      pendingClose.current = false;
      const parts = [
        timing(hero, 0),
        timing(dragX, 0),
        timing(zs, 1),
        timing(zx, 0),
        timing(zy, 0),
      ];
      parts.push(heroRect ? timing(dragY, 0) : timing(dragY, H * 0.4));
      Animated.parallel(parts).start(() => live.current.onClosed());
    }, [closeTick, heroRect, hero, dragX, dragY, zs, zx, zy, H, timing]);

    useImperativeHandle(ref, () => ({
      close: startClose,
      toggleZoom: () => toggleZoomAt(W / 2, H / 2),
    }));

    // ——— Touches ———
    const slop = a.tokens.space.s2;
    const closeDistance = Math.min(H * 0.15, a.tokens.space.s12 * 2);
    // The gesture's numbers, as the shared rules and the native pager take them.
    const metrics = useMemo<ZoomPagerMetrics>(
      () => ({
        ...ZOOM_METRICS,
        dismissDistance: closeDistance,
        slop,
        pageMs: a.tokens.motion.fast * 1.5,
        zoomMs: a.tokens.motion.medium,
      }),
      [closeDistance, slop, a.tokens.motion.fast, a.tokens.motion.medium],
    );
    const midpoint = (touches: readonly NativeTouchEvent[]) => ({
      x: (touches[0]!.pageX + touches[1]!.pageX) / 2,
      y: (touches[0]!.pageY + touches[1]!.pageY) / 2,
    });
    const spread = (touches: readonly NativeTouchEvent[]) =>
      Math.hypot(
        touches[0]!.pageX - touches[1]!.pageX,
        touches[0]!.pageY - touches[1]!.pageY,
      );

    const startPinch = (
      touches: readonly NativeTouchEvent[],
      event: GestureResponderEvent,
    ) => {
      const s = g.current;
      const mid = midpoint(touches);
      const z = zoom.current;
      // A second finger can land after a one-finger swipe or dismiss drag began: put the strip and the dragged page back
      // first, or they stay where the first finger left them (between two pages, or shrunk and offset) once the pinch ends.
      if (s.mode === 'page') {
        goTo(indexRef.current);
      }
      if (s.mode === 'dismiss') {
        springBack(dragX);
        springBack(dragY);
      }
      s.mode = 'pinch';
      s.dist0 = Math.max(1, spread(touches));
      s.s0 = z.s;
      const anchor = pinchAnchor(mid, viewport, z);
      s.cx = anchor.x;
      s.cy = anchor.y;
      owner.registry?.claim(touchKey(event), owner.owner);
      if (tapTimer.current) {
        clearTimeout(tapTimer.current);
      }
    };
    const movePinch = (touches: readonly NativeTouchEvent[]) => {
      const s = g.current;
      const next = pinchZoom(
        {
          s0: s.s0,
          spread0: s.dist0,
          spread: spread(touches),
          anchor: {x: s.cx, y: s.cy},
          mid: midpoint(touches),
          viewport,
        },
        ZOOM_METRICS,
      );
      zoom.current = next;
      zs.setValue(next.s);
      zx.setValue(next.x);
      zy.setValue(next.y);
    };

    const responder = useMemo(
      () => ({
        onStartShouldSetResponder: () => !closing.current,
        onMoveShouldSetResponder: () => !closing.current,
        onResponderGrant: (event: GestureResponderEvent) => {
          const {pageX, pageY, timestamp} = event.nativeEvent;
          const touches = event.nativeEvent.touches ?? [];
          g.current = {
            ...g.current,
            mode: 'undecided',
            key: touchKey(event),
            x0: pageX,
            y0: pageY,
            dx: 0,
            dy: 0,
          };
          stopGlide();
          tracker.reset();
          tracker.add(pageX, pageY, timestamp);
          if (touches.length >= 2) {
            startPinch(touches, event);
          }
        },
        onResponderMove: (event: GestureResponderEvent) => {
          const s = g.current;
          const touches = event.nativeEvent.touches ?? [];
          const {pageX, pageY, timestamp} = event.nativeEvent;
          if (touches.length >= 2) {
            if (s.mode !== 'pinch') {
              startPinch(touches, event);
            }
            movePinch(touches);
            return;
          }
          if (s.mode === 'pinch') {
            // One finger lifted: carry on as a pan from here (or nothing at 1×). A pinch that ended at or under 1× (the
            // slack lets it shrink to 0.7×) settles now: the release of the last finger in 'idle' would leave it shrunk.
            s.mode = zoom.current.s > 1.01 ? 'pan' : 'idle';
            if (s.mode === 'idle') {
              settleZoom();
            }
            s.x0 = pageX;
            s.y0 = pageY;
            s.panX = zoom.current.x;
            s.panY = zoom.current.y;
            return;
          }
          tracker.add(pageX, pageY, timestamp);
          const dx = pageX - s.x0;
          const dy = pageY - s.y0;
          s.dx = dx;
          s.dy = dy;
          if (s.mode === 'undecided') {
            if (Math.hypot(dx, dy) <= slop) {
              return;
            }
            if (tapTimer.current) {
              clearTimeout(tapTimer.current);
            }
            lastTap.current = null;
            s.mode = zoomPagerMode({dx, dy, zoomed: zoom.current.s > 1.01});
            if (s.mode === 'pan') {
              s.panX = zoom.current.x;
              s.panY = zoom.current.y;
            }
            owner.registry?.claim(s.key, owner.owner);
          }
          const at = indexRef.current;
          switch (s.mode) {
            case 'page':
              strip.setValue(
                pagerDrag({index: at, count, dx, width: W, dir}, ZOOM_METRICS),
              );
              return;
            case 'dismiss':
              if (!motion.reduced) {
                dragX.setValue(dx);
                dragY.setValue(dismissDragY(dy, ZOOM_METRICS));
              }
              return;
            case 'pan': {
              const next = zoomPan(
                {x: s.panX, y: s.panY},
                {x: dx, y: dy},
                zoom.current,
                currentContent(),
                viewport,
                ZOOM_METRICS,
              );
              zoom.current = next;
              zx.setValue(next.x);
              zy.setValue(next.y);
              return;
            }
            default:
          }
        },
        onResponderTerminationRequest: () =>
          g.current.mode === 'idle' || g.current.mode === 'undecided',
        onResponderRelease: (event: GestureResponderEvent) => {
          const s = g.current;
          const mode = s.mode;
          s.mode = 'idle';
          const {vx, vy} = tracker.velocity();
          const at = indexRef.current;
          switch (mode) {
            case 'undecided': {
              const {pageX, pageY, timestamp} = event.nativeEvent;
              const prior = lastTap.current;
              if (
                prior &&
                timestamp - prior.t < DOUBLE_TAP_MS &&
                Math.hypot(pageX - prior.x, pageY - prior.y) < slop * 4
              ) {
                if (tapTimer.current) {
                  clearTimeout(tapTimer.current);
                }
                lastTap.current = null;
                toggleZoomAt(pageX, pageY);
                return;
              }
              lastTap.current = {t: timestamp, x: pageX, y: pageY};
              if (tapTimer.current) {
                clearTimeout(tapTimer.current);
              }
              tapTimer.current = setTimeout(() => {
                lastTap.current = null;
                live.current.onTap();
              }, DOUBLE_TAP_MS);
              return;
            }
            case 'page':
              goTo(
                pagerRelease(
                  {index: at, count, dx: s.dx, vx, width: W, dir},
                  ZOOM_METRICS,
                ),
              );
              return;
            case 'dismiss':
              if (verticalRelease({dy: s.dy, vy}, metrics) === 'dismiss') {
                startClose();
              } else {
                springBack(dragX);
                springBack(dragY);
              }
              return;
            case 'up':
              if (verticalRelease({dy: s.dy, vy}, metrics) === 'up') {
                live.current.onSwipeUp();
              }
              return;
            case 'pan': {
              const target = panPageTurn(
                {
                  zoom: zoom.current,
                  content: currentContent(),
                  viewport,
                  index: at,
                  count,
                  dir,
                },
                ZOOM_METRICS,
              );
              if (target !== null) {
                goTo(target);
                return;
              }
              const {s} = zoom.current;
              if (s < 1 || s > ZOOM_METRICS.zoomMax) {
                settleZoom();
              } else {
                glideZoom(vx, vy);
              }
              return;
            }
            case 'pinch':
              settleZoom();
              return;
            default:
          }
        },
        onResponderTerminate: () => {
          const mode = g.current.mode;
          g.current.mode = 'idle';
          if (mode === 'page') {
            goTo(indexRef.current);
          }
          if (mode === 'dismiss') {
            springBack(dragX);
            springBack(dragY);
          }
          if (mode === 'pan' || mode === 'pinch') {
            settleZoom();
          }
        },
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers read live values through refs; these re-create them on geometry changes
      [
        W,
        H,
        dir,
        count,
        slop,
        closeDistance,
        motion.reduced,
        viewport,
        startClose,
      ],
    );

    // The native pager's milestones (one object per event, the platform's principle 9).
    const onNativeIndex = useCallback(({index: next}: {index: number}) => {
      zoom.current = {s: 1, x: 0, y: 0};
      if (next !== indexRef.current) {
        live.current.onIndexChange(next);
      }
    }, []);
    const onNativeZoom = useCallback(({scale}: {scale: number}) => {
      zoom.current = {...zoom.current, s: scale};
      live.current.onZoomChange?.(scale);
    }, []);
    const onNativeTap = useCallback(() => live.current.onTap(), []);
    const onNativeSwipeUp = useCallback(() => live.current.onSwipeUp(), []);

    const onAccessibilityAction = (event: AccessibilityActionEvent) => {
      switch (event.nativeEvent.actionName) {
        case 'increment':
          if (index < count - 1) {
            onIndexChange(index + 1);
          }
          return;
        case 'decrement':
          if (index > 0) {
            onIndexChange(index - 1);
          }
          return;
        case 'zoomIn':
          if (nativePager.current) {
            nativePager.current.zoomTo({
              zoom: {s: DOUBLE_TAP_ZOOM, x: 0, y: 0},
            });
          } else {
            setZoom(DOUBLE_TAP_ZOOM, 0, 0, true);
          }
          return;
        case 'zoomOut':
          if (nativePager.current) {
            nativePager.current.resetZoom();
          } else {
            setZoom(1, 0, 0, true);
          }
          return;
        case 'escape':
          startClose();
      }
    };

    // ——— Drawing ———
    const rect = heroRect && !motion.reduced ? heroRect : null;
    const k = rect
      ? Math.max(rect.width / size.width, rect.height / size.height)
      : 1;
    const heroX = hero.interpolate({
      inputRange: [0, 1],
      outputRange: [rect ? rect.x + rect.width / 2 - W / 2 : 0, 0],
    });
    const heroY = hero.interpolate({
      inputRange: [0, 1],
      outputRange: [rect ? rect.y + rect.height / 2 - H / 2 : 0, 0],
    });
    const heroS = hero.interpolate({inputRange: [0, 1], outputRange: [k, 1]});
    const dragS = dragY.interpolate({
      inputRange: [0, H],
      outputRange: [1, DRAG_MIN_SCALE],
      extrapolate: 'clamp',
    });
    const dragFade = dragY.interpolate({
      inputRange: [0, H * 0.6],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });
    const presence = Animated.multiply(hero, dragFade);
    const pageOpacity = hero.interpolate({
      inputRange: [0, 0.2, 1],
      outputRange: [0, 1, 1],
      extrapolate: 'clamp',
    });
    const current = {
      opacity: pageOpacity,
      transform: [
        {translateX: Animated.add(Animated.add(heroX, dragX), zx)},
        {translateY: Animated.add(Animated.add(heroY, dragY), zy)},
        {scale: Animated.multiply(Animated.multiply(heroS, dragS), zs)},
      ],
    };

    const pages: React.JSX.Element[] = [];
    for (
      let i = Math.max(0, index - 1);
      i <= Math.min(count - 1, index + 1);
      i++
    ) {
      const c = contentSize(i);
      pages.push(
        <View
          key={pageKey(i)}
          style={[
            styles.page,
            {
              width: W,
              height: H,
              top: a.tokens.space.s0,
              start: a.tokens.space.s0,
              transform: [{translateX: i * W * dir}],
            },
          ]}
          pointerEvents="none"
          testID={testID ? `${testID}-page-${pageKey(i)}` : undefined}>
          {/* Keyed by its role: a page that stops being the current one gets a fresh view. A view the native driver moved keeps
            its last native-driven transform after its style drops the animated values, so a page the strip left (paged
            away, then back) went on zooming with the current page on Android. */}
          <Animated.View
            key={i === index ? 'current' : 'neighbour'}
            style={[
              {width: c.width, height: c.height},
              i === index ? current : null,
            ]}
            testID={testID && i === index ? `${testID}-zoom` : undefined}>
            {renderPage(i)}
          </Animated.View>
        </View>,
      );
    }

    const accessibility = {
      accessibilityLabel: label,
      accessibilityHint: hint,
      accessibilityActions: [
        {name: 'increment', label: actionLabels.next},
        {name: 'decrement', label: actionLabels.previous},
        {name: 'zoomIn', label: actionLabels.zoomIn},
        {name: 'zoomOut', label: actionLabels.zoomOut},
        {name: 'escape'},
      ],
      onAccessibilityAction,
      onAccessibilityEscape: startClose,
    };
    const stripView = (
      <Animated.View
        style={[StyleSheet.absoluteFill, {transform: [{translateX: strip}]}]}>
        {pages}
      </Animated.View>
    );

    return (
      <View style={StyleSheet.absoluteFill} testID={testID}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {backgroundColor: backdropColor, opacity: presence},
          ]}
          pointerEvents="none"
        />
        {NativePager !== null ? (
          <NativePager
            ref={nativePager}
            count={count}
            index={index}
            viewport={viewport}
            contentSize={size}
            isRTL={a.isRTL}
            isReduceMotion={motion.reduced}
            isEnabled={!closing.current}
            metrics={metrics}
            strip={strip}
            zoomScale={zs}
            zoomX={zx}
            zoomY={zy}
            dragX={dragX}
            dragY={dragY}
            onIndexChange={onNativeIndex}
            onZoom={onNativeZoom}
            onDismiss={startClose}
            onTap={onNativeTap}
            onSwipeUp={onNativeSwipeUp}
            style={StyleSheet.absoluteFill}
            {...(testID ? {testID: `${testID}-surface`} : null)}
            {...accessibility}>
            {stripView}
          </NativePager>
        ) : (
          <OwnerFrame
            {...owner.frameProps}
            style={StyleSheet.absoluteFill}
            testID={testID ? `${testID}-surface` : undefined}
            onTouchStart={owner.touchProps.onTouchStart}
            onTouchEnd={owner.touchProps.onTouchEnd}
            onTouchCancel={owner.touchProps.onTouchEnd}
            accessible
            accessibilityRole="adjustable"
            {...accessibility}
            {...responder}>
            {stripView}
          </OwnerFrame>
        )}
        {overlay ? (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {opacity: Animated.multiply(presence, overlayFade)},
            ]}
            pointerEvents={overlayVisible ? 'box-none' : 'none'}>
            {overlay}
          </Animated.View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  page: {position: 'absolute', alignItems: 'center', justifyContent: 'center'},
});
