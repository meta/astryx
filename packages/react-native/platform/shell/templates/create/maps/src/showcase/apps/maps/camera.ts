// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The map's camera as a controller over the library's native pan and zoom surface (`PanZoomView`, `/controls`): the
 * logical camera (a ref, in world coordinates), the surface's props and camera handle, and `set`: a jump, or an eased
 * camera move that runs natively on the UI thread (`animateTo`; Reduce Motion jumps there natively). Pans, pinches,
 * double-taps and their deceleration are the surface's own, with no JavaScript per frame. Every camera
 * it takes is held so the viewport shows only drawn map (`extent`; never past its edge): the surface's content IS the
 * drawn map, so the surface's own clamp keeps every gesture on it too, and its least zoom covers the viewport.
 *
 * Pins and labels keep their screen size while the map zooms: `scale` is fed by the surface on every frame through
 * the native driver (`values`, AstryxPanZoomView 2), and `inverse` (1 / scale) counter-scales them, also on the native driver.
 */
import React from 'react';
import {Animated} from 'react-native';
import {useMotion} from '@astryxdesign/react-native';
import type {
  PanZoomCamera,
  PanZoomCameraChangeEvent,
  PanZoomViewHandle,
} from '@astryxdesign/react-native/controls';
import {clampCamera, coverCamera, ZOOM_MAX, ZOOM_MIN} from './geo';
import type {Camera, Rect, Size} from './geo';

/**
 * Apple Maps' camera ease when a selection or a search moves the map: ~1 s, ease-in-out (iOS 26.2 reference frames,
 * the selected pin used to jump). Used for the selected pin's reveal and the results fit.
 */
export const APPLE_CAMERA_MS = 1000;

export interface CameraMove {
  /** Eased natively over this long (ms). Default: the theme's medium duration. */
  readonly durationMs?: number;
}

export interface CameraController {
  /** The surface's camera handle (`PanZoomView`'s `ref`). */
  readonly ref: React.RefObject<PanZoomViewHandle | null>;
  /** The live zoom, fed per frame by the surface on the native driver. */
  readonly scale: Animated.Value;
  /** The surface's per-frame camera feed (`PanZoomView`'s `values`, AstryxPanZoomView 2): the zoom only. */
  readonly values: {readonly scale: Animated.Value};
  /** 1 / scale, for pins and labels that keep their size while the map zooms (native driver). */
  readonly inverse: Animated.AnimatedInterpolation<number>;
  /** The surface's props: the drawn map's size, the zoom range, the first camera and the camera reports. */
  readonly surface: {
    readonly contentSize: Size;
    readonly minScale: number;
    readonly maxScale: number;
    readonly initialCamera: PanZoomCamera;
    readonly onCameraChange: (event: PanZoomCameraChangeEvent) => void;
  };
  /** The drawn map's origin in world coordinates (the content is laid out from it). */
  readonly origin: {readonly x: number; readonly y: number};
  current(): Camera;
  set(camera: Camera, animated: boolean, move?: CameraMove): void;
  /** A jump ended: the committed camera becomes `settled`. */
  commit(): void;
  /** The committed camera (after a gesture, an animation or a jump ends), for spoken values and the selection's room. */
  readonly settled: Camera;
}

/** World camera → the surface's camera (the content point at the viewport's centre, from the drawn map's origin). */
export function toSurface(camera: Camera, extent: Rect): PanZoomCamera {
  return {x: camera.cx - extent.x, y: camera.cy - extent.y, scale: camera.zoom};
}

/** The surface's camera → world camera. */
export function fromSurface(camera: PanZoomCamera, extent: Rect): Camera {
  return {cx: camera.x + extent.x, cy: camera.y + extent.y, zoom: camera.scale};
}

/** The least zoom: the map's own, raised so the drawn map always spans the viewport (coverCamera's rule). */
export function surfaceMinScale(viewport: Size, extent: Rect): number {
  return Math.max(
    ZOOM_MIN,
    viewport.width / extent.width,
    viewport.height / extent.height,
  );
}

export function useCameraController(
  initial: Camera,
  viewport: Size,
  world: Size,
  extent: Rect,
): CameraController {
  const motion = useMotion();
  const ref = React.useRef<PanZoomViewHandle | null>(null);
  const camera = React.useRef(
    coverCamera(clampCamera(initial, world, viewport), viewport, extent),
  );
  const [first] = React.useState(() => toSurface(camera.current, extent));
  const [scale] = React.useState(() => new Animated.Value(camera.current.zoom));
  const [inverse] = React.useState(() => Animated.divide(1, scale));
  const [values] = React.useState(() => ({scale}));
  const [settled, setSettled] = React.useState(camera.current);
  const live = React.useRef({viewport, world, extent, motion});
  live.current = {viewport, world, extent, motion};

  const set = React.useCallback(
    (next: Camera, animated: boolean, move?: CameraMove) => {
      const {viewport: v, world: w, extent: e, motion: m} = live.current;
      const clamped = coverCamera(clampCamera(next, w, v), v, e);
      camera.current = clamped;
      const target = toSurface(clamped, e);
      const durationMs = move?.durationMs ?? m.duration;
      // Before the surface mounts there is no handle: the target is kept, and the viewport effect below jumps there on mount.
      const handle = ref.current;
      if (!animated || durationMs <= 0 || m.duration === 0) {
        handle?.setCamera(target);
        scale.setValue(clamped.zoom);
        if (animated) {
          setSettled(clamped);
        }
        return;
      }
      // Native: the surface eases the camera on the UI thread (UIKit's ease-in-out) and jumps under Reduce Motion.
      void handle?.animateTo({...target, durationMs, easing: 'easeInOut'});
    },
    [scale],
  );

  const onCameraChange = React.useCallback(
    (event: PanZoomCameraChangeEvent) => {
      if (!event.isSettled) {
        return;
      }
      const reported = fromSurface(event, live.current.extent);
      // A gesture moved the map: it is the camera now. An animation's or a jump's end reports the target we set; if the
      // surface settled elsewhere (its clamp after a rotation or a new least zoom), the reported camera wins.
      const c = camera.current;
      if (
        event.reason === 'gesture' ||
        Math.abs(reported.cx - c.cx) > 0.5 ||
        Math.abs(reported.cy - c.cy) > 0.5 ||
        Math.abs(reported.zoom - c.zoom) > 1e-3
      ) {
        camera.current = reported;
      }
      scale.setValue(reported.zoom);
      setSettled(camera.current);
    },
    [scale],
  );

  // A new viewport (rotation) or drawn map keeps the world point at the centre.
  React.useEffect(() => {
    set(camera.current, false);
    setSettled(camera.current);
  }, [
    viewport.width,
    viewport.height,
    extent.x,
    extent.y,
    extent.width,
    extent.height,
    set,
  ]);

  const contentWidth = extent.width;
  const contentHeight = extent.height;
  const minScale = surfaceMinScale(viewport, extent);
  const surface = React.useMemo(
    () => ({
      contentSize: {width: contentWidth, height: contentHeight},
      minScale,
      maxScale: ZOOM_MAX,
      initialCamera: first,
      onCameraChange,
    }),
    [contentWidth, contentHeight, minScale, first, onCameraChange],
  );
  const originX = extent.x;
  const originY = extent.y;
  const origin = React.useMemo(
    () => ({x: originX, y: originY}),
    [originX, originY],
  );

  return React.useMemo(
    () => ({
      ref,
      scale,
      values,
      inverse,
      surface,
      origin,
      current: () => camera.current,
      set,
      commit: () => setSettled(camera.current),
      settled,
    }),
    [scale, values, inverse, surface, origin, set, settled],
  );
}
