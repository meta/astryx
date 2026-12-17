// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CameraView: a camera preview with photo capture (lab code; not a support claim). The camera package
 * (`@astryxdesign/react-native/camera`): opting its native code in adds the CAMERA permission and
 * CameraX on Android and AVFoundation capture on iOS; its types live in core.
 *
 * - **Native.** On iOS (AVFoundation, ios/AstryxCameraView.mm) and Android (CameraX,
 *   android/…/camera/AstryxCameraView.kt) with the platform package linked, it renders the Fabric view
 *   `AstryxCameraView`: a live preview, back/front, display zoom (0.5 = the ultra-wide where there is one), flash for
 *   the next photo, torch, a focus-and-expose point, and `takePhoto()` to a temporary JPEG.
 * - **Simulated.** Wherever there is no camera — the iOS Simulator, an emulator without one, Jest, an app without the
 *   package — or with `simulation.isEnabled`, it draws `SimulatedViewfinder` (the
 *   library's token-aware PlaceholderArt as moving scenery) and `takePhoto()` resolves a generated placeholder photo
 *   (`isSimulated: true`, `uri: null`, `simulated.seed` to draw it with PlaceholderArt), so an app's whole capture flow runs
 *   without a camera. The simulated camera reports a three-lens back camera (0.5×–10×, flash and torch).
 * - **Permission: the view never asks.** It reads `AstryxPermissions.get('camera')` and mounts the native
 *   camera only when it is `granted`. A device without a camera (`hasHardware: false`: the iOS Simulator, an emulator
 *   without one) runs the simulated camera without asking. `undetermined`: status `permission-required` and
 *   `onError({ok: false, reason: 'permission-required'})` — the app explains and calls `AstryxPermissions.request('camera')`
 *   (or `useCameraPermission().request()`); the view follows the answer. `denied` / `blocked`: status `denied` and
 *   `onError({reason: 'denied'})`; the app explains and offers Settings (`Linking.openSettings()`), as the system camera
 *   apps do. Either way the view draws the simulated scenery dimmed under the app's explanation, and re-reads when the
 *   app returns to the foreground. Only `granted` mounts the native view: a permission that cannot be read (`busy`, an
 *   error) reports status `error` and waits the same way; a namespaced runtime the app did not let use the camera
 *   (`not-allowed`) reports `denied`. An iOS binary without the permissions module keeps the older behaviour: the native
 *   view asks once (NSCameraUsageDescription) when it first has a camera to show.
 *
 * - **Gestures.** `isPinchToZoomEnabled` and `isTapToFocusEnabled` run natively on the UI thread (no JavaScript per
 *   frame): a pinch zooms within the camera's range and `onZoomChange({zoom})` reports the settled zoom; a tap on the
 *   preview (never on the children drawn above it) focuses and exposes there and `onTapToFocus({x, y})` reports it.
 *   The simulated camera has no gestures. A binary without the `gestures` feature ignores both props and warns once.
 *
 * - **Video.** `mode="video"` readies recording (named feature `video`); `recordVideo({maxDurationMs, maxFileSizeBytes})`
 *   resolves when the recording ends — `stopRecording()` or a limit — with the movie (`file://` temporary file,
 *   duration, displayed size, `hasAudio`, `stoppedBy`) or a failure (`not-ready`, `not-video-mode`, `already-recording`,
 *   `microphone-required`, `record-failed`, `unmounted`; `unsupported` on a binary without video). Sound is recorded
 *   only when the app opts it in (the camera capability's `camera.videoAudio`), unless `isMuted`, and with the
 *   microphone permission granted (`useMicrophonePermission()`); without the opt-in every take is silent; the view
 *   never asks. The simulated camera records a simulated video (no file) of the time between start and stop.
 *
 * - **Codes.** `codeTypes` turns on QR and barcode detection on the same session (iOS AVCaptureMetadataOutput; Android
 *   CameraX ImageAnalysis with ZXing); `scanRegion` limits it to a rectangle of the view; `onCodesScanned({codes})`
 *   receives the codes in view (value, type, corners in the view's coordinates) at most every 100 ms, and an empty list
 *   when they leave (camera/codes.ts; `createCodeDetector` de-duplicates). The simulated camera finds `simulation.codes`, so a
 *   scanner flow runs without a camera too (tests, demos).
 *
 * - **Not opted in.** When core's native code is here but the app left the `camera` capability out
 *   (`AstryxPlatform.linkState('camera')` is `not-linked`) and `simulation.isEnabled` is not set, the view still draws the
 *   simulated camera — the capture flow keeps working — and reports `onError({ok: false, reason: 'not-linked'})` once
 *   per mount, naming the opt-in, so a shipped app that forgot the capability line sees why devices show scenery.
 *
 * The ref (`CameraViewHandle`): `takePhoto(options?)` resolves an `AstryxResult` (src/result.ts) — `{ok: true, photo}`
 * or `{ok: false, reason}` with `not-ready`, `timeout` (after `options.timeoutMs`, default 15 s), `unmounted` or
 * `capture-failed` — and never rejects; `focus({x, y})` in the view's own points.
 */
import React from 'react';
import {AppState, StyleSheet, View} from 'react-native';
import type {LayoutChangeEvent, NativeSyntheticEvent} from 'react-native';
import {
  AstryxPermissions,
  AstryxPlatform,
  codesFromEvent,
  fail,
} from '../index';
import type {
  CameraCaptureReason,
  CameraFacing,
  CameraReason,
  CameraRecordingStop,
  CameraRecordReason,
  CameraSimulationOptions,
  CameraStatus,
  CameraViewHandle,
  CameraViewProps,
  CodeType,
  RecordVideoOptions,
  RecordVideoResult,
  ScannedCode,
  SimulatedCode,
  TakePhotoOptions,
  TakePhotoResult,
} from '../index';
import {
  absentViewFailure,
  CAMERA_VIEW_COMPONENT_NAME,
  canReadPermissions,
  DEFAULT_PHOTO_TIMEOUT_MS,
  SIMULATED_CAPABILITIES,
  SIMULATED_CODE_DELAY_MS,
  SIMULATED_CODE_REPEAT_MS,
  SIMULATED_PHOTO_SIZE,
  simulatedCorners,
  simulatedScene,
} from '../host';
import {SimulatedViewfinder} from '../simulation/index';
import {hasContractFeature, warnMissingContractFeature} from '../revisionEpoch';
import NativeCameraView, {
  Commands,
} from '../specs/camera/AstryxCameraViewNativeComponent';
import type {
  CameraCodesEvent,
  CameraPhotoEvent,
  CameraRecordingEvent,
  CameraStateEvent,
  CameraTapEvent,
  CameraZoomEvent,
} from '../specs/camera/AstryxCameraViewNativeComponent';
import {
  reportUnsupportedNames,
  reportUnsupportedCall,
} from '../unsupportedNames';

const NO_CODES: readonly CodeType[] = [];
const NO_SIMULATED_CODES: readonly SimulatedCode[] = [];
const NO_SIMULATION: CameraSimulationOptions = {};
/** A simulated video's size: a 1080p portrait frame, as phone cameras record by default. */
const SIMULATED_VIDEO_SIZE = {width: 1080, height: 1920} as const;
const STOPS: ReadonlySet<string> = new Set<CameraRecordingStop>([
  'stop',
  'max-duration',
  'max-file-size',
]);
const RECORD_REASONS: ReadonlySet<string> = new Set<CameraRecordReason>([
  'not-ready',
  'not-video-mode',
  'already-recording',
  'microphone-required',
  'record-failed',
]);

/** The running recording: its request, how it resolves, and (simulated) when it started and its limit timer. */
type Recording = {
  readonly requestId: number;
  readonly facing: CameraFacing;
  readonly resolve: (result: RecordVideoResult) => void;
  readonly startedAt: number;
  /** Recorded by the native view (else simulated). */
  readonly isNative: boolean;
  /** The mute choice given with `recordVideo({isMuted})` (absent: the `isMuted` prop). */
  readonly isMuted?: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

/**
 * Whether the native camera view is linked on this platform (iOS or Android with the platform package). A device
 * with no camera still reports it; the view then switches to the simulated camera itself.
 */
export function isCameraViewAvailable(): boolean {
  return AstryxPlatform.isRegistered(CAMERA_VIEW_COMPONENT_NAME);
}

const STATES: ReadonlySet<string> = new Set([
  'starting',
  'ready',
  'denied',
  'unavailable',
  'error',
]);

type Mode = 'native' | 'simulated' | 'checking' | 'waiting';

export const CameraView = React.forwardRef<CameraViewHandle, CameraViewProps>(
  function Camera(props, ref) {
    reportUnsupportedNames('CameraViewProps', props);
    const {
      facing = 'back',
      zoom = 1,
      flash = 'auto',
      isTorchOn: givenTorch,
      isActive = true,
      simulation = NO_SIMULATION,
      codeTypes = NO_CODES,
      scanRegion,
      onCodesScanned,
      onReady,
      onError,
      onStatusChange,
      isPinchToZoomEnabled = false,
      isTapToFocusEnabled = false,
      onZoomChange,
      onTapToFocus,
      mode: cameraMode = 'photo',
      isMuted = false,
      style,
      testID,
      children,
    } = props;
    let isTorchOn = givenTorch;
    isTorchOn ??= false;
    const isSimulated = simulation.isEnabled === true;
    const simulatedSeed = simulation.seed ?? 'camera';
    const simulatedCodes = simulation.codes ?? NO_SIMULATED_CODES;
    const nativeRef =
      React.useRef<React.ElementRef<typeof NativeCameraView>>(null);
    const wantsNative = !isSimulated && isCameraViewAvailable();
    // The permission is read before the native view mounts; the view itself never asks. Where it cannot be read
    // (an iOS binary without the permissions module) the native view mounts at once and asks itself, as usual.
    const initialMode = (): Mode =>
      !wantsNative ? 'simulated' : canReadPermissions() ? 'checking' : 'native';
    const [mode, setMode] = React.useState<Mode>(initialMode);
    const [status, setStatus] = React.useState<CameraStatus>(
      wantsNative ? 'starting' : 'simulated',
    );
    const [sceneIndex, setSceneIndex] = React.useState(0);
    const pending = React.useRef(
      new Map<
        number,
        {
          resolve: (result: TakePhotoResult) => void;
          timer: ReturnType<typeof setTimeout>;
        }
      >(),
    );
    const nextRequest = React.useRef(1);
    const latest = React.useRef({
      facing,
      sceneIndex,
      simulatedSeed,
      onReady,
      onError,
      onStatusChange,
      onCodesScanned,
      onZoomChange,
      onTapToFocus,
      cameraMode,
      isMuted,
    });
    latest.current = {
      facing,
      sceneIndex,
      simulatedSeed,
      onReady,
      onError,
      onStatusChange,
      onCodesScanned,
      onZoomChange,
      onTapToFocus,
      cameraMode,
      isMuted,
    };
    const recording = React.useRef<Recording | null>(null);
    const [size, setSize] = React.useState({width: 0, height: 0});
    const onLayout = React.useCallback((event: LayoutChangeEvent) => {
      const {width, height} = event.nativeEvent.layout;
      setSize(current =>
        current.width === width && current.height === height
          ? current
          : {width, height},
      );
    }, []);

    // Whether the last status reported was a refusal (a later grant reports `starting` again).
    const refused = React.useRef(false);
    const report = React.useCallback((next: CameraStatus) => {
      refused.current =
        next === 'denied' || next === 'permission-required' || next === 'error';
      setStatus(next);
      latest.current.onStatusChange?.({status: next});
    }, []);

    React.useEffect(() => {
      setMode(
        !wantsNative
          ? 'simulated'
          : canReadPermissions()
            ? 'checking'
            : 'native',
      );
    }, [wantsNative]);

    // Not opted in: the simulated camera runs, and the app hears once why there is scenery on a device.
    const reportedNotLinked = React.useRef(false);
    React.useEffect(() => {
      if (
        isSimulated ||
        wantsNative ||
        reportedNotLinked.current ||
        AstryxPlatform.linkState('camera') !== 'not-linked'
      ) {
        return;
      }
      reportedNotLinked.current = true;
      // The camera never reports `no-native-view` (it simulates instead): the `not-linked` failure, with the opt-in named.
      latest.current.onError?.(
        fail<CameraReason>(
          'not-linked',
          absentViewFailure('camera view', 'camera').message,
        ),
      );
    }, [isSimulated, wantsNative]);

    // The simulated camera is ready at once.
    React.useEffect(() => {
      if (mode !== 'simulated') {
        return;
      }
      report('simulated');
      latest.current.onReady?.(SIMULATED_CAPABILITIES);
    }, [mode, report]);

    // The permission: read, never asked for. Granted mounts the native view; no camera hardware runs the simulated one;
    // otherwise the view waits for the app's request (or a change in Settings) dimmed under the app's explanation.
    React.useEffect(() => {
      if (mode !== 'checking') {
        return;
      }
      let isCurrent = true;
      AstryxPermissions.get('camera').then(result => {
        if (!isCurrent) {
          return;
        }
        if (!result.ok) {
          // Only a granted permission mounts the native view. A namespaced runtime the app did not let use the camera is a
          // denial; any other failure (busy, no activity, an older module, an error) is reported and the view waits,
          // dimmed, for a later read (a request elsewhere, a return to the foreground).
          setMode('waiting');
          if (result.reason === 'not-allowed') {
            report('denied');
            latest.current.onError?.(
              fail<CameraReason>(
                'denied',
                'camera not allowed for this project',
              ),
            );
          } else {
            report('error');
            latest.current.onError?.(
              fail<CameraReason>(
                'error',
                result.message ??
                  `camera permission could not be read (${result.reason})`,
              ),
            );
          }
        } else if (result.state === 'granted') {
          if (refused.current) {
            report('starting');
          }
          setMode('native');
        } else if (result.hasHardware === false) {
          setMode('simulated');
        } else {
          setMode('waiting');
          const isUnasked = result.state === 'undetermined';
          report(isUnasked ? 'permission-required' : 'denied');
          latest.current.onError?.(
            fail<CameraReason>(
              isUnasked ? 'permission-required' : 'denied',
              isUnasked
                ? 'camera permission not asked for yet'
                : 'camera permission not granted',
            ),
          );
        }
      });
      return () => {
        isCurrent = false;
      };
    }, [mode, report]);

    // While waiting: a request anywhere in the app, or a return from Settings, reads the permission again.
    React.useEffect(() => {
      if (mode !== 'waiting') {
        return;
      }
      const unsubscribe = AstryxPermissions.subscribe(change => {
        if (change.name === 'camera') {
          setMode('checking');
        }
      });
      const foreground = AppState.addEventListener?.('change', next => {
        if (next === 'active') {
          setMode('checking');
        }
      });
      return () => {
        unsubscribe();
        foreground?.remove();
      };
    }, [mode]);

    // Pending captures and a running recording fail when the view goes away.
    React.useEffect(() => {
      const map = pending.current;
      return () => {
        map.forEach(entry => {
          clearTimeout(entry.timer);
          entry.resolve(
            fail<CameraCaptureReason>('unmounted', 'camera view unmounted'),
          );
        });
        map.clear();
        const running = recording.current;
        recording.current = null;
        if (running) {
          if (running.timer !== undefined) {
            clearTimeout(running.timer);
          }
          running.resolve(
            fail<CameraRecordReason>('unmounted', 'camera view unmounted'),
          );
        }
      };
    }, []);

    const onNativeRecording = React.useCallback(
      (event: NativeSyntheticEvent<CameraRecordingEvent>) => {
        const native = event.nativeEvent;
        const running = recording.current;
        if (
          !running ||
          running.requestId !== native.requestId ||
          native.state === 'started'
        ) {
          return;
        }
        recording.current = null;
        if (native.state === 'finished' && native.uri) {
          const stoppedBy = (
            STOPS.has(native.stoppedBy) ? native.stoppedBy : 'stop'
          ) as CameraRecordingStop;
          running.resolve({
            ok: true,
            video: {
              uri: native.uri,
              isSimulated: false,
              width: native.width,
              height: native.height,
              durationMs: native.durationMs,
              hasAudio: native.hasAudio,
              facing: running.facing,
              stoppedBy,
              recordedAt: Date.now(),
            },
          });
          return;
        }
        const reason = (
          RECORD_REASONS.has(native.reason) ? native.reason : 'record-failed'
        ) as CameraRecordReason;
        running.resolve(
          fail<CameraRecordReason>(reason, native.error || 'recording failed'),
        );
      },
      [],
    );

    // The native view went away mid-recording (the permission was withdrawn, the simulated camera took over): no movie.
    React.useEffect(() => {
      const running = recording.current;
      if (mode === 'native' || !running?.isNative) {
        return;
      }
      recording.current = null;
      running.resolve(
        fail<CameraRecordReason>(
          'record-failed',
          'the camera stopped while recording',
        ),
      );
    }, [mode]);

    // The simulated recording ends: a simulated video of the time it ran.
    const finishSimulated = React.useCallback(
      (stoppedBy: CameraRecordingStop) => {
        const running = recording.current;
        if (!running) {
          return;
        }
        recording.current = null;
        if (running.timer !== undefined) {
          clearTimeout(running.timer);
        }
        running.resolve({
          ok: true,
          video: {
            uri: null,
            isSimulated: true,
            ...SIMULATED_VIDEO_SIZE,
            durationMs: Date.now() - running.startedAt,
            hasAudio: !(running.isMuted ?? latest.current.isMuted),
            facing: running.facing,
            stoppedBy,
            recordedAt: Date.now(),
          },
        });
      },
      [],
    );

    const onCameraState = React.useCallback(
      (event: NativeSyntheticEvent<CameraStateEvent>) => {
        const native = event.nativeEvent;
        if (!STATES.has(native.state)) {
          return;
        }
        if (native.state === 'unavailable') {
          // No camera here (the Simulator): the simulated camera takes over.
          setMode('simulated');
          return;
        }
        report(native.state as CameraStatus);
        if (native.state === 'ready') {
          latest.current.onReady?.({
            minZoom: native.minZoom,
            maxZoom: native.maxZoom,
            hasFlash: native.hasFlash,
            hasTorch: native.hasTorch,
            hasUltraWide: native.hasUltraWide,
            isSimulated: false,
          });
        } else if (native.state === 'denied' || native.state === 'error') {
          latest.current.onError?.(
            fail<CameraReason>(
              native.state === 'denied' ? 'denied' : 'error',
              native.message,
            ),
          );
        }
      },
      [report],
    );

    const onNativeZoom = React.useCallback(
      (event: NativeSyntheticEvent<CameraZoomEvent>) => {
        latest.current.onZoomChange?.({zoom: event.nativeEvent.zoom});
      },
      [],
    );

    const onNativeTap = React.useCallback(
      (event: NativeSyntheticEvent<CameraTapEvent>) => {
        latest.current.onTapToFocus?.({
          x: event.nativeEvent.x,
          y: event.nativeEvent.y,
        });
      },
      [],
    );

    // A binary from before the gestures says so once; the props do nothing there.
    const wantsGestures = isPinchToZoomEnabled || isTapToFocusEnabled;
    React.useEffect(() => {
      if (
        mode === 'native' &&
        wantsGestures &&
        !hasContractFeature('AstryxCameraView', 'gestures')
      ) {
        warnMissingContractFeature(
          'AstryxCameraView',
          'gestures',
          'pinch to zoom and tap to focus do nothing',
        );
      }
    }, [mode, wantsGestures]);

    const onNativeCodes = React.useCallback(
      (event: NativeSyntheticEvent<CameraCodesEvent>) => {
        latest.current.onCodesScanned?.({
          codes: codesFromEvent(event.nativeEvent),
        });
      },
      [],
    );

    // The simulated camera "finds" its codes: the requested ones, after their delay, then again every repeat interval
    // (as a camera keeps reporting a code held in view); an empty list when detection stops.
    const typesKey = codeTypes.join(',');
    const simulatedKey = simulatedCodes
      .map(code => `${code.type ?? 'qr'}:${code.value}:${code.afterMs ?? ''}`)
      .join('|');
    const region =
      scanRegion && scanRegion.width > 0 && scanRegion.height > 0
        ? scanRegion
        : {x: 0, y: 0, width: size.width, height: size.height};
    const regionKey = `${region.x},${region.y},${region.width},${region.height}`;
    React.useEffect(
      () => {
        if (
          mode !== 'simulated' ||
          !isActive ||
          typesKey === '' ||
          region.width <= 0 ||
          region.height <= 0
        ) {
          return;
        }
        const wanted = new Set(typesKey.split(','));
        const found = simulatedCodes.filter(code =>
          wanted.has(code.type ?? 'qr'),
        );
        if (found.length === 0) {
          return;
        }
        const corners = simulatedCorners(region);
        const codes: ScannedCode[] = found.map(code => ({
          value: code.value,
          type: code.type ?? 'qr',
          corners,
        }));
        let interval: ReturnType<typeof setInterval> | undefined;
        let reported = false;
        const timer = setTimeout(
          () => {
            reported = true;
            latest.current.onCodesScanned?.({codes});
            interval = setInterval(
              () => latest.current.onCodesScanned?.({codes}),
              SIMULATED_CODE_REPEAT_MS,
            );
          },
          Math.max(
            0,
            ...found.map(code => code.afterMs ?? SIMULATED_CODE_DELAY_MS),
          ),
        );
        return () => {
          clearTimeout(timer);
          if (interval !== undefined) {
            clearInterval(interval);
          }
          if (reported) {
            latest.current.onCodesScanned?.({codes: []});
          }
        };
        // simulatedCodes and region are read through their keys.
      }, // eslint-disable-next-line react-hooks/exhaustive-deps
      [mode, isActive, typesKey, simulatedKey, regionKey],
    );

    const onPhoto = React.useCallback(
      (event: NativeSyntheticEvent<CameraPhotoEvent>) => {
        const native = event.nativeEvent;
        const entry = pending.current.get(native.requestId);
        if (!entry) {
          return;
        }
        pending.current.delete(native.requestId);
        clearTimeout(entry.timer);
        if (native.error || !native.uri) {
          entry.resolve(
            fail<CameraCaptureReason>(
              'capture-failed',
              native.error || 'capture failed',
            ),
          );
          return;
        }
        entry.resolve({
          ok: true,
          photo: {
            uri: native.uri,
            width: native.width,
            height: native.height,
            isSimulated: false,
            facing: latest.current.facing,
            takenAt: Date.now(),
          },
        });
      },
      [],
    );

    React.useImperativeHandle(
      ref,
      () => ({
        takePhoto: (options: TakePhotoOptions = {}) => {
          const {
            facing: side,
            sceneIndex: index,
            simulatedSeed: seed,
          } = latest.current;
          if (mode !== 'native' || !nativeRef.current) {
            if (mode !== 'simulated') {
              return Promise.resolve(
                fail<CameraCaptureReason>('not-ready', 'camera not ready'),
              );
            }
            setSceneIndex(current => current + 1);
            const scene = simulatedScene(seed, side, index);
            return Promise.resolve<TakePhotoResult>({
              ok: true,
              photo: {
                uri: null,
                ...SIMULATED_PHOTO_SIZE,
                isSimulated: true,
                simulated: {seed: scene},
                facing: side,
                takenAt: Date.now(),
              },
            });
          }
          const requestId = nextRequest.current++;
          return new Promise<TakePhotoResult>(resolve => {
            const timer = setTimeout(() => {
              pending.current.delete(requestId);
              resolve(
                fail<CameraCaptureReason>('timeout', 'capture timed out'),
              );
            }, options.timeoutMs ?? DEFAULT_PHOTO_TIMEOUT_MS);
            pending.current.set(requestId, {resolve, timer});
            Commands.takePhoto(nativeRef.current!, requestId);
          });
        },
        recordVideo: (options: RecordVideoOptions = {}) => {
          const {facing: side, cameraMode: current} = latest.current;
          if (mode !== 'native' && mode !== 'simulated') {
            return Promise.resolve(
              fail<CameraRecordReason>('not-ready', 'camera not ready'),
            );
          }
          if (current !== 'video') {
            return Promise.resolve(
              fail<CameraRecordReason>(
                'not-video-mode',
                'set mode="video" to record',
              ),
            );
          }
          if (recording.current) {
            return Promise.resolve(
              fail<CameraRecordReason>(
                'already-recording',
                'a recording is already running',
              ),
            );
          }
          if (
            mode === 'native' &&
            !hasContractFeature('AstryxCameraView', 'video')
          ) {
            return Promise.resolve(
              fail<CameraRecordReason>(
                'unsupported',
                'this binary records no video; rebuild the app with the current package',
              ),
            );
          }
          if (mode === 'native' && !nativeRef.current) {
            return Promise.resolve(
              fail<CameraRecordReason>('not-ready', 'camera not ready'),
            );
          }
          const requestId = nextRequest.current++;
          const maxDurationMs =
            options.maxDurationMs !== undefined && options.maxDurationMs > 0
              ? options.maxDurationMs
              : 0;
          const maxFileSizeBytes =
            options.maxFileSizeBytes !== undefined &&
            options.maxFileSizeBytes > 0
              ? options.maxFileSizeBytes
              : 0;
          // The mute choice given with the call travels with the command (contract feature record-options), so it holds even when
          // the call shares a commit with an `isMuted` prop change: a view command can run before that commit's prop mount.
          // Without the option, or on a binary without the feature, the native view reads its `isMuted` prop.
          const muted = options.isMuted;
          const withOptions =
            mode === 'native' &&
            muted !== undefined &&
            hasContractFeature('AstryxCameraView', 'record-options');
          if (mode === 'native' && muted !== undefined && !withOptions) {
            warnMissingContractFeature(
              'AstryxCameraView',
              'record-options',
              'recordVideo({isMuted}) falls back to the isMuted prop',
            );
          }
          return new Promise<RecordVideoResult>(resolve => {
            const running: Recording = {
              requestId,
              facing: side,
              resolve,
              startedAt: Date.now(),
              isNative: mode === 'native',
              ...(muted !== undefined ? {isMuted: muted} : null),
            };
            recording.current = running;
            if (withOptions) {
              Commands.startRecordingWithOptions(
                nativeRef.current!,
                requestId,
                maxDurationMs,
                maxFileSizeBytes,
                muted === true,
              );
            } else if (mode === 'native') {
              Commands.startRecording(
                nativeRef.current!,
                requestId,
                maxDurationMs,
                maxFileSizeBytes,
              );
            } else if (maxDurationMs > 0) {
              running.timer = setTimeout(
                () => finishSimulated('max-duration'),
                maxDurationMs,
              );
            }
          });
        },
        stopRecording: () => {
          if (!recording.current) {
            return;
          }
          if (mode === 'native' && nativeRef.current) {
            Commands.stopRecording(nativeRef.current);
          } else if (mode === 'simulated') {
            finishSimulated('stop');
          }
        },
        // One point object: `{x, y}`.
        focus: (
          pointOrX: number | {readonly x: number; readonly y: number},
          positionalY?: number,
        ) => {
          if (typeof pointOrX === 'number') {
            reportUnsupportedCall(
              'CameraViewHandle.focus',
              'Pass one point object: `focus({x, y})`.',
            );
          }
          const x = typeof pointOrX === 'number' ? pointOrX : pointOrX.x;
          const y =
            typeof pointOrX === 'number' ? (positionalY ?? 0) : pointOrX.y;
          if (mode === 'native' && nativeRef.current) {
            Commands.focus(nativeRef.current, x, y);
          }
        },
      }),
      [mode, finishSimulated],
    );

    // Not granted (or the permission could not be read): the scenery dimmed under the app's explanation (a native view
    // would only show black).
    const isRefused =
      status === 'denied' ||
      status === 'permission-required' ||
      mode === 'waiting';
    const showsNative = mode === 'native' && !isRefused;
    return (
      <View
        style={[styles.root, style]}
        {...(testID !== undefined ? {testID} : null)}
        collapsable={false}
        onLayout={onLayout}>
        {showsNative ? (
          <NativeCameraView
            ref={nativeRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            zoom={zoom}
            flash={flash}
            torch={isTorchOn}
            isActive={isActive}
            codeTypes={codeTypes}
            {...(scanRegion ? {scanRegion} : null)}
            onCameraState={onCameraState}
            onPhoto={onPhoto}
            onCodesScanned={onNativeCodes}
            isPinchToZoomEnabled={isPinchToZoomEnabled}
            isTapToFocusEnabled={isTapToFocusEnabled}
            onZoomChange={onNativeZoom}
            onTapToFocus={onNativeTap}
            mode={cameraMode}
            isMuted={isMuted}
            onRecording={onNativeRecording}
          />
        ) : (
          <SimulatedViewfinder
            seed={simulatedScene(simulatedSeed, facing, sceneIndex)}
            zoom={zoom}
            isMirrored={facing === 'front'}
            isDimmed={isRefused}
            isPaused={!isActive}
            {...(simulation.render ? {render: simulation.render} : null)}
          />
        )}
        {children}
      </View>
    );
  },
);

const styles = StyleSheet.create({root: {overflow: 'hidden'}});
