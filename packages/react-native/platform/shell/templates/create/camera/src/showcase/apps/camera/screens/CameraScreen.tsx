// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The camera (`Camera`, the app's root): a full-screen dark viewfinder (MediaTheme) with the system Camera's layout,
 * top to bottom — the top bar (flash, Live Photo, HDR, timer), the viewfinder (CameraView from the platform package:
 * AVFoundation / CameraX, or its simulated scenery where there is no camera) with the zoom buttons at its foot, the
 * mode strip, and the shutter row (last-photo thumbnail, shutter, switch camera). Safe-area aware; the exit nub is the
 * host's and rests where the host puts it.
 *
 * Gestures on the viewfinder, one responder registered with the gesture-ownership protocol as the owner of left and
 * right drags (so no navigator or nub takes them): a tap focuses and exposes there (focus square); a one-finger swipe
 * across it changes mode (toward the leading edge: the next mode); a two-finger pinch zooms. On a real camera the
 * pinch and the tap are the camera view's own (native, no JavaScript per frame: `isPinchToZoomEnabled`,
 * `isTapToFocusEnabled`); the simulated camera has none, so the responder pinches and focuses there. With a screen reader
 * the viewfinder is one adjustable element: swipe up/down steps the zoom buttons, double-tap focuses in the middle;
 * modes are the strip's tabs.
 *
 * Permissions: the camera is asked for the first time the screen shows (a refusal shows Open Settings); the microphone
 * only when the first video recording starts (the shutter in Video), never on entering the screen or Video and never in
 * a photo mode; a refusal (or no microphone) records without sound, with no error.
 *
 * Capture: the shutter takes a photo (the capture blink and the `commit` haptic: a moment, never a plain tap); with
 * the timer set it counts down first (pressing the shutter again cancels); in Video mode the shutter starts a
 * recording (`recordVideo`, with sound once the microphone is allowed: asked at the first recording, else muted) with a
 * red stop and the elapsed time, and stopping keeps the clip (a poster frame and the movie) in review. Every mode
 * change plays the `select` haptic and is announced. Reduce Motion: no shutter scale, no focus-square landing, the
 * capture blink and countdown are fades.
 */
import React from 'react';
import {Animated, Linking, StatusBar, StyleSheet, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  LayoutChangeEvent,
} from 'react-native';
import {
  Badge,
  Button,
  Token,
  TokenGroup,
  EmptyState,
  IconButton,
  MediaTheme,
  Text,
  useAnnounceOnChange,
  useAstryx,
  useCameraPermission,
  useHaptics,
  useMicrophonePermission,
  touchKey,
} from '@astryxdesign/react-native';
import {
  useDragOwner,
  ownsFrom,
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {CameraView} from '@astryxdesign/react-native/camera';
import type {
  CameraCapabilities,
  CameraFacing,
  CameraFlash,
  CameraStatus,
  CameraViewHandle,
  TakePhotoResult,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  activeStop,
  clampZoom,
  COUNTDOWN_TICK_MS,
  DEFAULT_MODE,
  FOCUS_SQUARE_MS,
  formatDuration,
  formatZoom,
  MODE_LABELS,
  MODE_SWIPE_DISTANCE,
  MODES,
  stepMode,
  zoomStops,
} from '../data';
import type {CameraMode, TimerSeconds} from '../data';
import type {CameraRootParams} from '../routes';
import {useCameraStore} from '../store';
import {STRINGS} from '../strings';
import {TopBar} from '../components/TopBar';
import {ShotArt} from '../components/ShotArt';
import {FocusSquare} from '../_standins/FocusSquare';
import {ModeStrip} from '../_standins/ModeStrip';
import {ShutterButton} from '../_standins/ShutterButton';
import type {ShutterKind} from '../_standins/ShutterButton';
import {useIsFocused, useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** The viewfinder owns sideways drags (mode swipes); vertical ones stay with whatever is under it. */
export const VIEWFINDER_OWNS = ownsFrom(
  direction => direction === 'left' || direction === 'right',
);

const useCameraStyles = createStyles(a => {
  const {space, color, radius, size} = a.tokens;
  const thumb = space.s12;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    viewfinder: {flex: 1, overflow: 'hidden', borderRadius: radius.container},
    overlayTop: {
      position: 'absolute',
      top: space.s3,
      left: 0,
      right: 0,
      alignItems: 'center',
      gap: space.s2,
    },
    hint: {
      paddingHorizontal: space.s3,
      paddingVertical: space.s1,
      borderRadius: radius.full,
      backgroundColor: color.overlay,
    },
    zoom: {
      position: 'absolute',
      bottom: space.s3,
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    zoomPill: {
      borderRadius: radius.full,
      backgroundColor: color.overlay,
      paddingHorizontal: space.s1,
      paddingVertical: space.s0_5,
    },
    countdown: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    denied: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
      justifyContent: 'center',
      padding: space.s6,
    },
    blink: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: color.backgroundBody,
    },
    modes: {paddingTop: space.s2},
    shutterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s6,
      paddingTop: space.s2,
      paddingBottom: space.s4,
    },
    thumbFrame: {
      width: thumb,
      height: thumb,
      borderRadius: radius.inner,
      overflow: 'hidden',
      borderWidth: size.borderWidth,
      borderColor: color.onDark,
    },
    thumbEmpty: {flex: 1, backgroundColor: color.backgroundMuted},
    side: {width: thumb, alignItems: 'center'},
  };
});

interface Gesture {
  key: number;
  x: number;
  y: number;
  locationX: number;
  locationY: number;
  isSwiping: boolean;
  pinch: {distance: number; zoom: number} | null;
  wasPinched: boolean;
}

const distanceOf = (touches: readonly {pageX: number; pageY: number}[]) =>
  Math.hypot(
    touches[0]!.pageX - touches[1]!.pageX,
    touches[0]!.pageY - touches[1]!.pageY,
  );

export function CameraScreen({
  navigation,
}: StackScreenProps<CameraRootParams, 'Camera'>): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <CameraBody
        onOpenReview={shotId => navigation.navigate('Review', {shotId})}
      />
    </MediaTheme>
  );
}

function CameraBody({
  onOpenReview,
}: {
  onOpenReview: (shotId: string) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCameraStyles();
  const motion = useMotion();
  const haptics = useHaptics();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const {state, dispatch} = useCameraStore();
  const camera = React.useRef<CameraViewHandle>(null);
  const owner = useDragOwner({owns: VIEWFINDER_OWNS});
  const OwnerFrame = owner.Frame;
  const thumbFeedback = usePressFeedback(a.tokens.radius.inner);

  const [mode, setMode] = React.useState<CameraMode>(DEFAULT_MODE);
  const [flash, setFlash] = React.useState<CameraFlash>('auto');
  const [isLive, setLive] = React.useState(true);
  const [isHdr, setHdr] = React.useState(false);
  const [timer, setTimer] = React.useState<TimerSeconds>(0);
  const [facing, setFacing] = React.useState<CameraFacing>('back');
  const [zoom, setZoom] = React.useState(1);
  const [caps, setCaps] = React.useState<CameraCapabilities | null>(null);
  const [status, setStatus] = React.useState<CameraStatus>('starting');
  const [countdown, setCountdown] = React.useState<number | null>(null);
  const [recordingSince, setRecordingSince] = React.useState<number | null>(
    null,
  );
  // The running recording: the poster photo taken as it stops.
  const recording = React.useRef<{
    poster: Promise<TakePhotoResult> | null;
  } | null>(null);
  const cameraPermission = useCameraPermission();
  const microphone = useMicrophonePermission();
  const [focus, setFocus] = React.useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);
  const [isCapturing, setCapturing] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState<string | undefined>(
    undefined,
  );
  const [frame, setFrame] = React.useState({width: 0, height: 0});
  const [blink] = React.useState(() => new Animated.Value(0));
  useAnnounceOnChange(announcement);

  const minZoom = caps?.minZoom ?? 1;
  const maxZoom = caps?.maxZoom ?? 1;
  const stops = React.useMemo(
    () => zoomStops(mode, minZoom, maxZoom),
    [mode, minZoom, maxZoom],
  );
  const current = activeStop(stops, zoom);
  const lastShot = state.shots[state.shots.length - 1];
  const isRecording = recordingSince !== null;
  const isCounting = countdown !== null;
  const isDenied = status === 'denied';
  // A real camera pinches and focuses natively; the simulated one through the responder below.
  const isNativeCamera = caps !== null && !caps.isSimulated;
  const isMuted = microphone.state !== 'granted';

  // The camera is asked for the first time the screen shows, as the system Camera does; the view follows the answer
  // (a refusal shows Open Settings).
  const askCamera =
    isFocused &&
    cameraPermission.status === 'ready' &&
    cameraPermission.state === 'undetermined';
  const requestCamera = cameraPermission.request;
  React.useEffect(() => {
    if (askCamera) {
      requestCamera().catch(() => undefined);
    }
  }, [askCamera, requestCamera]);

  // The microphone is asked once, right before the first video recording (the shutter in Video); never on entering the
  // screen or Video, never in a photo mode. The recording starts as soon as the answer is in, with the answer as its
  // mute choice (`recordVideo({isMuted})`, which travels with the record command): a refusal, or no microphone, records
  // without sound and no error.
  // The mode when an answer arrives (the prompt is modal, but a mode could change under it).
  const modeRef = React.useRef(mode);
  modeRef.current = mode;
  const askMicrophone =
    microphone.status === 'ready' && microphone.state === 'undetermined';
  const requestMicrophone = microphone.request;
  const [isAskingMicrophone, setAskingMicrophone] = React.useState(false);

  // Mode changes: haptic, announcement, and the zoom brought into the mode's range (Portrait has no 0.5×).
  const changeMode = React.useCallback(
    (next: CameraMode) => {
      if (next === mode || isRecording || isCounting) {
        return;
      }
      setMode(next);
      haptics.select();
      setAnnouncement(
        formatMessage(STRINGS.modeAnnouncement, {mode: MODE_LABELS[next]}),
      );
      if (next === 'portrait') {
        setZoom(z => Math.max(1, z));
      }
    },
    [mode, isRecording, isCounting, haptics],
  );

  const announceCount = React.useCallback(
    (template: string, values: Record<string, string | number>) =>
      setAnnouncement(formatMessage(template, values)),
    [],
  );

  const playBlink = React.useCallback(() => {
    blink.stopAnimation();
    blink.setValue(motion.reduced ? 0.6 : 1);
    Animated.timing(blink, {
      toValue: 0,
      duration: motion.reduced ? a.tokens.motion.fast : a.tokens.motion.medium,
      easing: motion.easing,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [blink, motion, a.tokens.motion]);

  const capture = React.useCallback(async () => {
    if (!camera.current || isCapturing) {
      return;
    }
    setCapturing(true);
    playBlink();
    haptics.commit();
    const taken = await camera.current.takePhoto();
    if (taken.ok) {
      dispatch({
        type: 'add',
        shot: {
          photo: taken.photo,
          mode,
          kind: 'photo',
          durationMs: 0,
          video: null,
          zoom,
          facing,
          flash,
          isLive: mode === 'photo' && isLive,
          isHdr,
        },
      });
      announceCount(STRINGS.photoTaken, {count: state.shots.length + 1});
    } else {
      setAnnouncement(STRINGS.cameraError);
    }
    setCapturing(false);
  }, [
    isCapturing,
    playBlink,
    haptics,
    dispatch,
    mode,
    zoom,
    facing,
    flash,
    isLive,
    isHdr,
    announceCount,
    state.shots.length,
  ]);

  // A recording runs until the shutter stops it; its clip keeps a poster frame taken as it stops, and the movie.
  const settings = React.useRef({
    zoom,
    facing,
    flash,
    isHdr,
    count: state.shots.length,
  });
  settings.current = {zoom, facing, flash, isHdr, count: state.shots.length};
  const startRecording = React.useCallback(
    (muted: boolean) => {
      const view = camera.current;
      if (!view || recording.current) {
        return;
      }
      haptics.commit();
      const entry: {poster: Promise<TakePhotoResult> | null} = {poster: null};
      recording.current = entry;
      setRecordingSince(Date.now());
      setAnnouncement(STRINGS.recording);
      view
        .recordVideo({isMuted: muted})
        .then(async result => {
          recording.current = null;
          setRecordingSince(null);
          const poster = await (entry.poster ?? view.takePhoto());
          const now = settings.current;
          if (result.ok && poster.ok) {
            dispatch({
              type: 'add',
              shot: {
                photo: poster.photo,
                mode: 'video',
                kind: 'video',
                durationMs: result.video.durationMs,
                video: result.video,
                zoom: now.zoom,
                facing: now.facing,
                flash: now.flash,
                isLive: false,
                isHdr: now.isHdr,
              },
            });
            announceCount(STRINGS.videoSaved, {
              duration: formatDuration(result.video.durationMs),
              count: now.count + 1,
            });
          } else {
            setAnnouncement(STRINGS.cameraError);
          }
        })
        .catch(() => undefined);
    },
    [haptics, dispatch, announceCount],
  );

  const stopRecording = React.useCallback(() => {
    const entry = recording.current;
    if (!entry || !camera.current || entry.poster) {
      return;
    }
    haptics.commit();
    entry.poster = camera.current.takePhoto();
    camera.current.stopRecording();
  }, [haptics]);

  const onShutter = React.useCallback(() => {
    if (mode === 'video') {
      if (isRecording) {
        stopRecording();
      } else if (isAskingMicrophone) {
        return;
      } else if (askMicrophone) {
        setAskingMicrophone(true);
        requestMicrophone()
          .then(answer => answer.ok && answer.state === 'granted')
          .catch(() => false)
          .then(isGranted => {
            setAskingMicrophone(false);
            if (modeRef.current === 'video') {
              startRecording(!isGranted);
            }
          });
      } else {
        startRecording(isMuted);
      }
      return;
    }
    if (isCounting) {
      setCountdown(null);
      return;
    }
    if (timer > 0 && mode !== 'pano') {
      setCountdown(timer);
      return;
    }
    capture().catch(() => undefined);
  }, [
    mode,
    isRecording,
    stopRecording,
    startRecording,
    isAskingMicrophone,
    askMicrophone,
    requestMicrophone,
    isMuted,
    isCounting,
    timer,
    capture,
  ]);

  // The self-timer: one tick a second, then the photo. The tick depends on the count alone: `capture` changes with
  // every setting (a zoom or pinch during the countdown), and restarting the tick then would stretch the second and
  // announce the same number again. The photo takes the settings current when the count reaches zero.
  const captureRef = React.useRef(capture);
  captureRef.current = capture;
  React.useEffect(() => {
    if (countdown === null) {
      return;
    }
    if (countdown <= 0) {
      setCountdown(null);
      captureRef.current().catch(() => undefined);
      return;
    }
    setAnnouncement(
      formatMessage(STRINGS.countdownAnnouncement, {seconds: countdown}),
    );
    const tick = setTimeout(
      () => setCountdown(value => (value === null ? null : value - 1)),
      COUNTDOWN_TICK_MS,
    );
    return () => clearTimeout(tick);
  }, [countdown]);

  // Leaving the screen (review opened over it) cancels a countdown; recording keeps running, as the system Camera
  // would not let review open while recording (the thumbnail is disabled then).
  React.useEffect(() => {
    if (!isFocused) {
      setCountdown(null);
    }
  }, [isFocused]);

  // The focus square goes after a moment.
  React.useEffect(() => {
    if (!focus) {
      return;
    }
    const timeout = setTimeout(() => setFocus(null), FOCUS_SQUARE_MS);
    return () => clearTimeout(timeout);
  }, [focus]);

  const openSettings = React.useCallback(() => {
    Linking.openSettings().catch(() => undefined);
  }, []);

  const focusAt = React.useCallback((x: number, y: number) => {
    camera.current?.focus({x, y});
    setFocus({x, y, key: Date.now()});
  }, []);

  const setZoomTo = React.useCallback(
    (next: number, announce: boolean) => {
      const clamped = clampZoom(
        next,
        mode === 'portrait' ? Math.max(1, minZoom) : minZoom,
        maxZoom,
      );
      setZoom(clamped);
      if (announce) {
        setAnnouncement(
          formatMessage(STRINGS.zoomAnnouncement, {value: formatZoom(clamped)}),
        );
      }
    },
    [mode, minZoom, maxZoom],
  );

  // The viewfinder's touches: tap to focus, swipe across to change mode, pinch to zoom. On a real camera the tap and the
  // pinch are the camera view's own, so the responder takes a touch only once it is a one-finger swipe across (a
  // responder holding the touch would take the moves from the native pinch); the simulated camera's responder takes
  // every touch at its start and handles all three.
  const gesture = React.useRef<Gesture | null>(null);
  const touchStart = React.useRef<{
    x: number;
    y: number;
    locationX: number;
    locationY: number;
  } | null>(null);
  const slop = a.tokens.space.s2;
  const responder = React.useMemo(
    () => ({
      onStartShouldSetResponder: (event: GestureResponderEvent) => {
        const {pageX, pageY, locationX, locationY} = event.nativeEvent;
        touchStart.current = {x: pageX, y: pageY, locationX, locationY};
        return !isNativeCamera;
      },
      onMoveShouldSetResponder: (event: GestureResponderEvent) => {
        const touches = event.nativeEvent.touches?.length ?? 0;
        if (!isNativeCamera) {
          return touches >= 2;
        }
        const start = touchStart.current;
        if (touches !== 1 || !start) {
          return false;
        }
        const dx = event.nativeEvent.pageX - start.x;
        const dy = event.nativeEvent.pageY - start.y;
        return Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy);
      },
      onResponderGrant: (event: GestureResponderEvent) => {
        const {pageX, pageY, locationX, locationY} = event.nativeEvent;
        // A real camera's responder is granted only for a swipe: measured from where the finger went down.
        const start = isNativeCamera ? touchStart.current : null;
        gesture.current = {
          key: touchKey(event),
          x: start?.x ?? pageX,
          y: start?.y ?? pageY,
          locationX: start?.locationX ?? locationX,
          locationY: start?.locationY ?? locationY,
          isSwiping: false,
          pinch: null,
          wasPinched: false,
        };
      },
      onResponderMove: (event: GestureResponderEvent) => {
        const g = gesture.current;
        if (!g) {
          return;
        }
        const touches = event.nativeEvent.touches ?? [];
        if (touches.length >= 2) {
          g.wasPinched = true;
          // A real camera pinches natively (onZoomChange); only the simulated one zooms here.
          if (isNativeCamera) {
            return;
          }
          const distance = distanceOf(touches);
          if (!g.pinch) {
            g.pinch = {distance: Math.max(1, distance), zoom};
          }
          g.wasPinched = true;
          setZoomTo(g.pinch.zoom * (distance / g.pinch.distance), false);
          return;
        }
        g.pinch = null;
        if (g.wasPinched || g.isSwiping) {
          return;
        }
        const dx = event.nativeEvent.pageX - g.x;
        const dy = event.nativeEvent.pageY - g.y;
        if (Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy)) {
          g.isSwiping = true;
          owner.registry?.claim(g.key, owner.owner);
        }
      },
      onResponderTerminationRequest: () =>
        !(gesture.current?.isSwiping || gesture.current?.wasPinched),
      onResponderRelease: (event: GestureResponderEvent) => {
        const g = gesture.current;
        gesture.current = null;
        if (!g) {
          return;
        }
        if (g.wasPinched) {
          if (!isNativeCamera) {
            setAnnouncement(
              formatMessage(STRINGS.zoomAnnouncement, {
                value: formatZoom(zoom),
              }),
            );
          }
          return;
        }
        const dx = event.nativeEvent.pageX - g.x;
        const dy = event.nativeEvent.pageY - g.y;
        if (g.isSwiping) {
          if (Math.abs(dx) >= MODE_SWIPE_DISTANCE) {
            const towardLeading = a.isRTL ? dx > 0 : dx < 0;
            changeMode(stepMode(mode, towardLeading ? 1 : -1));
          }
          return;
        }
        // A real camera focuses on its own tap (onTapToFocus draws the square).
        if (Math.hypot(dx, dy) <= slop && !isNativeCamera) {
          focusAt(g.locationX, g.locationY);
        }
      },
      onResponderTerminate: () => {
        gesture.current = null;
      },
    }),
    [
      zoom,
      setZoomTo,
      slop,
      owner.registry,
      owner.owner,
      a.isRTL,
      changeMode,
      mode,
      focusAt,
      isNativeCamera,
    ],
  );

  const onViewfinderAction = React.useCallback(
    (event: AccessibilityActionEvent) => {
      const index = current === undefined ? -1 : stops.indexOf(current);
      switch (event.nativeEvent.actionName) {
        case 'increment':
          if (index < stops.length - 1) {
            setZoomTo(stops[index + 1]!, true);
          }
          return;
        case 'decrement':
          if (index > 0) {
            setZoomTo(stops[index - 1]!, true);
          }
          return;
        case 'activate':
          focusAt(frame.width / 2, frame.height / 2);
          setAnnouncement(STRINGS.focusLocked);
      }
    },
    [current, stops, setZoomTo, focusAt, frame],
  );

  const shutterKind: ShutterKind =
    mode === 'video'
      ? isRecording
        ? 'recording'
        : 'video'
      : isCounting
        ? 'countdown'
        : 'photo';
  const shutterLabel =
    mode === 'video'
      ? isRecording
        ? STRINGS.stopRecording
        : STRINGS.recordVideo
      : isCounting
        ? STRINGS.cancelTimer
        : mode === 'pano'
          ? STRINGS.takePanorama
          : STRINGS.takePhoto;
  const isSimulated = caps?.isSimulated === true;
  const isBusy = isRecording || isCounting;
  const viewfinderLabel = [
    STRINGS.viewfinder,
    MODE_LABELS[mode],
    formatMessage(STRINGS.zoomLabel, {value: formatZoom(zoom)}),
    isSimulated ? STRINGS.simulated : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      style={[
        s.root,
        {
          paddingTop: insets.top,
          paddingStart: insets.left,
          paddingEnd: insets.right,
        },
      ]}
      testID="camera-screen">
      <StatusBar barStyle="light-content" animated />
      <TopBar
        mode={mode}
        flash={flash}
        onFlash={setFlash}
        hasFlash={caps?.hasFlash ?? false}
        isLive={isLive}
        onLive={setLive}
        isHdr={isHdr}
        onHdr={setHdr}
        timer={timer}
        onTimer={setTimer}
        recordingSince={recordingSince}
        isBusy={isCounting}
      />
      <OwnerFrame
        {...owner.frameProps}
        style={s.viewfinder}
        testID="camera-viewfinder"
        onLayout={(event: LayoutChangeEvent) =>
          setFrame({
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          })
        }
        onTouchStart={owner.touchProps.onTouchStart}
        onTouchEnd={owner.touchProps.onTouchEnd}
        onTouchCancel={owner.touchProps.onTouchEnd}
        {...responder}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing={facing}
          zoom={zoom}
          flash={flash}
          isTorchOn={mode === 'video' && flash === 'on'}
          isActive={isFocused}
          simulation={{seed: 'camera-scene'}}
          mode={mode === 'video' ? 'video' : 'photo'}
          isMuted={isMuted}
          isPinchToZoomEnabled={isNativeCamera}
          isTapToFocusEnabled={isNativeCamera}
          onZoomChange={event => setZoomTo(event.zoom, true)}
          onTapToFocus={point =>
            setFocus({x: point.x, y: point.y, key: Date.now()})
          }
          onReady={next => {
            setCaps(next);
            setZoom(z => clampZoom(z, next.minZoom, next.maxZoom));
          }}
          onStatusChange={({status: next}) => setStatus(next)}
          onError={failure => {
            if (failure.reason === 'error') {
              setAnnouncement(STRINGS.cameraError);
            }
          }}
        />
        {/* The viewfinder for screen readers: its own element under the controls drawn over it, so the zoom buttons and
            Open Settings stay reachable (an accessible parent would hide them). */}
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={viewfinderLabel}
          accessibilityHint={STRINGS.viewfinderHint}
          accessibilityActions={[
            {name: 'increment'},
            {name: 'decrement'},
            {name: 'activate'},
          ]}
          onAccessibilityAction={onViewfinderAction}
          testID="camera-viewfinder-a11y"
        />
        {focus ? <FocusSquare key={focus.key} x={focus.x} y={focus.y} /> : null}
        <Animated.View
          pointerEvents="none"
          style={[s.blink, {opacity: blink}]}
          testID="camera-blink"
        />
        <View style={s.overlayTop} pointerEvents="none">
          {isSimulated ? (
            <View>
              <Badge
                id="camera-simulated"
                label={STRINGS.simulated}
                variant="neutral"
                icon="camera"
              />
            </View>
          ) : null}
          {mode === 'portrait' ? (
            <View style={s.hint}>
              <Text type="label" color="primary">
                {STRINGS.portraitHint}
              </Text>
            </View>
          ) : null}
          {mode === 'pano' ? (
            <View style={s.hint}>
              <Text type="supporting" color="primary">
                {STRINGS.panoHint}
              </Text>
            </View>
          ) : null}
        </View>
        {isCounting ? (
          <View
            style={s.countdown}
            pointerEvents="none"
            testID="camera-countdown">
            <Text type="display-1" color="primary" weight="bold">
              {String(countdown)}
            </Text>
          </View>
        ) : null}
        {isDenied ? (
          <View style={s.denied} testID="camera-denied">
            <EmptyState
              title={STRINGS.deniedTitle}
              description={STRINGS.deniedBody}
              icon="camera"
              headingLevel={2}
              actions={
                <Button
                  id="camera-open-settings"
                  label={STRINGS.openSettings}
                  variant="primary"
                  onClick={openSettings}
                />
              }
            />
          </View>
        ) : null}
        {stops.length > 1 && !isDenied ? (
          <View style={s.zoom} pointerEvents="box-none">
            <View style={s.zoomPill}>
              <TokenGroup
                id="camera-zoom"
                label={STRINGS.zoom}
                type="single"
                size="sm"
                value={current === undefined ? [] : [String(current)]}
                onChange={value =>
                  value[0] !== undefined && setZoomTo(Number(value[0]), true)
                }>
                {stops.map(stop => (
                  <Token
                    key={stop}
                    value={String(stop)}
                    label={formatMessage(STRINGS.zoomValue, {
                      value: formatZoom(stop === current ? zoom : stop),
                    })}
                  />
                ))}
              </TokenGroup>
            </View>
          </View>
        ) : null}
      </OwnerFrame>
      <View style={s.modes}>
        <ModeStrip
          testID="camera-modes"
          label={STRINGS.modes}
          options={MODES.map(value => ({value, label: MODE_LABELS[value]}))}
          value={mode}
          onChange={changeMode}
          isDisabled={isBusy || isDenied}
        />
      </View>
      <View
        style={[
          s.shutterRow,
          {paddingBottom: a.tokens.space.s4 + insets.bottom},
        ]}>
        <View style={s.side}>
          <Pressable
            testID="camera-last-photo"
            accessibilityRole="button"
            accessibilityLabel={
              lastShot
                ? lastShot.kind === 'video'
                  ? STRINGS.lastVideo
                  : STRINGS.lastPhoto
                : STRINGS.noPhotos
            }
            accessibilityHint={lastShot ? STRINGS.lastPhotoHint : undefined}
            accessibilityState={{disabled: !lastShot || isRecording}}
            disabled={!lastShot || isRecording}
            onPress={() => lastShot && onOpenReview(lastShot.id)}
            {...(thumbFeedback.androidRipple
              ? {android_ripple: thumbFeedback.androidRipple}
              : null)}
            style={s.thumbFrame}>
            {pressState => (
              <>
                {lastShot ? (
                  <ShotArt shot={lastShot} alt="" id="camera-last-photo-art" />
                ) : (
                  <View style={s.thumbEmpty} />
                )}
                {thumbFeedback.overlay(pressState)}
              </>
            )}
          </Pressable>
        </View>
        <ShutterButton
          testID="camera-shutter"
          kind={shutterKind}
          label={shutterLabel}
          onPress={onShutter}
          isDisabled={isDenied || isCapturing}
        />
        <View style={s.side}>
          <IconButton
            id="camera-flip"
            label={
              facing === 'back' ? STRINGS.switchToFront : STRINGS.switchToBack
            }
            icon="camera:flip"
            variant="secondary"
            // A 48 pt glass circle beside the shutter, as the system Camera's switch (Showcase icon-button references).
            surface="glass"
            size="xl"
            isDisabled={isCounting || isDenied}
            onClick={() => {
              setFacing(side => (side === 'back' ? 'front' : 'back'));
              setZoom(1);
            }}
          />
        </View>
      </View>
    </View>
  );
}
