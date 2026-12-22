// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native pan and zoom surface (`PanZoomView`) over the AstryxPanZoomView host: props forwarded, the camera events
 * turned into one object each, and the camera handle (`animateTo` → the native command plus a promise settled by the
 * view's one `onCameraAnimationEnd` for that id). Every gesture and every camera frame runs on the UI thread; JavaScript
 * only sets targets and hears settled (or opted-in, throttled) camera reports. Revision 2: the caller's `values` (scale,
 * x, y) are driven every camera frame by the view's `onCameraFrame` through Animated's native driver (no frame reaches
 * JavaScript), and a hidden consumer of the view's own keeps each driven value attached for the view's life. Revision 3:
 * the view's native `onTap` reaches the caller's `onTap` only when no child took the touch (the surface itself became the
 * touch's responder: a pressable child claims it first), so a pressed pin never also sends a tap.
 *
 * Where the view is absent (the web, Jest, an app without the package) the children render in a plain `View` with the
 * same layout and accessibility props, and the handle is a fake camera: `animateTo` / `setCamera` jump, report the camera
 * settled and resolve finished at once (the testing fake: a test drives the handle and reads the events).
 */
import React from 'react';
import {Animated, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  HostComponent,
  HostInstance,
} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import type {
  PanZoomAnimateOptions,
  PanZoomCamera,
  PanZoomCameraChangeEvent,
  PanZoomCameraValues,
  PanZoomTapEvent,
  PanZoomViewHandle,
  PanZoomViewProps,
} from '../index';
import type {
  NativeProps as PanZoomHostProps,
  PanZoomAnimationEndEvent as HostAnimationEnd,
  PanZoomCameraEvent,
  PanZoomTapEvent as HostTapEvent,
} from '../specs/controls/AstryxPanZoomViewNativeComponent';
import {AstryxPlatform} from '../index';
import {NATIVE_PAN_ZOOM_VIEW_NAME, registerTestingReset} from '../host';
import {accessibilityOf} from '../accessibilityForward';
import {controlsHandles} from './handles';
import {useNativeFrameEvent} from './nativeFrameEvent';

export interface NativePanZoomViewCommands {
  animateTo(
    view: HostInstance,
    id: number,
    x: number,
    y: number,
    scale: number,
    durationMs: number,
    easing: string,
  ): void;
  setCamera(view: HostInstance, x: number, y: number, scale: number): void;
}

/** `animateTo`'s default duration (ms). */
export const PAN_ZOOM_DEFAULT_DURATION_MS = 300;

// The adjustable's own actions (VoiceOver / TalkBack name them: swipe up / down), no words of ours.
const ZOOM_ACTIONS = [{name: 'increment'}, {name: 'decrement'}] as const;

/** The zoom as the adjustable's value, in the device locale's percent format. */
function zoomValueText(scale: number): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(scale);
  } catch {
    return `${Math.round(scale * 100)}%`;
  }
}

function clampScale(scale: number, minScale: number, maxScale: number): number {
  return Math.min(maxScale, Math.max(minScale, scale));
}

/** The camera clamped into the content at its scale (the centre can't leave the reachable range), as the native views do. */
export function clampPanZoomCamera(
  camera: PanZoomCamera,
  contentSize: {readonly width: number; readonly height: number},
  viewport: {readonly width: number; readonly height: number} | null,
  minScale: number,
  maxScale: number,
): PanZoomCamera {
  const scale = clampScale(camera.scale, minScale, maxScale);
  const axis = (
    centre: number,
    content: number,
    view: number | undefined,
  ): number => {
    if (view === undefined || view <= 0) {
      return Math.min(content, Math.max(0, centre));
    }
    const half = view / (2 * scale);
    // Content narrower than the viewport at this scale stays centred.
    if (content <= 2 * half) {
      return content / 2;
    }
    return Math.min(content - half, Math.max(half, centre));
  };
  return {
    x: axis(camera.x, contentSize.width, viewport?.width),
    y: axis(camera.y, contentSize.height, viewport?.height),
    scale,
  };
}

let nextAnimationId = 1;

/**
 * Revision 3: whether the last touch on the surface was one no child took. Each touch starts as taken (the capture phase
 * runs first, on every touch); the surface's own bubbling `onStartShouldSetResponder` is asked only when no child below
 * claimed the touch, and marks it free. The native tap (sent after the touch, once the double-tap window passes) is
 * forwarded only for a free touch. Only while the caller listens (`onTap`): otherwise the surface never claims a touch.
 */
function useFreeTouch(isListening: boolean) {
  const free = React.useRef(false);
  return React.useMemo(
    () => ({
      free,
      responder: isListening
        ? {
            onStartShouldSetResponderCapture: () => {
              free.current = false;
              return false;
            },
            onStartShouldSetResponder: () => {
              free.current = true;
              return true;
            },
          }
        : null,
    }),
    [isListening],
  );
}

/** The driven values' own consumer: an empty, untouchable, hidden view out of the layout (it draws nothing). */
const KEEP_ALIVE = {
  position: 'absolute',
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  opacity: 0,
  pointerEvents: 'none',
} as const;
/** @internal The content view's test id (tests find it). */
export const PAN_ZOOM_CONTENT_TEST_ID = 'astryx-pan-zoom-content';
/** @internal The keep-alive view's test id (tests find and skip it). */
export const PAN_ZOOM_KEEP_ALIVE_TEST_ID = 'astryx-pan-zoom-keep-alive';

const NO_VALUES: PanZoomCameraValues = {};

/** Sets each given value to a camera (the values' start, and the fake camera's one frame per jump). */
function setCameraValues(
  values:
    | {
        readonly [K in keyof PanZoomCameraValues]?:
          PanZoomCameraValues[K] | undefined;
      }
    | undefined,
  camera: PanZoomCamera,
): void {
  values?.scale?.setValue(camera.scale);
  values?.x?.setValue(camera.x);
  values?.y?.setValue(camera.y);
}

/** Starts newly given values at the current camera (the view's frames then move them). */
function useSeedCameraValues(
  values: PanZoomCameraValues | undefined,
  camera: React.RefObject<PanZoomCamera>,
): void {
  const {scale, x, y} = values ?? NO_VALUES;
  React.useLayoutEffect(() => {
    setCameraValues({scale, x, y}, camera.current);
  }, [scale, x, y, camera]);
}

function usePanZoomCamera(
  props: PanZoomViewProps,
  run: {
    animateTo: (id: number, target: Required<PanZoomAnimateOptions>) => boolean;
    setCamera: (camera: PanZoomCamera) => boolean;
  },
) {
  const {contentSize, minScale = 1, maxScale = 4, initialCamera} = props;
  const camera = React.useRef<PanZoomCamera>(
    initialCamera ?? {
      x: contentSize.width / 2,
      y: contentSize.height / 2,
      scale: 1,
    },
  );
  const pending = React.useRef(
    new Map<number, (result: {readonly isFinished: boolean}) => void>(),
  );
  const latest = React.useRef(props);
  latest.current = props;
  const settle = React.useCallback((id: number, isFinished: boolean) => {
    const resolve = pending.current.get(id);
    if (resolve === undefined) {
      return false;
    }
    pending.current.delete(id);
    resolve({isFinished});
    return true;
  }, []);
  // An unmount ends every animation unfinished (the native view stops with it).
  React.useEffect(
    () => () => {
      for (const id of [...pending.current.keys()]) {
        settle(id, false);
      }
    },
    [settle],
  );
  const handle = React.useMemo<PanZoomViewHandle>(
    () => ({
      animateTo: (options: PanZoomAnimateOptions) => {
        const id = nextAnimationId++;
        const target = {
          x: options.x,
          y: options.y,
          scale: clampScale(options.scale, minScale, maxScale),
          durationMs: Math.max(
            0,
            options.durationMs ?? PAN_ZOOM_DEFAULT_DURATION_MS,
          ),
          easing: options.easing ?? 'easeInOut',
        } as const;
        // A newer animateTo interrupts the running ones (the native side reports them unfinished; the fake does it here).
        return new Promise<{readonly isFinished: boolean}>(resolve => {
          pending.current.set(id, resolve);
          if (!run.animateTo(id, target)) {
            settle(id, false);
          }
        });
      },
      setCamera: (next: PanZoomCamera) => {
        run.setCamera({
          x: next.x,
          y: next.y,
          scale: clampScale(next.scale, minScale, maxScale),
        });
      },
      getCamera: () => camera.current,
    }),
    // The handle reads the latest scale limits through the run callbacks' closures.
    [minScale, maxScale, run, settle],
  );
  // The settled scale, for an accessible surface's value (a re-render per settled report only; never per frame).
  const [settledScale, setSettledScale] = React.useState(camera.current.scale);
  const onCamera = React.useCallback((event: PanZoomCameraChangeEvent) => {
    camera.current = {x: event.x, y: event.y, scale: event.scale};
    if (event.isSettled && latest.current.accessible === true) {
      setSettledScale(event.scale);
    }
    latest.current.onCameraChange?.(event);
  }, []);
  const onAnimationEnd = React.useCallback(
    (id: number, isFinished: boolean) => {
      settle(id, isFinished);
      latest.current.onCameraAnimationEnd?.({id, isFinished});
    },
    [settle],
  );
  return {handle, onCamera, onAnimationEnd, camera, pending, settledScale};
}

/**
 * The zoom an `accessible` surface answers by itself: increment / decrement zoom in / out by `doubleTapScale` (the
 * adjust step; 2 when it is 1 or less) through `animateTo`, and the current zoom as the adjustable's value. The caller's
 * own `accessibilityActions` are kept and merged (an `increment` / `decrement` of theirs replaces ours); their
 * `onAccessibilityAction` hears every action.
 */
function useZoomActions(
  props: PanZoomViewProps,
  handle: PanZoomViewHandle,
  scale: number,
) {
  const {accessible, doubleTapScale = 2} = props;
  const callerActions = props.accessibilityActions ?? [];
  const callerOnAction = props.onAccessibilityAction;
  if (accessible !== true) {
    return {};
  }
  const step = doubleTapScale > 1 ? doubleTapScale : 2;
  const callerNames = new Set(callerActions.map(action => action.name));
  const ownsAdjust =
    callerNames.has('increment') || callerNames.has('decrement');
  const actions = ownsAdjust
    ? callerActions
    : [...ZOOM_ACTIONS, ...callerActions];
  return {
    accessibilityRole: props.accessibilityRole ?? ('adjustable' as const),
    accessibilityActions: actions as {name: string; label?: string}[],
    accessibilityValue: props.accessibilityValue ?? {
      text: zoomValueText(scale),
    },
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      const name = event.nativeEvent.actionName;
      if (!ownsAdjust && (name === 'increment' || name === 'decrement')) {
        const camera = handle.getCamera();
        void handle.animateTo({
          ...camera,
          scale:
            name === 'increment' ? camera.scale * step : camera.scale / step,
        });
      }
      callerOnAction?.(event);
    },
  };
}

export function createNativePanZoomView(
  Host: HostComponent<PanZoomHostProps>,
  commands: NativePanZoomViewCommands,
): React.ComponentType<PanZoomViewProps> {
  const AnimatedHost = Animated.createAnimatedComponent(Host);
  function NativePanZoomView(props: PanZoomViewProps): React.JSX.Element {
    const {
      contentSize,
      minScale = 1,
      maxScale = 4,
      initialCamera,
      doubleTapScale = 2,
      decelerationRate,
      cameraChangeInterval = 0,
      isEnabled = true,
      isReduceMotion = false,
      values,
      ref,
      style,
      testID,
      children,
    } = props;
    const host = React.useRef<HostInstance>(null);
    const run = React.useMemo(
      () => ({
        animateTo: (id: number, t: Required<PanZoomAnimateOptions>) => {
          if (host.current === null) {
            return false;
          }
          commands.animateTo(
            host.current,
            id,
            t.x,
            t.y,
            t.scale,
            t.durationMs,
            t.easing,
          );
          return true;
        },
        setCamera: (c: PanZoomCamera) => {
          if (host.current === null) {
            return false;
          }
          commands.setCamera(host.current, c.x, c.y, c.scale);
          return true;
        },
      }),
      [],
    );
    const camera = usePanZoomCamera(props, run);
    React.useImperativeHandle(ref, () => camera.handle, [camera.handle]);
    const zoomActions = useZoomActions(
      props,
      camera.handle,
      camera.settledScale,
    );
    const onTapProp = props.onTap;
    const touch = useFreeTouch(onTapProp !== undefined);
    const latestOnTap = React.useRef(onTapProp);
    latestOnTap.current = onTapProp;
    const onTap = React.useCallback(
      (event: {nativeEvent: HostTapEvent}) => {
        if (!touch.free.current) {
          return;
        }
        touch.free.current = false;
        const e = event.nativeEvent;
        latestOnTap.current?.({x: e.x, y: e.y, viewX: e.viewX, viewY: e.viewY});
      },
      [touch],
    );
    const {scale: scaleValue, x: xValue, y: yValue} = values ?? NO_VALUES;
    useSeedCameraValues(values, camera.camera);
    // Every camera frame drives the given values on the UI thread: no frame needs JavaScript (attached natively, never
    // an `Animated.event` prop, which would add a JavaScript listener to each value: nativeFrameEvent).
    const frameMapping = React.useMemo(() => {
      const mapping: Record<string, Animated.Value> = {};
      if (scaleValue) {
        mapping.scale = scaleValue;
      }
      if (xValue) {
        mapping.x = xValue;
      }
      if (yValue) {
        mapping.y = yValue;
      }
      return Object.keys(mapping).length === 0 ? null : mapping;
    }, [scaleValue, xValue, yValue]);
    useNativeFrameEvent(host, 'onCameraFrame', frameMapping);
    // The frame event targets each value's native node by the tag it had when the event attached. React Native drops a
    // value's native node when its last consumer detaches, and a consumer mounted later gets a new node: the event would
    // drive the dropped one (the caller's counter-scaled labels remounting stop following the zoom). This view keeps one
    // consumer of each driven value for the surface's life, so the node and its tag stay put whatever the caller mounts.
    const keepAlive = React.useMemo(() => {
      const transform: Array<{translateX: Animated.Value}> = [];
      for (const value of [scaleValue, xValue, yValue]) {
        if (value) {
          transform.push({translateX: value});
        }
      }
      return transform.length === 0 ? null : [KEEP_ALIVE, {transform}];
    }, [scaleValue, xValue, yValue]);
    return (
      <AnimatedHost
        ref={host as never}
        style={style}
        {...(testID !== undefined ? {testID} : null)}
        {...accessibilityOf(props)}
        {...zoomActions}
        {...touch.responder}
        {...(onTapProp !== undefined ? {onTap} : null)}
        contentWidth={contentSize.width}
        contentHeight={contentSize.height}
        minScale={minScale}
        maxScale={maxScale}
        initialX={initialCamera?.x ?? -1}
        initialY={initialCamera?.y ?? -1}
        initialScale={initialCamera?.scale ?? 1}
        doubleTapScale={doubleTapScale}
        decelerationRate={decelerationRate === 'fast' ? 'fast' : 'normal'}
        cameraChangeInterval={Math.max(0, cameraChangeInterval)}
        reduceMotion={isReduceMotion}
        panZoomEnabled={isEnabled}
        cameraFramesEnabled={frameMapping !== null}
        // One object per event (principle 9).
        onCameraChange={(event: {nativeEvent: PanZoomCameraEvent}) => {
          const e = event.nativeEvent;
          camera.onCamera({
            x: e.x,
            y: e.y,
            scale: e.scale,
            isSettled: e.settled,
            reason:
              e.reason === 'animation' || e.reason === 'set'
                ? e.reason
                : 'gesture',
          });
        }}
        onCameraAnimationEnd={(event: {nativeEvent: HostAnimationEnd}) =>
          camera.onAnimationEnd(
            event.nativeEvent.id,
            event.nativeEvent.finished,
          )
        }>
        {keepAlive !== null ? (
          <Animated.View
            style={keepAlive}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={PAN_ZOOM_KEEP_ALIVE_TEST_ID}
          />
        ) : null}
        {/* One content view the native surface moves (never flattened: on Android the surface transforms its direct
            children, so a flattened layout-only wrapper of the caller's would hand it their own children, and their own
            transforms — a counter-scaled label — would be overwritten). */}
        <View
          collapsable={false}
          pointerEvents="box-none"
          testID={PAN_ZOOM_CONTENT_TEST_ID}
          style={{width: contentSize.width, height: contentSize.height}}>
          {children}
        </View>
      </AnimatedHost>
    );
  }
  NativePanZoomView.displayName = 'AstryxNativePanZoomView';
  return NativePanZoomView;
}

/** The absent-view stand-in: the children in a plain View, and a fake camera that jumps (the testing fake; each jump is one frame of `values`). */
function FakePanZoomView(props: PanZoomViewProps): React.JSX.Element {
  const {
    contentSize,
    minScale = 1,
    maxScale = 4,
    values,
    ref,
    style,
    testID,
    children,
  } = props;
  const latestValues = React.useRef(values);
  latestValues.current = values;
  const viewport = React.useRef<{width: number; height: number} | null>(null);
  const hooks = React.useRef<ReturnType<typeof usePanZoomCamera> | null>(null);
  const run = React.useMemo(() => {
    const jump = (c: PanZoomCamera, reason: 'animation' | 'set') => {
      const next = clampPanZoomCamera(
        c,
        latestSize.current,
        viewport.current,
        minScaleRef.current,
        maxScaleRef.current,
      );
      setCameraValues(latestValues.current, next);
      hooks.current?.onCamera({...next, isSettled: true, reason});
    };
    return {
      animateTo: (id: number, t: Required<PanZoomAnimateOptions>) => {
        // A newer animateTo interrupts every running one (none run here: each jumps and finishes at once).
        jump(t, 'animation');
        hooks.current?.onAnimationEnd(id, true);
        return true;
      },
      setCamera: (c: PanZoomCamera) => {
        jump(c, 'set');
        return true;
      },
    };
  }, []);
  const latestSize = React.useRef(contentSize);
  latestSize.current = contentSize;
  const minScaleRef = React.useRef(minScale);
  minScaleRef.current = minScale;
  const maxScaleRef = React.useRef(maxScale);
  maxScaleRef.current = maxScale;
  const camera = usePanZoomCamera(props, run);
  hooks.current = camera;
  useSeedCameraValues(values, camera.camera);
  React.useImperativeHandle(ref, () => camera.handle, [camera.handle]);
  const zoomActions = useZoomActions(props, camera.handle, camera.settledScale);
  // Revision 3's fake tap: a press released on the surface itself (no child took it) sends onTap at once, with the point
  // mapped through the fake camera (the viewport's centre is the camera's centre).
  const onTapProp = props.onTap;
  const tapResponder =
    onTapProp === undefined || props.isEnabled === false
      ? null
      : {
          onStartShouldSetResponder: () => true,
          onResponderRelease: (event: GestureResponderEvent) => {
            const {locationX, locationY} = event.nativeEvent;
            onTapProp(
              fakeTapEvent(
                locationX,
                locationY,
                camera.camera.current,
                viewport.current,
              ),
            );
          },
        };
  return (
    <View
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      onLayout={event => {
        viewport.current = {
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        };
      }}
      {...accessibilityOf(props)}
      {...zoomActions}
      {...tapResponder}>
      {children}
    </View>
  );
}

/** @internal The fake's tap: a view point mapped to the content through the camera (the viewport's centre is its centre). */
export function fakeTapEvent(
  viewX: number,
  viewY: number,
  camera: PanZoomCamera,
  viewport: {readonly width: number; readonly height: number} | null,
): PanZoomTapEvent {
  const width = viewport?.width ?? 0;
  const height = viewport?.height ?? 0;
  return {
    x: camera.x + (viewX - width / 2) / camera.scale,
    y: camera.y + (viewY - height / 2) / camera.scale,
    viewX,
    viewY,
  };
}

let ready: React.ComponentType<PanZoomViewProps> | null | undefined;

/** Whether the native pan and zoom surface is linked here. */
export function isPanZoomViewAvailable(): boolean {
  return (
    controlsHandles().PanZoomView != null &&
    controlsHandles().PanZoomViewCommands != null &&
    AstryxPlatform.isRegistered(NATIVE_PAN_ZOOM_VIEW_NAME)
  );
}

/**
 * A native 2D pan and zoom surface with a programmatic camera (see `PanZoomViewProps`). Where the view is absent the
 * children render in a plain `View` and the handle is a fake camera that jumps (`isPanZoomViewAvailable()` says which).
 */
export function PanZoomView(props: PanZoomViewProps): React.JSX.Element {
  if (ready === undefined) {
    const Host = controlsHandles().PanZoomView ?? null;
    const commands = controlsHandles().PanZoomViewCommands ?? null;
    ready =
      Host === null || commands === null
        ? null
        : createNativePanZoomView(Host, commands);
  }
  const Component = ready;
  if (Component === null || !isPanZoomViewAvailable()) {
    return <FakePanZoomView {...props} />;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetPanZoomViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('PanZoomView', resetPanZoomViewForTesting);
